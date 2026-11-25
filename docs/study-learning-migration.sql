-- Additive upgrade. Apply docs/study-schema.sql first only for a new database.
-- Existing v1 rows, ordinary game records, RLS and write credentials are preserved.
alter table public.study_sessions drop constraint study_sessions_protocol_check;
alter table public.study_sessions add constraint study_sessions_protocol_check check (protocol in ('day1-20-v1','day1-learning-12-v2','day1-daily-12-v3'));
create or replace function public.start_study_session(p jsonb, h text) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
    bucket text := (p->>'protocol') || ':' || (p->>'run_type') || ':' || (p->>'is_test');
    counter public.study_order_counters;
    existing public.study_sessions;
    chosen text;
    assignment integer;
    code text := 'ST-' || upper(substr(replace(p->>'id', '-', ''), 1, 12));
begin
    insert into public.study_order_counters(stratum) values (bucket) on conflict do nothing;
    select * into counter from public.study_order_counters where stratum = bucket for update;
    -- Re-check after acquiring the allocation lock: retried registrations consume only one slot.
    select * into existing from public.study_sessions where id = (p->>'id')::uuid;
    if found then
        if existing.write_hash <> h then return null; end if;
        return jsonb_build_object('ok', true, 'order', existing.assigned_order, 'code', existing.participant_code, 'assignment', existing.data->'assignment');
    end if;
    if counter.used % 4 = 0 then
        select array_agg(value order by random()) into counter.queue
        from unnest(case when p->>'protocol' in ('day1-learning-12-v2','day1-daily-12-v3') then array['1','2','3','4'] else array['cards_first','cards_first','game_first','game_first'] end) value;
    end if;
    chosen := counter.queue[(counter.used % 4) + 1];
    if p->>'protocol' in ('day1-learning-12-v2','day1-daily-12-v3') then
        assignment := chosen::integer;
        chosen := case when assignment<=2 then 'cards_first' else 'game_first' end;
        p := p || jsonb_build_object('assignment',assignment);
    end if;
    update public.study_order_counters set used = counter.used + 1, queue = counter.queue where stratum = bucket;
    insert into public.study_sessions(id, participant_code, write_hash, assigned_order, protocol, run_type, is_test, data)
    values ((p->>'id')::uuid, code, h, chosen, p->>'protocol', p->>'run_type', (p->>'is_test')::boolean,
        p || jsonb_build_object('order', chosen));
    return jsonb_build_object('ok', true, 'order', chosen, 'code', code, 'assignment', assignment);
end;
$$;
revoke all on function public.start_study_session(jsonb,text) from public, anon, authenticated;
grant execute on function public.start_study_session(jsonb,text) to service_role;


create or replace function public.save_study_session(p jsonb, h text) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare old public.study_sessions; k text; a jsonb; b jsonb;
begin
    select * into old from public.study_sessions where id = (p->>'id')::uuid for update;
    if not found or old.write_hash <> h then return null; end if;
    if (p->>'sequence')::bigint <= old.sequence then return jsonb_build_object('ok', true); end if;
    if old.assigned_order <> p->>'order' or old.protocol <> p->>'protocol'
        or old.run_type <> p->>'run_type' or old.is_test <> (p->>'is_test')::boolean
        or old.data->'language' <> p->'language'
        or old.data->'started_at' <> p->'started_at' or old.data->'planned_minutes' <> p->'planned_minutes'
        then return null; end if;
    if p->>'protocol' in ('day1-learning-12-v2','day1-daily-12-v3') then
        if old.data->'assignment' is distinct from p->'assignment'
            or old.data->'protocol_confirmed' is distinct from p->'protocol_confirmed'
            or old.data->'profile' is distinct from p->'profile' then return null; end if;
        foreach k in array array['pre','cards','game'] loop
            a := old.data#>array['tests',k]; b := p#>array['tests',k];
            if a is not null and a <> 'null'::jsonb then
                if b is null or b='null'::jsonb then return null; end if;
                if a->>'submitted_at' is not null and a is distinct from b then return null; end if;
                if a->'started_at' is distinct from b->'started_at' or
                    (select jsonb_agg(v-'answer' order by n) from jsonb_array_elements(a->'items') with ordinality x(v,n)) is distinct from
                    (select jsonb_agg(v-'answer' order by n) from jsonb_array_elements(b->'items') with ordinality x(v,n)) then return null; end if;
            end if;
        end loop;
    end if;
    -- Background answers are collected with the final form, once. Older records remain readable.
    if (old.data#>'{profile,known}') is distinct from (p#>'{profile,known}')
        or ((old.data->'profile') is distinct from (p->'profile') and not (
            p->>'stage' = 'done' and old.data->>'stage' not in ('done', 'withdrawn')
        )) then return null; end if;
    -- Terminal records and submitted ratings are immutable, including in delayed requests.
    if old.data->>'stage' in ('done', 'withdrawn') then return jsonb_build_object('ok', true); end if;
    if old.sequence > 0 and (
        (old.data#>'{cards,ratings}' <> 'null'::jsonb and old.data#>'{cards,ratings}' <> p#>'{cards,ratings}')
        or (old.data#>'{game,ratings}' <> 'null'::jsonb and old.data#>'{game,ratings}' <> p#>'{game,ratings}')
        or not ((old.data#>'{cards,confirmed}') <@ (p#>'{cards,confirmed}'))
        or not ((old.data#>'{game,confirmed}') <@ (p#>'{game,confirmed}'))
        or (p#>>'{cards,active_ms}')::bigint < (old.data#>>'{cards,active_ms}')::bigint
        or (p#>>'{game,active_ms}')::bigint < (old.data#>>'{game,active_ms}')::bigint
        or (p#>>'{game,completed_tasks}')::integer < (old.data#>>'{game,completed_tasks}')::integer
    ) then return null; end if;
    update public.study_sessions set sequence = (p->>'sequence')::bigint, data = p, updated_at = now() where id = old.id;
    return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.save_study_session(jsonb,text) from public, anon, authenticated;
grant execute on function public.save_study_session(jsonb,text) to service_role;


create or replace function public.study_learning_group(d jsonb,m text) returns text
language sql immutable security invoker set search_path='' as $$
select case when d->>'protocol' in ('day1-learning-12-v2','day1-daily-12-v3') then
    case when (((d->>'assignment')::integer in (1,4)) = (m='cards')) then 'A' else 'B' end end;
$$;
create or replace function public.study_learning_pre(d jsonb,m text) returns integer
language sql immutable security invoker set search_path='' as $$
select case when d#>>'{tests,pre,submitted_at}' is not null then
    (select count(*)::integer from jsonb_array_elements(d#>'{tests,pre,items}') i
     where i->>'answer'='0' and i->>'id'=any(case when d->>'protocol'='day1-daily-12-v3' then
       case when public.study_learning_group(d,m)='A'
       then array['envelope','stamp','petal','daily_leaf','cold','exit']
       else array['postcard','home_address','branch','bouquet','warm','entrance'] end
     else case when public.study_learning_group(d,m)='A'
       then array['address','post','shade','flowerbed','sugarfree','ticketgate']
       else array['sender','stationery','sunlight','treelined','roomtemp','transfer'] end end)) end;
$$;
revoke all on function public.study_learning_group(jsonb,text),public.study_learning_pre(jsonb,text) from public,anon,authenticated;
grant execute on function public.study_learning_group(jsonb,text),public.study_learning_pre(jsonb,text) to service_role;

create or replace view public.study_summary with (security_invoker = true) as
select participant_code, protocol, run_type, is_test, assigned_order,
    data->>'stage' as status, data->>'language' as language,
    data#>>'{profile,jlpt}' as jlpt, data#>>'{profile,years}' as study_years,
    data#>>'{profile,games}' as game_frequency,
    case when jsonb_typeof(data#>'{profile,known}') = 'array'
        then jsonb_array_length(data#>'{profile,known}') end as known_words,
    (data->>'planned_minutes')::integer as planned_minutes,
    (data#>>'{cards,active_ms}')::bigint as cards_active_ms,
    (data#>>'{cards,elapsed_ms}')::bigint as cards_elapsed_ms,
    (data#>>'{game,active_ms}')::bigint as game_active_ms,
    (data#>>'{game,elapsed_ms}')::bigint as game_elapsed_ms,
    jsonb_array_length(data#>'{cards,confirmed}') as cards_words,
    jsonb_array_length(data#>'{game,confirmed}') as game_words,
    (data#>>'{game,completed_tasks}')::integer as completed_tasks,
    (data#>>'{game,sample_count}')::integer as sample_count,
    (data#>>'{game,issue_count}')::integer as issue_count,
    (data#>>'{cards,ratings,fun}')::integer as cards_fun,
    (data#>>'{game,ratings,fun}')::integer as game_fun,
    (data#>>'{cards,ratings,clarity}')::integer as cards_clarity,
    (data#>>'{game,ratings,clarity}')::integer as game_clarity,
    (data#>>'{cards,ratings,again}')::integer as cards_again,
    (data#>>'{game,ratings,again}')::integer as game_again,
    data#>>'{final,preference}' as preference, data#>>'{final,reason}' as reason,
    data#>>'{final,difficulty}' as difficulty, registered_at, updated_at
, (data->>'assignment')::integer as assignment,
    case when protocol='day1-learning-12-v2' then 'candidate-20261119' when protocol='day1-daily-12-v3' then 'daily-20261125' end as material_version,
    (data->>'protocol_confirmed')::boolean as protocol_confirmed,
    data#>>'{profile,test_language}' as test_language, data#>>'{profile,level_self}' as level_self,
    public.study_learning_group(data,'cards') as cards_group,public.study_learning_group(data,'game') as game_group,
    (data#>>'{tests,pre,score}')::integer as pre_total,
    public.study_learning_pre(data,'cards') as cards_pre, (data#>>'{tests,cards,score}')::integer as cards_post,
    public.study_learning_pre(data,'game') as game_pre, (data#>>'{tests,game,score}')::integer as game_post,
    (data#>>'{tests,cards,score}')::integer-public.study_learning_pre(data,'cards') as cards_gain,
    (data#>>'{tests,game,score}')::integer-public.study_learning_pre(data,'game') as game_gain,
    ((data#>>'{tests,game,score}')::integer-public.study_learning_pre(data,'game'))-
    ((data#>>'{tests,cards,score}')::integer-public.study_learning_pre(data,'cards')) as gain_difference,
    data#>'{tests,pre}' as pre_test,data#>'{tests,cards}' as cards_test,data#>'{tests,game}' as game_test
from public.study_sessions;
revoke all on public.study_summary from public, anon, authenticated;
grant select on public.study_summary to service_role;
