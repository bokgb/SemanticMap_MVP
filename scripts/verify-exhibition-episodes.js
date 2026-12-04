import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium,webkit} from '@playwright/test';
import {SAVE_KEY,SAMPLES,freshState,applyJudgment,fallbackJudgment,takeStoryChoice,enterStage,restoreState,validateJudgment} from '../exhibition-core.js';
import {episodeFacts,allowedWorldChanges,episodeResult} from '../exhibition-episodes.js';
import {storyFacts,storyOptions,storyScene} from '../exhibition-story.js';
import {SCENES} from '../exhibition-core.js';
const live=process.argv.includes('--live'),base=process.env.TEST_ORIGIN||`http://127.0.0.1:${live?8001:8000}`,output='work/exhibition-episodes';
await fs.mkdir(output,{recursive:true});
const report={live,checks:[],responses:[],errors:[]};
const setup=(indices=[0,5,2])=>({...freshState(),phase:'prep',prepared:3,shots:0,bag:indices.map(i=>({...SAMPLES[i],id:'item-'+i,sample:true}))});
const play=()=>{const s=setup();enterStage(s);return s;};
const use=(s,target,verb,id)=>{const action={target,verb,itemId:id};assert.ok(applyJudgment(s,action,fallbackJudgment(s,action),'fallback'));return s.log.at(-1);};
{
    const s=play();use(s,'vines','切る','item-0');assert.ok(episodeFacts(s).gateReady);assert.equal(s.cleared[0],false);
    use(s,'vines','切る','item-0');assert.equal(s.log.at(-1).worldChange,'none');assert.equal(s.cleared[0],false,'Repeating a step never adds up to a clear');
    assert.equal(storyOptions(s).length,2);takeStoryChoice(s,'turn-handle');assert.ok(s.cleared[0]);enterStage(s);
    use(s,'glow','包む','item-5');assert.ok(episodeFacts(s).sheltered);assert.equal(s.cleared[1],false);assert.ok(!s.bag.some(i=>i.id==='item-5'));
    takeStoryChoice(s,'ask-guardian');enterStage(s);assert.ok(storyFacts(s).rescued);
    use(s,'altar','照らす','item-2');assert.ok(episodeFacts(s).markFound);assert.equal(s.cleared[2],false);takeStoryChoice(s,'align-exit');assert.ok(s.cleared[2]);
    assert.ok(restoreState(JSON.stringify(s)));enterStage(s);assert.equal(s.phase,'journal');
    const loud=play();use(loud,'vines','切る','item-0');takeStoryChoice(loud,'force-gate');enterStage(loud);
    assert.ok(episodeFacts(loud).force);assert.ok(!allowedWorldChanges(loud,{target:'glow',verb:'包む'}).includes('lantern-sheltered'));
    use(loud,'glow','包む','item-5');assert.ok(episodeFacts(loud).calm);assert.equal(episodeFacts(loud).sheltered,false);assert.ok(loud.bag.some(i=>i.id==='item-5'),'A blocked placement does not consume the cloth');
    use(loud,'glow','包む','item-5');assert.ok(episodeFacts(loud).sheltered);assert.ok(takeStoryChoice(loud,'leave-with-directions'));enterStage(loud);assert.equal(storyFacts(loud).rescued,false);assert.equal(storyFacts(loud).friend,false);
    const alone=play();use(alone,'vines','切る','item-0');takeStoryChoice(alone,'turn-handle');enterStage(alone);use(alone,'darkness','照らす','item-2');assert.equal(alone.cleared[1],false);takeStoryChoice(alone,'take-sidepath');enterStage(alone);assert.equal(storyFacts(alone).friend,false);assert.equal(storyFacts(alone).rescued,false);
    const rune=play();rune.bag.push({...SAMPLES[3],id:'pen'});use(rune,'tablet','なぞる','pen');takeStoryChoice(rune,'ruin-mechanism');enterStage(rune);use(rune,'glow','包む','item-5');takeStoryChoice(rune,'ask-guardian');enterStage(rune);
    assert.ok(takeStoryChoice(rune,'remembered-rune'));assert.equal(rune.cleared[2],false);assert.ok(episodeFacts(rune).windBlocked);takeStoryChoice(rune,'shared-light');assert.ok(rune.cleared[2]);
    const fake={outcome:'success',toolUse:'きみはハサミでつるを切った。',narrative:'出口が現れた。',itemEffect:'keep',newName:'',worldChange:'exit-aligned',nextHook:''};
    assert.throws(()=>validateJudgment(fake,{worldChanges:['none','gate-ready'],word:'ハサミ',target:'つる',actor:'player'}));
    const untouched=play(),before=JSON.stringify(untouched);assert.equal(applyJudgment(untouched,{target:'vines',verb:'切る',itemId:'item-0'},fake,'ai'),false);assert.equal(JSON.stringify(untouched),before);
    const redirected={...play(),stage:2};assert.match(episodeResult(redirected,{target:'altar',verb:'照らす'},{outcome:'success',worldChange:'exit-mark-found',narrative:'印が見えた。',nextHook:'印は見えたけれど、風よけが壊れたままだ。どうしよう？'}).nextHook,/輪を合わせ/);
    assert.throws(()=>validateJudgment({outcome:'success',toolUse:'きみはハサミの持ち手でつるを押した。',narrative:'取っ手が見えた。',itemEffect:'keep',newName:''},{word:'ハサミ',target:'つる',actor:'player',verb:'切る'}));
    const old=play();old.log=[{stage:0,word:'ペン',target:'石碑',verb:'調べる',sentence:'きみは石碑を調べた。',toolUse:'きみはペンで石碑を調べた。',narrative:'取っ手を左へ。',source:'ai',effect:'keep',outcome:'partial',storyTags:['rune']}];old.progress[0]=1;assert.ok(restoreState(JSON.stringify(old)));assert.ok(storyOptions(old).some(c=>c.id==='ruin-mechanism'));
    report.checks.push('concrete milestones; repeated/unrelated actions cannot clear; quiet/force; guarded cloth; escorted/alone routes; rune + rescued-light payoff; invalid AI state rejected; old saves');
}
for(const name of live?['chromium']:['chromium','webkit']){
    const browser=await (name==='webkit'?webkit:chromium).launch(name==='webkit'&&process.env.TEST_WEBKIT_EXECUTABLE?{executablePath:process.env.TEST_WEBKIT_EXECUTABLE}:{});
    let page;
    try{
        page=await browser.newPage({viewport:{width:name==='webkit'?320:402,height:name==='webkit'?568:700},deviceScaleFactor:3,hasTouch:true,locale:'ja-JP',reducedMotion:'reduce'});
        page.on('pageerror',e=>report.errors.push(e.message));let judgments=0;
        const response=json=>({status:200,contentType:'application/json',body:JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify(json)}]}}]})});
        await page.route('**/api/gemini',async route=>{
            const body=route.request().postDataJSON(),prompt=body.contents[0].parts[0].text,kind=prompt.match(/^Task: ([^.]+)\./)?.[1];
            if(kind==='prepareActions')return route.fulfill({status:503,body:'local cached actions for deterministic flow'});
            if(kind==='judge')judgments++;
            if(live){const res=await route.fetch({timeout:30000}),data=await res.json(),text=data.candidates?.[0]?.content?.parts?.filter(p=>p.text).map(p=>p.text).join('');let result;try{result=JSON.parse(text);}catch{}report.responses.push({kind,status:res.status(),model:data.modelVersion,result,usage:data.usageMetadata});return route.fulfill({response:res});}
            if(kind==='reply')return route.fulfill(response({reply:'冒険者のきみへ\nハサミでつるを切り、ハンカチで灯を守ったこと、手紙から伝わってきました。最後には光で出口の印を見つけ、自分で輪を合わせたのですね。小さな精霊も、その道を覚えています。\n森の精霊より'}));
            assert.match(prompt,/never.*adding up partial results/i);assert.match(prompt,/World data:/);
            const player=JSON.parse(prompt.match(/Player data: (.*)\. Outcome success/s)[1]),allowed=body.generationConfig.response_schema.properties.worldChange.enum;
            const worldChange=allowed.includes('lantern-sheltered')?'lantern-sheltered':allowed.find(c=>c!=='none')||'none';
            const narratives={'gate-ready':'つるが落ち、取っ手が現れた。門のすき間で、スライムが揺れる灯を守っている。','lantern-sheltered':'布が割れ目をふさぎ、灯が落ち着いた。スライムがこちらを見上げる。','exit-mark-found':'光が輪の内側を照らし、出口の印が浮かび上がった。'};
            const hooks={'gate-ready':'そっと開ける？ 一気に押す？','lantern-sheltered':'この灯を、どうやって先へ運ぼう？','exit-mark-found':'見つけた形に、祭壇の輪を合わせよう。'};
            return route.fulfill(response({outcome:'success',toolUse:`きみは${player.item.word}で${player.target}に「${player.verb}」を試した。`,narrative:narratives[worldChange],worldChange,nextHook:hooks[worldChange],itemEffect:worldChange==='lantern-sheltered'?'consume':'keep',newName:''}));
        });
        const save=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE_KEY);
        const close=()=>page.locator('#overlay header [data-action="close"]').click();
        const localChoice=async id=>{const count=judgments;await page.locator(`#overlay-footer [data-action="story-choice"][data-id="${id}"]`).click();assert.equal(judgments,count,'Choosing an earned continuation makes no additional judge request');};
        const useTool=async(target,id,verb)=>{await page.locator(`[data-action="target"][data-id="${target}"]`).click();await page.locator(`[data-action="item"][data-id="${id}"]`).click();await page.locator(`[data-verb="${verb}"]`).click();await page.locator('[data-action="judge"]').click();await page.locator('#overlay[data-kind="result"]').waitFor({timeout:25000});assert.ok(await page.locator('#overlay-footer').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight));assert.ok(await page.locator('#overlay header').evaluate(e=>e.getBoundingClientRect().top>=0));assert.ok(await page.locator('#overlay-body').evaluate(e=>e.clientHeight>=50),'Story body remains readable above fixed choices');};
        const advance=async()=>{await close();await page.locator('[data-action="next"]').click();await page.locator('[data-action="journey-continue"]').click();};
        await page.goto(base+'/exhibition.html');await page.evaluate(({key,state})=>{localStorage.setItem(key,JSON.stringify(state));localStorage.setItem('research-sentinel','keep');},{key:SAVE_KEY,state:setup()});await page.reload();await page.locator('[data-action="depart"]').click();assert.equal(await page.locator('.gate-glimpse').count(),0,'The view is discovered after the first milestone');
        await useTool('vines','item-0','切る');assert.equal((await save()).cleared[0],false);assert.ok(await page.locator('.gate-glimpse').isVisible());assert.ok(await page.locator('.gate-glimpse .cave-monster').count());assert.ok(await page.locator('.gate-glimpse .lost-lantern').count());assert.ok(await page.locator('.gate-glimpse').evaluate(e=>e.getBoundingClientRect().bottom<=document.querySelector('#overlay').getBoundingClientRect().top),'The door view stays above the story box');assert.equal(await page.locator('#overlay-footer [data-action="story-choice"]').count(),2);assert.ok((await save()).log.at(-1).nextHook);await page.screenshot({path:`${output}/${name}${live?'-live':''}-gate-choice.png`});
        await page.evaluate(()=>document.querySelector('#overlay-body').scrollTop=9999);assert.ok(await page.locator('#overlay-footer').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight));await localChoice('turn-handle');assert.ok((await save()).cleared[0]);await advance();
        await useTool('glow','item-5','包む');assert.equal(await page.locator('#overlay-footer [data-action="story-choice"]').count(),2);assert.equal((await save()).cleared[1],false);assert.equal((await save()).bag.some(i=>i.id==='item-5'),false);await localChoice('ask-guardian');assert.ok((await save()).cleared[1]);await advance();assert.ok((await save()).log.some(l=>l.worldChange==='escort-light'));assert.ok((await page.locator('.journey-story').count())===0);
        await useTool('altar','item-2','照らす');assert.equal((await save()).cleared[2],false);assert.equal((await save()).log.at(-1).worldChange,'exit-mark-found');await page.screenshot({path:`${output}/${name}${live?'-live':''}-altar-choice.png`});
        await close();await page.reload();assert.ok((await save()).log.at(-1).worldChange==='exit-mark-found');assert.ok((await page.locator('.scene-art').getAttribute('class')).includes('changed'));await page.locator('[data-action="story-choice"][data-id="align-exit"]').click();assert.ok((await save()).cleared[2]);await close();await page.locator('[data-action="next"]').click();await page.locator('[data-action="write"]').click();await page.locator('#letter-message').fill('灯を守って、みんなと帰れてよかった。');await page.locator('[data-action="send"]').click();await page.locator('[data-action="receive"]').click();await page.locator('.received').waitFor({timeout:25000});assert.equal((await save()).phase,'reply');assert.equal(judgments,3,'Three AI action requests, plus local decisions, complete this route');
        assert.equal(await page.evaluate(()=>localStorage.getItem('research-sentinel')),'keep');await page.locator('[data-action="records"]').click();assert.match(await page.locator('#overlay-body').innerText(),/ハサミ/);await close();await page.locator('.topbar [data-action="reset"]').click();await page.locator('[data-action="confirm-reset"]').click();assert.equal(await save(),null);assert.equal(await page.evaluate(()=>localStorage.getItem('research-sentinel')),'keep');
        if(live)assert.ok(report.responses.length===4&&report.responses.every(r=>r.status===200&&r.model===(process.env.EXPECTED_MODEL||'gemini-4-hydrogen')));
        report.checks.push(`${name}: complete six-decision adventure; no extra requests for earned choices; current-step result; mobile scroll + buttons; reload; letter; isolated reset`);
    }catch(error){report.failure=String(error);if(page)await page.screenshot({path:`${output}/${name}-failure.png`}).catch(()=>{});throw error;}
    finally{await fs.writeFile(`${output}/${live?'live-':'mock-'}report.json`,JSON.stringify(report,null,2));await browser.close();}
}
assert.deepEqual(report.errors,[]);report.passed=true;await fs.writeFile(`${output}/${live?'live-':'mock-'}report.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report));
