(function () {
    'use strict';
    const L = window.KotobaStudyLearning;
    const columns = ['participant_code','protocol','run_type','is_test','assigned_order','status','language','jlpt','study_years','game_frequency','known_words','planned_minutes','cards_active_ms','cards_elapsed_ms','game_active_ms','game_elapsed_ms','cards_words','game_words','completed_tasks','sample_count','issue_count','cards_fun','game_fun','cards_clarity','game_clarity','cards_again','game_again','preference','reason','difficulty','registered_at','updated_at'];
    columns.push('assignment','material_version','protocol_confirmed','test_language','level_self','cards_group','game_group','pre_total','cards_pre','cards_post','game_pre','game_post','cards_gain','game_gain','gain_difference','pre_test','cards_test','game_test');
    function flatten(record) {
        const result = {
            participant_code:record.code, protocol:record.protocol, run_type:record.run_type, is_test:record.is_test,
            assigned_order:record.order, status:record.stage, language:record.language,
            jlpt:record.profile.jlpt, study_years:record.profile.years, game_frequency:record.profile.games,
            known_words:Array.isArray(record.profile.known) ? record.profile.known.length : '', planned_minutes:record.planned_minutes,
            cards_active_ms:record.cards.active_ms, cards_elapsed_ms:record.cards.elapsed_ms,
            game_active_ms:record.game.active_ms, game_elapsed_ms:record.game.elapsed_ms,
            cards_words:record.cards.confirmed.length, game_words:record.game.confirmed.length,
            completed_tasks:record.game.completed_tasks, sample_count:record.game.sample_count, issue_count:record.game.issue_count,
            cards_fun:record.cards.ratings?.fun ?? '', game_fun:record.game.ratings?.fun ?? '',
            cards_clarity:record.cards.ratings?.clarity ?? '', game_clarity:record.game.ratings?.clarity ?? '',
            cards_again:record.cards.ratings?.again ?? '', game_again:record.game.ratings?.again ?? '',
            preference:record.final?.preference ?? '', reason:record.final?.reason ?? '', difficulty:record.final?.difficulty ?? '',
            registered_at:record.started_at, updated_at:record.final ? record.game.ended_at : ''
        };
        if (L?.isLearning(record)) {
            const cp=L.score(record.tests.pre,L.idsFor(record,'cards')),gp=L.score(record.tests.pre,L.idsFor(record,'game'));
            const ca=L.score(record.tests.cards),ga=L.score(record.tests.game);
            Object.assign(result,{assignment:record.assignment,material_version:L.versionFor(record),protocol_confirmed:record.protocol_confirmed,
                test_language:record.profile.test_language,level_self:record.profile.level_self,
                cards_group:L.groupFor(record.assignment,'cards'),game_group:L.groupFor(record.assignment,'game'),
                pre_total:L.score(record.tests.pre),cards_pre:cp,cards_post:ca,game_pre:gp,game_post:ga,
                cards_gain:cp===null||ca===null?null:ca-cp,game_gain:gp===null||ga===null?null:ga-gp,
                gain_difference:cp===null||ca===null||gp===null||ga===null?null:(ga-gp)-(ca-cp),
                pre_test:JSON.stringify(record.tests.pre),cards_test:JSON.stringify(record.tests.cards),game_test:JSON.stringify(record.tests.game)});
        }
        return result;
    }
    function csv(rows) {
        const quote = value => {
            let text = String(value ?? '');
            // Free-text exports must not turn into spreadsheet formulas.
            if (typeof value !== 'number' && /^[=+@\-\t\r]/.test(text)) text = "'" + text;
            return '"' + text.replaceAll('"', '""') + '"';
        };
        return '\uFEFF' + [columns, ...rows.map(row => columns.map(column => row[column]))].map(row => row.map(quote).join(',')).join('\r\n');
    }
    function parseCSV(text) {
        if (text.length > 10000000) throw new Error('CSVは10MB以下にしてください。');
        const rows = [];
        let row = [], field = '', quoted = false;
        for (let index = 0; index < text.length; index++) {
            const char = text[index];
            if (char === '"') {
                if (quoted && text[index + 1] === '"') { field += '"'; index++; }
                else quoted = !quoted;
            } else if (char === ',' && !quoted) { row.push(field); field = ''; }
            else if ((char === '\n' || char === '\r') && !quoted) {
                if (char === '\r' && text[index + 1] === '\n') index++;
                row.push(field); if (row.some(value => value !== '')) rows.push(row);
                row = []; field = '';
            } else field += char;
        }
        if (quoted) throw new Error('CSVの引用符が閉じていません。');
        row.push(field); if (row.some(value => value !== '')) rows.push(row);
        const headers = (rows.shift() || []).map(value => value.replace(/^\uFEFF/, ''));
        if (!['participant_code','protocol','run_type','is_test','status','cards_fun','game_fun'].every(column => headers.includes(column))) throw new Error('study_summaryから出力したCSVを選んでください。');
        return rows.map(values => Object.fromEntries(headers.map((column, index) => [column, values[index] ?? ''])));
    }
    function median(numbers) {
        if (!numbers.length) return null;
        const sorted = [...numbers].sort((a,b) => a-b), middle = Math.floor(sorted.length / 2);
        return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
    }
    function signTest(positive, negative) {
        const n = positive + negative;
        if (!n) return null;
        const k = Math.min(positive, negative), terms = [];
        let log = -n * Math.log(2);
        for (let i = 0; i <= k; i++) {
            terms.push(log);
            log += Math.log(n - i) - Math.log(i + 1);
        }
        const largest = Math.max(...terms);
        return Math.min(1, 2 * Math.exp(largest) * terms.reduce((sum, value) => sum + Math.exp(value - largest), 0));
    }
    function summarize(rows, {includePilot = false, includeTest = false, protocol = L?.protocol || 'day1-20-v1'} = {}) {
        const learning=!!L?.isLearning({protocol});
        const selected = rows.filter(row => row.protocol === protocol && (includePilot || row.run_type === 'formal') && (includeTest || ![true,'true','t','1'].includes(row.is_test)));
        const score = value => value !== '' && value != null && Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= 5;
        const validCount=value=>value!==''&&value!=null&&Number.isInteger(Number(value))&&Number(value)>=0&&Number(value)<=6;
        const paired = selected.filter(row => row.status === 'done' && Number(row.cards_words) === (learning?6:20) && Number(row.game_words) === (learning?6:20) && Number(row.completed_tasks) === 4 &&
            (!learning || ['cards_pre','cards_post','game_pre','game_post'].every(key=>validCount(row[key]))) &&
            ['fun','clarity','again'].every(item => score(row['cards_' + item]) && score(row['game_' + item])));
        const items = ['fun','clarity','again'].map(id => {
            const cards = paired.map(row => Number(row['cards_' + id]));
            const game = paired.map(row => Number(row['game_' + id]));
            const differences = game.map((value,index) => value - cards[index]);
            const positive = differences.filter(value => value > 0).length;
            const negative = differences.filter(value => value < 0).length;
            return {id,cardsMedian:median(cards),gameMedian:median(game),differenceMedian:median(differences),positive,negative,ties:paired.length-positive-negative,p:!learning&&id === 'fun' ? signTest(positive,negative) : null};
        });
        let gains=null;
        if(learning){
            const cards=paired.map(row=>Number(row.cards_post)-Number(row.cards_pre));
            const game=paired.map(row=>Number(row.game_post)-Number(row.game_pre));
            const differences=game.map((value,index)=>value-cards[index]);
            const positive=differences.filter(value=>value>0).length,negative=differences.filter(value=>value<0).length;
            gains={cardsMedian:median(cards),gameMedian:median(game),differenceMedian:median(differences),positive,negative,ties:paired.length-positive-negative,
                p:signTest(positive,negative),cardsCeiling:paired.filter(row=>Number(row.cards_pre)===6).length,gameCeiling:paired.filter(row=>Number(row.game_pre)===6).length};
        }
        return {selected,paired,items,gains,learning,preferences:['cards','game','same'].map(id => ({id,count:paired.filter(row => row.preference === id).length}))};
    }
    window.KotobaStudyAnalysis = {columns,flatten,csv,parseCSV,median,signTest,summarize};
})();
