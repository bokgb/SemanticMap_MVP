(function () {
    'use strict';
    if (!/\/(experiment|study-results)\.html$/.test(location.pathname) && !new URLSearchParams(location.search).has('study')) return;
    const vocabulary = window.KotobaStudyVocabulary;
    const L = window.KotobaStudyLearning;
    const key = 'kotoba-hunter-comparison-v1';
    const endpoint = 'https://lzjbxukiptyyzebbvrro.supabase.co/functions/v1/record-study';
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
    let syncing = null;
    let clockAt = Date.now();
    let previouslyVisible = !document.hidden;
    let lastError = '';

    function read() {
        const data = JSON.parse(localStorage.getItem(key) || '{"version":1,"current":null,"records":[]}');
        if (data.version !== 1 || !Array.isArray(data.records)) throw new Error('保存した研究データを読み込めません。実施者に知らせてください。');
        return data;
    }
    function current() {
        const data = read();
        return data.records.find(record => record.id === data.current) || null;
    }
    function write(data, notify = true) {
        localStorage.setItem(key, JSON.stringify(data));
        if (notify) window.dispatchEvent(new CustomEvent('studychange'));
    }
    function condition(record = current()) {
        if (!record) return null;
        const sequence = record.order === 'cards_first' ? ['cards', 'game'] : ['game', 'cards'];
        return sequence[record.position];
    }
    async function mutate(change, notify = true) {
        const operation = () => {
            const data = read();
            const record = data.records.find(row => row.id === data.current);
            if (!record) throw new Error('参加者の記録がありません。');
            change(record);
            record.sequence++;
            write(data, notify);
            return record;
        };
        if (navigator.locks) return navigator.locks.request(key, operation);
        return operation();
    }
    function payload(record) {
        const { id, sequence, started_at, protocol, consent_version, run_type, is_test, language,
            order, planned_minutes, profile, stage, position, cards, game, final } = record;
        const value = { id, sequence, started_at, protocol, consent_version, run_type, is_test, language,
            order, planned_minutes, profile, stage, position, cards, game, final };
        if (L?.isLearning(record)) Object.assign(value,{assignment:record.assignment,tests:record.tests,protocol_confirmed:record.protocol_confirmed});
        return value;
    }
    async function request(record, op) {
        const response = await fetch(endpoint, {
            method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + record.write_key },
            body: JSON.stringify({ op, record: payload(record) }), signal: AbortSignal.timeout(12000), keepalive: true
        });
        if (!response.ok) throw new Error('保存先に接続できません。通信を確認して、もう一度お試しください。');
        const result = await response.json();
        if (!result.ok) throw new Error('保存できませんでした。実施者に知らせてください。');
        return result;
    }
    async function register() {
        const run = current();
        if (!run || run.stage !== 'registering') return run;
        const result = await request(run, 'start');
        return mutate(record => {
            if (record.id !== run.id || record.stage !== 'registering') return;
            record.order = result.order;
            record.code = result.code;
            if (L?.isLearning(record)) {
                if (![1,2,3,4].includes(result.assignment)) throw new Error('割り当てを確認できません。もう一度接続してください。');
                record.assignment=result.assignment;
                record.stage='pretest';
            } else record.stage = 'ready';
        });
    }
    async function start(profile, options) {
        const data = read();
        const old = current();
        if (old && !['done', 'withdrawn'].includes(old.stage)) throw new Error('前の参加者の記録を先に終了してください。');
        const bytes = crypto.getRandomValues(new Uint8Array(32));
        const empty = () => ({ started_at: null, ended_at: null, active_ms: 0, elapsed_ms: 0,
            confirmed: [], completed: false, ratings: null });
        const record = {
            id: crypto.randomUUID(), write_key: Array.from(bytes, n => n.toString(16).padStart(2, '0')).join(''),
            sequence: 1, ack: 0, code: '', started_at: new Date().toISOString(), protocol: vocabulary.version,
            consent_version: vocabulary.version === L?.protocol ? 'comparison-daily-3' : 'comparison-1', run_type: options.run_type, is_test: local,
            language: options.language, planned_minutes: options.planned_minutes, profile,
            order: null, stage: 'registering', position: 0, cards: { ...empty(), index: 0 },
            game: { ...empty(), completed_tasks: 0, game_stage: 'opening', sample_count: 0, issue_count: 0 }, final: null
        };
        if (L?.isLearning(record)) Object.assign(record,{assignment:null,protocol_confirmed:!!options.protocol_confirmed,
            tests:{pre:L.makeQuiz(L.words.map(word => word.id)),cards:null,game:null}});
        data.records.push(record); data.current = record.id;
        write(data);
        return register();
    }
    async function flush() {
        if (syncing || navigator.onLine === false) return syncing;
        syncing = (async () => {
            try {
                for (const snapshot of read().records.filter(row => row.order && row.sequence > row.ack)) {
                    await request(snapshot, 'save');
                    const operation = () => {
                        const data = read();
                        const row = data.records.find(item => item.id === snapshot.id);
                        if (row) row.ack = Math.max(row.ack, snapshot.sequence);
                        write(data, false);
                    };
                    if (navigator.locks) await navigator.locks.request(key, operation); else operation();
                }
                lastError = '';
            } catch (error) { lastError = error.message; }
            window.dispatchEvent(new CustomEvent('studysync'));
        })();
        try { await syncing; } finally { syncing = null; }
    }
    async function tick() {
        const now = Date.now();
        const delta = Math.min(60000, Math.max(0, now - clockAt));
        clockAt = now;
        const visible = previouslyVisible;
        previouslyVisible = !document.hidden;
        const run = current();
        const method = condition(run);
        // A card clock must not run from a second tab displaying the game or the results.
        const ownPage = method === 'game' ? !!window.SemanticMap?.studyGame?.active : location.pathname.endsWith('/experiment.html');
        if (!run || run.stage !== method || !visible || !ownPage || !delta) return;
        await mutate(record => { record[method].active_ms += delta; }, false);
    }
    async function begin() {
        const run = current();
        if (!run || !['ready', 'break'].includes(run.stage)) throw new Error('体験を始める順番を確認してください。');
        clockAt = Date.now(); previouslyVisible = !document.hidden;
        await mutate(record => {
            const method = condition(record);
            record.stage = method;
            record[method].started_at ||= new Date().toISOString();
        });
        void flush();
    }
    async function confirmWords(method, ids) {
        await mutate(record => {
            if (record.stage !== method) return;
            record[method].confirmed = [...new Set([...record[method].confirmed, ...ids])];
        }, false);
    }
    async function finishCondition() {
        await tick();
        return mutate(record => {
            const method = condition(record);
            const item = record[method];
            if (record.stage !== method || item.confirmed.length !== vocabulary.wordsFor(record,method).length || (method === 'game' && item.completed_tasks !== 4)) {
                throw new Error('まだ体験が終わっていません。ことばと課題を確認してください。');
            }
            item.completed = true;
            item.ended_at = new Date().toISOString();
            item.elapsed_ms = Math.max(0, Date.now() - Date.parse(item.started_at));
            if (L?.isLearning(record)) {
                record.tests[method]=L.makeQuiz(L.idsFor(record,method));
                record.stage='posttest';
            } else record.stage = 'rating';
        });
    }
    function quizKey(record=current()) { return record?.stage === 'pretest' ? 'pre' : condition(record); }
    async function answerTest(answer) {
        if (!Number.isInteger(answer) || answer<0 || answer>4) throw new Error('答えを選んでください。');
        await mutate(record => {
            if (!L?.isLearning(record) || !['pretest','posttest'].includes(record.stage)) throw new Error('回答の順番を確認してください。');
            const quiz=record.tests[quizKey(record)];
            if (quiz.submitted_at) throw new Error('回答は送信済みです。');
            quiz.items[quiz.index].answer=answer;
            quiz.index=Math.min(quiz.items.length-1,quiz.index+1);
        });
        void flush();
    }
    async function submitTest() {
        await mutate(record => {
            if (!L?.isLearning(record) || !['pretest','posttest'].includes(record.stage)) throw new Error('回答の順番を確認してください。');
            const quiz=record.tests[quizKey(record)];
            if (quiz.items.some(item => item.answer===null)) throw new Error('すべて答えてください。「分からない」も選べます。');
            quiz.score=L.scoreAnswers(quiz.items);quiz.submitted_at=new Date().toISOString();
            record.stage=record.stage==='pretest'?'ready':'rating';
        });
        void flush();
    }
    async function saveRatings(ratings) {
        if (!['fun', 'clarity', 'again'].every(id => Number.isInteger(ratings[id]) && ratings[id] >= 1 && ratings[id] <= 5)) throw new Error('3つの質問に答えてください。');
        await mutate(record => {
            if (record.stage !== 'rating') throw new Error('回答の順番を確認してください。');
            record[condition(record)].ratings = ratings;
            if (record.position === 0) { record.position = 1; record.stage = 'break'; }
            else record.stage = 'comparison';
        });
        void flush();
    }
    async function finish(final, profile) {
        if (!['cards', 'game', 'same'].includes(final.preference)) throw new Error('希望する方法を選んでください。');
        await mutate(record => {
            if (record.stage !== 'comparison' || !record.cards.ratings || !record.game.ratings) throw new Error('両方の体験と回答を先に終えてください。');
            if (profile) record.profile = { ...record.profile, jlpt: profile.jlpt, years: profile.years, games: profile.games };
            record.final = final; record.stage = 'done';
        });
        await flush();
    }
    async function withdraw() {
        await tick();
        await mutate(record => { record.stage = 'withdrawn'; });
        await flush();
    }
    async function nextParticipant() {
        const data = read();
        const previous = current();
        if (previous && !['done', 'withdrawn'].includes(previous.stage)) throw new Error('体験を終了してから、次の人を始めてください。');
        if (previous) {
            // Release this participant's local photos before another person uses the phone.
            for (const prefix of ['kotoba-hunter-progress-v1','kotoba-hunter-before-play-v2','kotoba-hunter-seven-days-v1']) {
                localStorage.removeItem(prefix + ':study:' + previous.id);
            }
        }
        data.current = null; write(data);
    }
    function syncStatus() {
        const record = current();
        return { pending: read().records.filter(row => row.order && row.sequence > row.ack).length,
            saved: !!record && record.ack >= record.sequence, error: lastError };
    }
    window.KotobaStudyStore = { read, current, condition, mutate, start, register, flush, tick, begin,
        confirmWords, finishCondition, saveRatings, finish, withdraw, nextParticipant, payload, syncStatus,quizKey,answerTest,submitTest };
    setInterval(() => { void tick().then(flush).catch(error => { lastError = error.message; }); }, 10000);
    document.addEventListener('visibilitychange', () => { void tick().then(flush).catch(error => { lastError = error.message; }); });
    window.addEventListener('pagehide', () => { void tick().then(flush).catch(() => {}); });
    window.addEventListener('online', () => void flush());
    window.addEventListener('storage', event => { if (event.key === key) window.dispatchEvent(new CustomEvent('studychange')); });
})();
