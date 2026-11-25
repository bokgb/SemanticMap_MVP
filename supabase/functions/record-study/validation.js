import '../../../study-learning.js';
// Shared by the Edge Function and its regression tests. Only study fields can enter storage.
const L = globalThis.KotobaStudyLearning;
const wordIds = new Set(['pen','paper','letter','write','deliver','bread','rice','eat','flower','tree','leaf','park','find','coffee','tea','water','drink','store','station','map']);
const fields = ['id','sequence','started_at','protocol','consent_version','run_type','is_test','language','order','planned_minutes','profile','stage','position','cards','game','final'];
const baseMeasure = ['started_at','ended_at','active_ms','elapsed_ms','confirmed','completed','ratings'];
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const object = (value, keys) => value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === keys.length && Object.keys(value).every(key => keys.includes(key));
const integer = (value, max) => Number.isSafeInteger(value) && value >= 0 && value <= max;
const date = value => typeof value === 'string' && value.length <= 32 && Number.isFinite(Date.parse(value));
const words = value => Array.isArray(value) && value.length <= 20 && new Set(value).size === value.length && value.every(id => wordIds.has(id));
const ratings = value => value === null || (object(value, ['fun','clarity','again']) && Object.values(value).every(n => integer(n, 5) && n >= 1));
function measure(value, extra) {
    if (!object(value, [...baseMeasure, ...extra]) || !words(value.confirmed) || !integer(value.active_ms, 172800000) || !integer(value.elapsed_ms, 2592000000)
        || typeof value.completed !== 'boolean' || !ratings(value.ratings)
        || !(value.started_at === null || date(value.started_at)) || !(value.ended_at === null || date(value.ended_at))) return false;
    if (value.completed && (!value.started_at || !value.ended_at || value.confirmed.length !== 20 || Date.parse(value.ended_at) < Date.parse(value.started_at))) return false;
    if (value.ratings && !value.completed) return false;
    return true;
}
function validLegacy(record, operation) {
    if (!object(record, fields) || !uuid.test(record.id) || !integer(record.sequence, 1e9) || record.sequence < 1
        || !date(record.started_at) || Date.parse(record.started_at) > Date.now() + 300000
        || record.protocol !== 'day1-20-v1' || record.consent_version !== 'comparison-1'
        || !['pilot','formal'].includes(record.run_type) || typeof record.is_test !== 'boolean'
        || !['ja','zh'].includes(record.language) || !integer(record.planned_minutes, 60) || !integer(record.position, 1)) return false;
    const profile = record.profile;
    if (!object(profile, ['jlpt','years','games','known']) || !['','N1','N2','N3','N4','N5','none'].includes(profile.jlpt)
        || !['','under1','1to3','3to5','over5'].includes(profile.years)
        || !['','daily','weekly','monthly','rarely'].includes(profile.games) || !(profile.known === null || words(profile.known))) return false;
    if (!measure(record.cards, ['index']) || !integer(record.cards.index, 19)
        || !measure(record.game, ['completed_tasks','game_stage','sample_count','issue_count'])
        || !integer(record.game.completed_tasks, 4) || !integer(record.game.sample_count, 1000) || !integer(record.game.issue_count, 1000)
        || !['opening','letter','letter_done','departure','shop','park','station','complete'].includes(record.game.game_stage)) return false;
    if (record.game.completed && record.game.completed_tasks !== 4) return false;
    if (operation === 'start') return record.stage === 'registering' && record.order === null && record.position === 0
        && !record.cards.started_at && !record.game.started_at && record.final === null;
    if (!['cards_first','game_first'].includes(record.order)
        || !['ready','cards','game','rating','break','comparison','done','withdrawn'].includes(record.stage)) return false;
    const method = (record.order === 'cards_first' ? ['cards','game'] : ['game','cards'])[record.position];
    if (['cards','game'].includes(record.stage) && (record.stage !== method || !record[method].started_at)) return false;
    if (record.stage === 'rating' && !record[method].completed) return false;
    if (record.stage === 'break' && (record.position !== 1 || !(record.order === 'cards_first' ? record.cards.ratings : record.game.ratings))) return false;
    if (['comparison','done'].includes(record.stage) && (!record.cards.ratings || !record.game.ratings || record.position !== 1)) return false;
    if (record.stage !== 'done') return record.final === null;
    return object(record.final, ['preference','reason','difficulty']) && ['cards','game','same'].includes(record.final.preference)
        && typeof record.final.reason === 'string' && record.final.reason.length <= 1000
        && typeof record.final.difficulty === 'string' && record.final.difficulty.length <= 1000;
}
function validTest(test, ids) {
    if (!object(test,['items','index','started_at','submitted_at','score']) || !Array.isArray(test.items)
        || test.items.length!==ids.length || !integer(test.index,ids.length-1) || !date(test.started_at)
        || Date.parse(test.started_at)>Date.now()+300000 || new Set(test.items.map(item=>item?.id)).size!==ids.length) return false;
    for (const item of test.items) {
        if (!object(item,['id','choices','answer']) || !ids.includes(item.id) || !Array.isArray(item.choices)
            || item.choices.length!==4 || [...item.choices].sort().join(',')!=='0,1,2,3'
            || !(item.answer===null || integer(item.answer,4))) return false;
    }
    if (test.submitted_at===null) return test.score===null;
    return date(test.submitted_at) && Date.parse(test.submitted_at)>=Date.parse(test.started_at)
        && Date.parse(test.submitted_at)<=Date.now()+300000 && test.items.every(item=>item.answer!==null)
        && integer(test.score,ids.length) && test.score===L.scoreAnswers(test.items);
}
function learningMeasure(value,extra,ids) {
    if (!object(value,[...baseMeasure,...extra]) || !Array.isArray(value.confirmed) || value.confirmed.length>ids.length
        || new Set(value.confirmed).size!==value.confirmed.length || value.confirmed.some(id=>!ids.includes(id))
        || !integer(value.active_ms,172800000) || !integer(value.elapsed_ms,2592000000)
        || typeof value.completed!=='boolean' || !ratings(value.ratings)
        || !(value.started_at===null || date(value.started_at)) || !(value.ended_at===null || date(value.ended_at))) return false;
    if (value.completed && (!value.started_at || !value.ended_at || value.confirmed.length!==6 || Date.parse(value.ended_at)<Date.parse(value.started_at))) return false;
    return !value.ratings || value.completed;
}
function validLearning(record,operation) {
    const daily = L.isDaily(record);
    if (!object(record,[...fields,'assignment','tests','protocol_confirmed']) || !uuid.test(record.id)
        || !integer(record.sequence,1e9) || record.sequence<1 || !date(record.started_at) || Date.parse(record.started_at)>Date.now()+300000
        || record.consent_version!==(daily?'comparison-daily-3':'comparison-learning-2') || !['pilot','formal'].includes(record.run_type)
        || typeof record.is_test!=='boolean' || typeof record.protocol_confirmed!=='boolean'
        || !['ja','zh'].includes(record.language) || !integer(record.planned_minutes,60) || !integer(record.position,1)
        || (record.run_type==='formal' && (!record.protocol_confirmed || !record.planned_minutes))) return false;
    const p=record.profile;
    if (!object(p,['jlpt','years','games','known','level_self','test_language']) || !(daily?['','N1','N2','N3','N4','N5','none']:['N1','N2','N3','N4','N5','none']).includes(p.jlpt)
        || !(daily?['','under1','1to3','3to5','over5']:['under1','1to3','3to5','over5']).includes(p.years) || !(daily?['','daily','weekly','monthly','rarely']:['daily','weekly','monthly','rarely']).includes(p.games)
        || p.known!==null || !['zh','en'].includes(p.test_language)
        || (!daily && p.jlpt==='none'?!['beginner','simple','articles','advanced'].includes(p.level_self):p.level_self!=='')) return false;
    if (!object(record.tests,['pre','cards','game']) || !validTest(record.tests.pre,L.allWords(record).map(word=>word.id))) return false;
    const starting=operation==='start';
    if (starting ? record.assignment!==null : ![1,2,3,4].includes(record.assignment)) return false;
    const all=L.allWords(record).map(word=>word.id);
    const cardIds=starting?all:L.idsFor(record,'cards'),gameIds=starting?all:L.idsFor(record,'game');
    if (!learningMeasure(record.cards,['index'],cardIds) || !integer(record.cards.index,5)
        || !learningMeasure(record.game,['completed_tasks','game_stage','sample_count','issue_count'],gameIds)
        || !integer(record.game.completed_tasks,4) || !integer(record.game.sample_count,1000) || !integer(record.game.issue_count,1000)
        || !['opening','letter','letter_done','departure','shop','park','station','complete'].includes(record.game.game_stage)) return false;
    if (record.game.completed && record.game.completed_tasks!==4) return false;
    for(const method of ['cards','game']) {
        const test=record.tests[method];
        if (record[method].completed) {
            if (!validTest(test,L.idsFor(record,method)) || Date.parse(test.started_at)<Date.parse(record[method].ended_at)) return false;
        } else if(test!==null) return false;
        if(record[method].ratings && !test?.submitted_at) return false;
        if(record[method].started_at && (!record.tests.pre.submitted_at || Date.parse(record[method].started_at)<Date.parse(record.tests.pre.submitted_at))) return false;
    }
    if(starting) return record.stage==='registering' && record.order===null && record.position===0
        && !record.cards.started_at && !record.game.started_at && record.final===null
        && !record.tests.pre.submitted_at && record.tests.pre.items.every(item=>item.answer===null);
    if(record.order!==(record.assignment<=2?'cards_first':'game_first')
        || !['pretest','ready','cards','game','posttest','rating','break','comparison','done','withdrawn'].includes(record.stage)) return false;
    const method=(record.order==='cards_first'?['cards','game']:['game','cards'])[record.position];
    if(record.stage==='pretest' && (record.tests.pre.submitted_at || record.position!==0 || record.cards.started_at || record.game.started_at)) return false;
    if(!['pretest','withdrawn'].includes(record.stage) && !record.tests.pre.submitted_at) return false;
    if(['cards','game'].includes(record.stage) && (record.stage!==method || !record[method].started_at || record[method].completed)) return false;
    if(record.stage==='posttest' && (!record[method].completed || record.tests[method]?.submitted_at)) return false;
    if(record.stage==='rating' && !record.tests[method]?.submitted_at) return false;
    if(record.stage==='break' && (record.position!==1 || !(record.order==='cards_first'?record.cards.ratings:record.game.ratings))) return false;
    if(['comparison','done'].includes(record.stage) && (!record.cards.ratings || !record.game.ratings || record.position!==1)) return false;
    if(record.stage!=='done') return record.final===null;
    return object(record.final,['preference','reason','difficulty']) && ['cards','game','same'].includes(record.final.preference)
        && typeof record.final.reason==='string' && record.final.reason.length<=1000
        && typeof record.final.difficulty==='string' && record.final.difficulty.length<=1000;
}
export function validStudy(record,operation) {
    return L.isLearning(record)?validLearning(record,operation):validLegacy(record,operation);
}
