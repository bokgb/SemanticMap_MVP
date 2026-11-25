(function () {
    'use strict';
    const V = window.KotobaStudyVocabulary;
    const S = window.KotobaStudyStore;
    const L = window.KotobaStudyLearning;
    const app = document.getElementById('study-app');
    const status = document.getElementById('study-status');
    let language = new URLSearchParams(location.search).get('lang') === 'zh' ? 'zh' : 'ja';
    let renderedStage = '';
    let interacting = false;
    const t = (ja, zh) => language === 'zh' ? zh : ja;
    const methodName = method => method === 'cards' ? t('単語カード', '单词卡') : t('ゲーム', '游戏');
    const button = (action, text, secondary = false) => `<button type="button" class="study-${secondary ? 'secondary' : 'primary'}" data-study="${action}">${text}</button>`;
    const options = (entries, selected = '') => '<option value="">' + t('回答しない', '暂不回答') + '</option>' + entries.map(([id, ja, zh]) => `<option value="${id}"${id === selected ? ' selected' : ''}>${t(ja, zh)}</option>`).join('');

    function profileQuestions(profile, learning = false) {
        if (learning) return `<fieldset><legend>${t('はじめる前に','开始之前')}</legend>
            <label>${t('JLPTのレベル（任意）','JLPT等级（选填）')}<select name="jlpt">${options(['N1','N2','N3','N4','N5'].map(id=>[id,id,id]).concat([['none','未受験・合格なし','未参加／暂无合格等级']]),profile.jlpt)}</select></label>
            <label>${t('ことばの意味を表示する言語','词义显示语言')}<select name="test_language" required><option value="zh"${language==='zh'?' selected':''}>中文</option><option value="en"${language==='ja'?' selected':''}>English</option></select></label></fieldset>`;
        const required=learning?' required':'';
        const selectOptions=(values,value) => options(values,value).replace(t('回答しない','暂不回答'),t('選んでください','请选择'));
        return `<fieldset><legend>${learning?t('あなたについて','关于你'):t('あなたについて（すべて任意）', '关于你（全部选填）')}</legend>
            <label>${t('合格したJLPTのレベル', '已通过的JLPT等级')}<select name="jlpt"${required}>${selectOptions(['N1','N2','N3','N4','N5'].map(id => [id,id,id]).concat([['none','未受験・合格なし','未参加／暂无合格等级']]),profile.jlpt)}</select></label>
            ${learning?`<label data-level-self hidden>${t('日本語はどのくらい分かりますか。', '你的日语理解程度如何？')}<select name="level_self">${selectOptions([['beginner','まだ短い文を読むのが難しい','阅读短句仍有困难'],['simple','短い文なら読める','能阅读简单短句'],['articles','日常の文章を読める','能阅读日常文章'],['advanced','難しい文章もだいたい読める','较难的文章也基本能读懂']],profile.level_self)}</select></label>`:''}
            <label>${t('日本語を学んだ期間', '日语学习时间')}<select name="years"${required}>${selectOptions([['under1','1年未満','不到1年'],['1to3','1〜3年未満','1至不足3年'],['3to5','3〜5年未満','3至不足5年'],['over5','5年以上','5年以上']],profile.years)}</select></label>
            <label>${t('普段、ゲームをする頻度', '平时玩游戏的频率')}<select name="games"${required}>${selectOptions([['daily','ほぼ毎日','几乎每天'],['weekly','週に何回か','每周几次'],['monthly','月に何回か','每月几次'],['rarely','ほとんどしない','几乎不玩']],profile.games)}</select></label>
            ${learning?`<label>${t('問題の意味を表示する言語', '测验释义使用的语言')}<select name="test_language" required><option value="zh"${language==='zh'?' selected':''}>中文</option><option value="en"${language==='ja'?' selected':''}>English</option></select></label>`:''}</fieldset>`;
    }

    function syncStatus() {
        try {
            if (S.current()?.stage === 'registering') {
                status.textContent = t('接続待ちです。体験はまだ始まっていません。「もう一度接続する」で再開できます。', '正在等待连接，体验尚未开始。可以点击「重新连接」继续。');
                return;
            }
            const sync = S.syncStatus();
            status.classList.toggle('study-warning', !!sync.error);
            status.textContent = sync.error ? t('未送信の記録はこのブラウザーに保存しています。接続を確認して「再送信」を押してください。', '未发送的记录已保存在当前浏览器，请检查网络并重试。') :
                sync.pending ? t('記録を送信しています…', '正在保存记录…') : t('保存済み', '已保存');
            if (!S.current()) status.textContent = '';
        } catch (error) { status.textContent = error.message; }
    }
    function setup() {
        return `<h1>${t('学習体験の比較', '学习体验对比')}</h1>
            <p>${t('単語カードと、写真で手紙を作るゲームを体験します。短いことばの問題と、感想にも答えてください。','分别体验单词卡和拍照写信的游戏，再回答简短词汇题和感受评价。')}</p>
            <div class="study-notice"><p>${t('参加は自由で、いつでもやめられます。回答、体験順、時間、進み具合を参加者番号で記録します。途中でやめた場合も、そこまでの記録を保存します。','自愿参与，可随时停止。会按参加者编号保存回答、体验顺序、用时和进度；中途停止也会保留已有记录。')}</p>
            <p>${t('写真は物の認識のためGoogle Geminiへ送信し、このブラウザーにも保存します。研究の記録には写真や位置情報を保存しません。','照片会发送给Google Gemini识别，并保存在当前浏览器；研究记录不保存照片和位置。')}</p></div>
            <form id="study-setup">
            <label><input type="checkbox" name="consent" required>${t('日本語を母語としない18歳以上の学習者で、説明を読み、参加と記録に同意します。', '我的母语不是日语，已满18岁，已阅读说明，同意参与及记录。')}</label>
            ${profileQuestions({},true)}
            <details><summary>${t('実施者の設定', '研究者设置')}</summary>
            <label>${t('記録の種類', '记录类型')}<select name="run_type"><option value="pilot">${t('予備調査', '预试')}</option><option value="formal">${t('正式調査', '正式实验')}</option></select></label>
            <label>${t('各体験の予定時間（分）', '每种体验的预计分钟数')}<input name="planned_minutes" type="number" min="0" max="60" step="1" value="0"></label>
            <p class="study-small">${t('この版は日常の12語を使います。難しさと時間を予備調査で確かめてから、正式調査に使います。','本版使用12个日常词语。先通过预试确认难度和用时，再用于正式实验。')}</p>
            <label><input type="checkbox" name="protocol_confirmed">${t('正式調査用の教材・問題・時間と実施条件を確認した。', '已确认正式实验的教材、试题、用时和实施条件。')}</label>
            <p class="study-small">${t('予備調査では0でも始められます。正式調査では、予備調査で決めた予定時間を入力してください。時間で自動終了せず、実際の所要時間を記録します。', '预试可填0。正式实验请填写预试后确定的预计时长。系统不自动按时结束，会记录实际用时。')}</p>
            <p class="study-small">${t('このページの質問は、楽しさ・使いやすさ・再利用意向を別々に聞く独自の3項目です。IMI尺度は使用していません。', '本页使用自编的三道独立问题，分别评价乐趣、操作理解和再次使用意愿，并未采用IMI量表。')}</p></details>
            <div class="study-actions"><button class="study-primary" type="submit">${t('同意して始める', '同意并开始')}</button></div></form>
            <p class="study-small"><a href="./">${t('通常のゲームを開く', '打开普通游戏')}</a></p>`;
    }
    function ready(run) {
        const method = S.condition(run);
        return `<h1>${run.position === 0 ? t('最初の体験', '第一种体验') : t('次の体験', '第二种体验')}</h1>
            <p class="study-notice">${methodName(method)}</p>
            <p>${method === 'cards' ? t('ことばを、意味や短い文といっしょに見ます。前のカードにも戻れます。','查看词语、意思和短句，也可以返回复习。') : t('まずポコと会い、写真で手紙を作って駅に届けます。ことばのメモは、課題が終わったあとに開きます。','先与波可见面，拍照写信并送到车站。每段任务完成后，再回顾相关词语。')}</p>
            <p class="study-small">${t('体験する順番','本次体验顺序')}：${run.order==='cards_first'?t('単語カード → ゲーム','单词卡 → 游戏'):t('ゲーム → 単語カード','游戏 → 单词卡')}</p>
            <p class="study-small">${t('今回確認することば','本次学习词语')}　${V.wordsFor(run,method).length}</p>
            ${run.position ? `<p>${t('少し休んでから始めてください。', '稍作休息后再开始。')}</p>` : ''}
            ${run.planned_minutes ? `<p class="study-small">${t('予定時間', '预计时长')}　${run.planned_minutes}${t('分。実際にかかった時間も記録します。', '分钟，并记录实际用时。')}</p>` : ''}
            <div class="study-actions">${button('begin', t('体験を始める', '开始体验'))}</div>`;
    }
    function cards(run) {
        const words=V.wordsFor(run,'cards'),count=words.length,item=words[run.cards.index];
        return `<h1>${t('単語カード', '单词卡')}</h1><p>${run.cards.index + 1} / ${count}</p>
            <progress class="study-progress" max="${count}" value="${run.cards.confirmed.length}">${run.cards.confirmed.length}/${count}</progress>
            <article class="study-word">${V.wordContent(item, language, true,run.profile.test_language || language)}</article>
            <div class="study-actions">${button('previous', t('前へ', '上一张'), true)}${button('card-next', run.cards.index === count-1 ? t('このことばを確認する', '确认这个词语') : t('確認して次へ', '确认并进入下一张'))}</div>
            <p class="study-small">${t('確認したことば', '已确认词语')}　${run.cards.confirmed.length} / ${count}</p>
            ${run.cards.confirmed.length === count ? `<div class="study-actions">${button('finish-cards', t('体験を終えて、質問へ', '结束体验，进入测验'))}</div>` : ''}`;
    }
    function quiz(run) {
        const test=run.tests[S.quizKey(run)],item=test.items[test.index],word=L.byId(item.id);
        const answered=test.items.filter(q=>q.answer!==null).length;
        return `<h1>${run.stage==='pretest'?t('はじめのことばチェック','学习前小测验'):t('体験後のことばチェック','学习后小测验')}</h1>
            <p class="study-small">${test.index+1} / ${test.items.length}　${t('意味を選んでください。分からなくても大丈夫です。','请选择意思，不知道也没关系。')}</p>
            <progress class="study-progress" max="${test.items.length}" value="${answered}"></progress>
            <h2 class="study-quiz-word">${V.escape(word.word)}</h2>
            <div class="study-choices">${[...item.choices,4].map(answer=>`<button type="button" data-study="test-answer" data-answer="${answer}" aria-pressed="${answer===item.answer}">${V.escape(answer===4?t('分からない','不知道'):word.choices[run.profile.test_language][answer])}</button>`).join('')}</div>
            <p class="study-small">${t('選ぶと次へ進みます。正解は途中では表示しません。','选择后进入下一题，过程中不显示正误。')}</p>
            <div class="study-actions">${test.index?button('test-previous',t('前の問題へ','上一题'),true):''}${answered===test.items.length?button('test-submit',t('回答を確定して進む','确认回答并继续')):''}</div>`;
    }
    function rating(run) {
        const labels = [['fun',t('この方法で学ぶのは楽しかった。', '用这种方式学习很有趣。')],['clarity',t('使い方は分かりやすかった。', '操作方式容易理解。')],['again',t('またこの方法で日本語を学びたい。', '我还想用这种方式学习日语。')]];
        return `<h1>${methodName(S.condition(run))}${t('の感想', '体验评价')}</h1>
            <p class="study-small">${t('1 まったくそう思わない　2 あまりそう思わない　3 どちらともいえない　4 ややそう思う　5 とてもそう思う', '1 完全不同意　2 比较不同意　3 中立　4 比较同意　5 完全同意')}</p>
            <form id="study-rating">${labels.map(([id, text]) => `<fieldset><legend>${text}</legend><div class="study-rating">${[1,2,3,4,5].map(n => `<label><input type="radio" name="${id}" value="${n}" required>${n}</label>`).join('')}</div></fieldset>`).join('')}
            <div class="study-actions"><button class="study-primary" type="submit">${t('回答を保存して進む', '保存回答并继续')}</button></div></form>`;
    }
    function comparison(run) {
        return `<h1>${t('両方を体験して', '体验两种方式之后')}</h1><form id="study-comparison">
            <fieldset><legend>${t('どちらの方法で学びたいですか。', '你更想用哪种方式学习？')}</legend>
            ${[['cards',t('単語カード', '单词卡')],['game',t('ゲーム', '游戏')],['same',t('同じくらい', '差不多')]].map(([id,label]) => `<label><input type="radio" name="preference" value="${id}" required>${label}</label>`).join('')}</fieldset>
            <label>${t('その理由を教えてください。（任意）', '请说明原因。（选填）')}<textarea name="reason" maxlength="1000"></textarea></label>
            <label>${t('分かりにくいことや、大変なことはありましたか。（任意）', '有没有不容易理解或感到负担的地方？（选填）')}<textarea name="difficulty" maxlength="1000"></textarea></label>
            ${L.isLearning(run)?'':profileQuestions(run.profile)}
            <div class="study-actions"><button class="study-primary" type="submit">${t('回答を送信する', '提交回答')}</button></div></form>`;
    }
    function terminal(run) {
        return `<h1>${run.stage === 'done' ? t('ご協力ありがとうございました。', '感谢参与。') : t('体験を中止しました。', '已停止体验。')}</h1>
            <p>${t('参加者番号', '参加者编号')}　<strong>${V.escape(run.code)}</strong></p>
            <p>${run.stage === 'done' ? t('2つの体験と回答を、同じ番号で記録しました。', '两种体验及回答已经用同一个编号配对记录。') : t('ここまでの記録を保存しました。', '已保留此前的记录。')}</p>
            <div class="study-actions">${button('retry-sync', t('保存の状態を確認・再送信', '检查保存状态／重试'), true)}${button('new', t('次の参加者を始める', '开始下一位参加者'), true)}</div>
            <p class="study-small"><a href="./study-results.html${run.run_type==='pilot'?'?pilot=1':''}">${t('この端末の記録を見る', '查看本机记录')}</a></p>`;
    }
    function render(force = false) {
        const run = S.current();
        if (run) language = run.language;
        const test=run && L.isLearning(run) && ['pretest','posttest'].includes(run.stage) ? run.tests[S.quizKey(run)] : null;
        const stageKey = run ? run.id + ':' + run.stage + ':' + run.position + ':' + run.cards.index + ':' + run.cards.confirmed.length + ':' + (test?JSON.stringify([test.index,test.items.map(q=>q.answer)]):'') : 'setup:' + language;
        if (!force && stageKey === renderedStage) { syncStatus(); return; }
        renderedStage = stageKey;
        document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'ja';
        document.getElementById('study-code').textContent = run?.code || '';
        const languageButton = document.getElementById('study-language');
        languageButton.textContent = language === 'ja' ? '中文' : '日本語'; languageButton.hidden = !!run;
        if (!run) app.innerHTML = setup();
        else if (['ready','break'].includes(run.stage)) app.innerHTML = ready(run);
        else if (run.stage === 'registering') app.innerHTML = `<h1>${t('接続を確認しています', '正在确认连接')}</h1><p>${t('接続が戻ったら、同じ番号で再開できます。', '连接恢复后可用同一个编号继续。')}</p><div class="study-actions">${button('register',t('もう一度接続する', '重新连接'))}${button('stop',t('参加をやめる', '取消参与'),true)}</div>`;
        else if (run.stage === 'cards') app.innerHTML = cards(run);
        else if (['pretest','posttest'].includes(run.stage)) app.innerHTML = quiz(run);
        else if (run.stage === 'game') app.innerHTML = `<h1>${t('ゲームの続きへ', '继续游戏')}</h1><div class="study-actions">${button('game', t('ゲームをひらく', '打开游戏'))}</div>`;
        else if (run.stage === 'rating') app.innerHTML = rating(run);
        else if (run.stage === 'comparison') app.innerHTML = comparison(run);
        else app.innerHTML = terminal(run);
        if (run && !['done','withdrawn','registering'].includes(run.stage)) app.insertAdjacentHTML('beforeend', `<p><button class="study-link" type="button" data-study="stop">${t('実験を中止する', '停止实验')}</button></p>`);
        if (run?.stage === 'cards') app.querySelector('[data-study="previous"]').disabled = run.cards.index === 0;
        syncStatus();
    }
    async function safely(operation) {
        if (interacting) return;
        interacting = true;
        app.inert = true;
        const buttons = [...app.querySelectorAll('button:not(:disabled)')];
        buttons.forEach(button => { button.disabled = true; });
        try { await operation(); render(); }
        catch (error) { status.classList.add('study-warning'); status.textContent = error.message; }
        finally {
            interacting = false;
            app.inert = false;
            buttons.forEach(button => { if (button.isConnected) button.disabled = false; });
        }
    }
    function openGame() { location.assign('./?study=' + encodeURIComponent(S.current().id)); }
    app.addEventListener('submit', event => {
        event.preventDefault();
        if (!event.target.reportValidity()) return;
        const values = new FormData(event.target);
        const submit = event.target.querySelector('[type="submit"]'); submit.disabled = true;
        void safely(async () => {
            if (event.target.id === 'study-setup') {
                const planned = Number(values.get('planned_minutes'));
                if (!Number.isInteger(planned) || planned < 0 || planned > 60 || (values.get('run_type') === 'formal' && planned === 0)) throw new Error(t('正式調査の予定時間を入力してください。', '请填写正式实验的预计时长。'));
                const confirmed=values.get('protocol_confirmed')==='on';
                if (values.get('run_type')==='formal' && !confirmed) throw new Error(t('正式調査の教材と実施条件を確認してください。','请先确认正式实验的教材和实施条件。'));
                await S.start({jlpt:values.get('jlpt')||'',years:values.get('years')||'',games:values.get('games')||'',known:null,
                    level_self:'',test_language:values.get('test_language')},
                    {language,run_type:values.get('run_type'),planned_minutes:planned,protocol_confirmed:confirmed});
                void S.flush();
            } else if (event.target.id === 'study-rating') await S.saveRatings(Object.fromEntries(['fun','clarity','again'].map(id => [id, Number(values.get(id))])));
            else await S.finish({preference:values.get('preference'),reason:String(values.get('reason')).trim(),difficulty:String(values.get('difficulty')).trim()},
                L.isLearning(S.current())?undefined:{jlpt:values.get('jlpt'),years:values.get('years'),games:values.get('games')});
        }).finally(() => { if (submit.isConnected) submit.disabled = false; });
    });
    app.addEventListener('click', event => {
        const action = event.target.closest('[data-study]')?.dataset.study;
        if (!action) return;
        void safely(async () => {
            if (action === 'register') await S.register();
            if (action === 'begin') { await S.begin(); if (S.condition() === 'game') openGame(); }
            if (action === 'game') openGame();
            if (action === 'previous') await S.mutate(run => { if (run.stage === 'cards') run.cards.index = Math.max(0, run.cards.index - 1); });
            if (action === 'card-next') {
                const run = S.current();
                await S.confirmWords('cards', [V.wordsFor(run,'cards')[run.cards.index].id]);
                await S.mutate(record => { if (record.stage === 'cards') record.cards.index = Math.min(V.wordsFor(record,'cards').length-1, record.cards.index + 1); });
            }
            if (action==='test-answer') { await S.answerTest(Number(event.target.closest('[data-answer]').dataset.answer)); window.scrollTo(0,0); }
            if (action==='test-previous') await S.mutate(record=>{if(['pretest','posttest'].includes(record.stage)) record.tests[S.quizKey(record)].index=Math.max(0,record.tests[S.quizKey(record)].index-1);});
            if (action==='test-submit') await S.submitTest();
            if (action === 'finish-cards') { await S.finishCondition(); void S.flush(); }
            if (action === 'retry-sync') await S.flush();
            if (action === 'new') { await S.flush(); await S.nextParticipant(); }
            if (action === 'stop' && confirm(t('体験を中止しますか。ここまでの記録を保存します。', '确定停止体验吗？将保留此前记录。'))) await S.withdraw();
        });
    });
    app.addEventListener('change',event=>{
        if (event.target.name==='jlpt') {
            const label=app.querySelector('[data-level-self]');
            if(label){label.hidden=event.target.value!=='none';label.querySelector('select').required=!label.hidden;}
        }
    });
    document.getElementById('study-language').addEventListener('click', () => { language = language === 'ja' ? 'zh' : 'ja'; render(true); });
    window.addEventListener('studychange', () => { try { render(); } catch (error) { status.textContent = error.message; } });
    window.addEventListener('studysync', syncStatus);
    window.addEventListener('pageshow', () => void S.flush().then(syncStatus));
    try { render(); void S.flush(); } catch (error) { app.textContent = error.message; }
})();
