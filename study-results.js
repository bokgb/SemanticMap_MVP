(function () {
    'use strict';
    const A = window.KotobaStudyAnalysis;
    const escape = window.KotobaStudyVocabulary.escape;
    const S = window.KotobaStudyStore;
    let rows = S.read().records.filter(row => row.code).map(A.flatten);
    let source = 'この端末の記録';
    const number = value => value == null ? '—' : String(value);
    const title = {fun:'楽しかった',clarity:'使い方が分かりやすかった',again:'またこの方法で学びたい'};
    const preference = {cards:'単語カード',game:'ゲーム',same:'同じくらい'};
    if (new URLSearchParams(location.search).get('pilot') === '1') document.getElementById('include-pilot').checked = true;
    function render() {
        const data = A.summarize(rows, {includePilot:document.getElementById('include-pilot').checked,includeTest:document.getElementById('include-test').checked,protocol:document.getElementById('analysis-protocol').value});
        document.getElementById('analysis-source').textContent = source + ' · 読み込んだ記録 ' + rows.length + '件';
        const container = document.getElementById('analysis-results');
        container.innerHTML = `<h2>対象の記録 ${data.selected.length}件 · 両方の回答がそろった記録 ${data.paired.length}件</h2>
            <p>未完了・回答不足などで、比較から外れた記録 ${data.selected.length-data.paired.length}件。</p>`;
        if (!data.paired.length) { container.insertAdjacentHTML('beforeend','<p class="study-notice">比較できる回答はまだありません。実際の参加者の記録がそろったら、ここに表示します。</p>'); return; }
        const pText=p=>p==null?'算出対象なし（全員同点）':p<.0001?'&lt;0.0001':p.toFixed(4);
        if(data.learning){
            const g=data.gains;
            container.insertAdjacentHTML('beforeend',`<h2>ことばの点数の伸び（各6点満点）</h2><p>カードの伸びの中央値 ${number(g.cardsMedian)}点 ／ ゲーム ${number(g.gameMedian)}点</p>
                <p>ゲームの伸びが大きい ${g.positive}人 ／ カード ${g.negative}人 ／ 同点 ${g.ties}人</p>
                <p>伸びの差（ゲーム−カード）の中央値 ${number(g.differenceMedian)}点 ／ 符号検定 p = ${pText(g.p)}</p>
                <p class="study-small">前テストが6点だった人：カード用の語 ${g.cardsCeiling}人、ゲーム用の語 ${g.gameCeiling}人。最初から満点の場合、伸びを測れません。</p>
                <div class="study-table-scroll"><table><thead><tr><th>番号</th><th>割り当て</th><th>カード 前→後</th><th>ゲーム 前→後</th><th>カードの伸び</th><th>ゲームの伸び</th></tr></thead><tbody>${data.paired.map(row=>`<tr><td>${escape(row.participant_code)}</td><td>${escape(row.assignment)}</td><td>${escape(row.cards_pre)} → ${escape(row.cards_post)}</td><td>${escape(row.game_pre)} → ${escape(row.game_post)}</td><td>${Number(row.cards_post)-Number(row.cards_pre)}</td><td>${Number(row.game_post)-Number(row.game_pre)}</td></tr>`).join('')}</tbody></table></div><h2>体験の感想（1〜5点）</h2>`);
        }
        container.insertAdjacentHTML('beforeend',`<div class="study-table-scroll"><table><thead><tr><th>項目</th><th>カード中央値</th><th>ゲーム中央値</th><th>ゲームが高い</th><th>カードが高い</th><th>同点</th></tr></thead><tbody>${data.items.map(item => `<tr><td>${title[item.id]}</td><td>${number(item.cardsMedian)}</td><td>${number(item.gameMedian)}</td><td>${item.positive}人</td><td>${item.negative}人</td><td>${item.ties}人</td></tr>`).join('')}</tbody></table></div>`);
        const primary = data.items[0];
        container.insertAdjacentHTML('beforeend',`${data.learning?'':`<p>楽しさの符号検定 p = ${pText(primary.p)} ／ 同点を除いた人数 ${primary.positive+primary.negative}人</p>`}
            <p>${data.preferences.map(item => `${preference[item.id]}を希望 ${item.count}人`).join(' ／ ')}</p>
            <p class="study-small">カードから始めた人 ${data.paired.filter(row => row.assigned_order === 'cards_first').length}人 ／ ゲームから始めた人 ${data.paired.filter(row => row.assigned_order === 'game_first').length}人</p>
            <h2>参加者ごとの記録</h2><div class="study-table-scroll"><table><thead><tr><th>番号</th><th>順番</th><th>カードの楽しさ</th><th>ゲームの楽しさ</th><th>カード経過分</th><th>ゲーム経過分</th><th>サンプル利用</th></tr></thead><tbody>${data.paired.map(row => `<tr><td>${escape(row.participant_code)}</td><td>${row.assigned_order==='cards_first'?'カードから':'ゲームから'}</td><td>${escape(row.cards_fun)}</td><td>${escape(row.game_fun)}</td><td>${(Number(row.cards_elapsed_ms)/60000).toFixed(1)}</td><td>${(Number(row.game_elapsed_ms)/60000).toFixed(1)}</td><td>${escape(row.sample_count)}</td></tr>`).join('')}</tbody></table></div>
            <h2>評価の理由・困った点</h2>${data.paired.map(row => `<article class="study-notice"><strong>${escape(row.participant_code)}</strong><p>${escape(row.reason || '理由の回答なし')}</p><p>${escape(row.difficulty || '困った点の回答なし')}</p></article>`).join('')}`);
    }
    document.getElementById('export-csv').addEventListener('click', () => {
        const blob = new Blob([A.csv(S.read().records.filter(row => row.code).map(A.flatten))], {type:'text/csv;charset=utf-8'});
        const url = URL.createObjectURL(blob), anchor = document.createElement('a');
        anchor.href = url; anchor.download = 'kotoba-comparison-' + new Date().toISOString().slice(0,10) + '.csv'; anchor.click();
        setTimeout(() => URL.revokeObjectURL(url),1000);
    });
    document.getElementById('import-csv').addEventListener('change', async event => {
        const error = document.getElementById('analysis-error'); error.textContent = '';
        try {
            const file = event.target.files[0]; if (!file) return;
            if (file.size > 10000000) throw new Error('CSVは10MB以下にしてください。');
            const imported = A.parseCSV(await file.text());
            const codes = imported.map(row => row.participant_code);
            if (codes.some((code,index) => !code || codes.indexOf(code) !== index)) throw new Error('空の番号、または重複した番号があります。CSVを確認してください。');
            rows = imported; source = file.name; render();
        } catch (problem) { error.textContent = problem.message; }
    });
    document.getElementById('include-pilot').addEventListener('change',render);
    document.getElementById('include-test').addEventListener('change',render);
    document.getElementById('analysis-protocol').addEventListener('change',render);
    window.addEventListener('studychange',() => { if (source === 'この端末の記録') { rows = S.read().records.filter(row => row.code).map(A.flatten); render(); } });
    render();
})();
