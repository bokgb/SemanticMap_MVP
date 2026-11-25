-- Separate comparison-study data. Existing play_sessions and questionnaire results are preserved.
create table public.study_order_counters (
    stratum text primary key,
    used integer not null default 0 check (used >= 0),
    queue text[] not null default array['cards_first','game_first','cards_first','game_first']
);
alter table public.study_order_counters enable row level security;
revoke all on public.study_order_counters from public, anon, authenticated;
grant select, insert, update on public.study_order_counters to service_role;

create table public.study_sessions (
    id uuid primary key,
    participant_code text not null unique,
    write_hash text not null check (length(write_hash) = 64),
    assigned_order text not null check (assigned_order in ('cards_first', 'game_first')),
    protocol text not null check (protocol = 'day1-20-v1'),
    run_type text not null check (run_type in ('pilot', 'formal')),
    is_test boolean not null,
    sequence bigint not null default 0,
    registered_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    data jsonb not null
);
alter table public.study_sessions enable row level security;
revoke all on public.study_sessions from public, anon, authenticated;
grant select, insert, update, delete on public.study_sessions to service_role;

create function public.start_study_session(p jsonb, h text) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
    bucket text := (p->>'protocol') || ':' || (p->>'run_type') || ':' || (p->>'is_test');
    counter public.study_order_counters;
    existing public.study_sessions;
    chosen text;
    code text := 'ST-' || upper(substr(replace(p->>'id', '-', ''), 1, 12));
begin
    insert into public.study_order_counters(stratum) values (bucket) on conflict do nothing;
    select * into counter from public.study_order_counters where stratum = bucket for update;
    -- Re-check after acquiring the allocation lock: retried registrations consume only one slot.
    select * into existing from public.study_sessions where id = (p->>'id')::uuid;
    if found then
        if existing.write_hash <> h then return null; end if;
        return jsonb_build_object('ok', true, 'order', existing.assigned_order, 'code', existing.participant_code);
    end if;
    if counter.used % 4 = 0 then
        select array_agg(value order by random()) into counter.queue
        from unnest(array['cards_first','cards_first','game_first','game_first']) value;
    end if;
    chosen := counter.queue[(counter.used % 4) + 1];
    update public.study_order_counters set used = counter.used + 1, queue = counter.queue where stratum = bucket;
    insert into public.study_sessions(id, participant_code, write_hash, assigned_order, protocol, run_type, is_test, data)
    values ((p->>'id')::uuid, code, h, chosen, p->>'protocol', p->>'run_type', (p->>'is_test')::boolean,
        p || jsonb_build_object('order', chosen));
    return jsonb_build_object('ok', true, 'order', chosen, 'code', code);
end;
$$;
revoke all on function public.start_study_session(jsonb,text) from public, anon, authenticated;
grant execute on function public.start_study_session(jsonb,text) to service_role;

create function public.save_study_session(p jsonb, h text) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare old public.study_sessions;
begin
    select * into old from public.study_sessions where id = (p->>'id')::uuid for update;
    if not found or old.write_hash <> h then return null; end if;
    if (p->>'sequence')::bigint <= old.sequence then return jsonb_build_object('ok', true); end if;
    if old.assigned_order <> p->>'order' or old.protocol <> p->>'protocol'
        or old.run_type <> p->>'run_type' or old.is_test <> (p->>'is_test')::boolean
        or old.data->'language' <> p->'language'
        or old.data->'started_at' <> p->'started_at' or old.data->'planned_minutes' <> p->'planned_minutes'
        then return null; end if;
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

create view public.study_summary with (security_invoker = true) as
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
from public.study_sessions;
revoke all on public.study_summary from public, anon, authenticated;
grant select on public.study_summary to service_role;
