import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium,webkit} from '@playwright/test';
import {SAVE_KEY,SCENES,SAMPLES,freshState,enterStage,applyJudgment,fallbackJudgment,restoreState,takeStoryChoice} from '../exhibition-core.js';
import {storyFacts,storyOptions,storyEnding,storyScene} from '../exhibition-story.js';
const base=process.env.TEST_ORIGIN||'http://127.0.0.1:8000',output='work/exhibition-quest';await fs.mkdir(output,{recursive:true});
const report={checks:[],errors:[],realAI:false};
const seedState=indices=>({...freshState(),phase:'prep',prepared:3,shots:0,bag:indices.map((index,i)=>({...SAMPLES[index],id:'quest-'+i,sample:true}))});
{
    const s=seedState([0,2,5]);enterStage(s);
    const act=(target,verb,index)=>{const action={target,verb,itemId:s.bag[index].id};assert.ok(applyJudgment(s,action,fallbackJudgment(s,action),'fallback'));};
    act('vines','切る',0);assert.ok(storyFacts(s).cut);assert.equal(storyFacts(s).noisy,false);enterStage(s);
    const observation={target:'glow',verb:'照らす',itemId:s.bag[1].id};assert.ok(applyJudgment(s,observation,{...fallbackJudgment(s,observation),outcome:'success',itemEffect:'consume'},'ai'));assert.equal(s.log.at(-1).outcome,'partial');assert.equal(s.bag.length,3);
    act('glow','照らす',1);act('glow','照らす',1);assert.equal(s.progress[1],1);assert.equal(s.cleared[1],false);assert.ok(!s.log.at(-1).narrative.includes('道筋が見えた'));
    act('glow','包む',2);assert.equal(s.bag.length,2);assert.ok(storyFacts(s).rescued);enterStage(s);assert.equal(storyOptions(s)[0].id,'shared-light');
    assert.ok(takeStoryChoice(s,'shared-light'));assert.equal(takeStoryChoice(s,'shared-light'),null);assert.ok(restoreState(JSON.stringify(s)));assert.match(storyEnding(s),/助けた灯/);
    const old=seedState([0,2,5]);delete old.discoveries;assert.ok(restoreState(JSON.stringify(old)));assert.equal(restoreState(JSON.stringify({...old,discoveries:['invented']})),null);assert.equal(restoreState(JSON.stringify({...s,log:s.log.map(l=>({...l,storyTags:['invented']}))})),null);
    report.rules='observation cannot rescue; shelter costs cloth; choices earned once; old saves valid; invalid story data rejected';
}
{
    const s=seedState([3,2,5]);enterStage(s);const base=SCENES[0];
    const initial=storyScene(s,base).targets.find(t=>t.id==='tablet').detail;assert.match(initial,/大きな音に注意/);assert.match(initial,/下.*読めない/);assert.equal(storyOptions(s).length,0);
    const result={outcome:'partial',itemEffect:'keep',newName:'',toolUse:'きみはペンで石碑の下の印をなぞった。',narrative:'ほこりで字が読めない。'};
    applyJudgment(s,{target:'tablet',verb:'なぞる',itemId:'quest-0'},result,'ai');assert.match(s.log.at(-1).narrative,/取っ手を左へ/);assert.equal(storyOptions(s)[0].id,'ruin-mechanism');
    applyJudgment(s,{target:'gate',verb:'押す',itemId:'quest-0'},{...result,outcome:'failure',toolUse:'きみはペンで石の門を押した。',narrative:'門は動かない。'},'ai');const restored=restoreState(JSON.stringify(s));assert.match(storyScene(restored,base).targets.find(t=>t.id==='tablet').detail,/もう読めた/);assert.ok(takeStoryChoice(restored,'ruin-mechanism'));assert.equal(restored.cleared[0],true);assert.equal(storyFacts(restored).noisy,false);assert.equal(restored.shots,s.shots);
    report.tablet='visible warning distinguished from hidden mechanism; learned instruction survives another action and reload; quiet gate route earned';
}
for(const name of ['chromium','webkit']){
    const engine=name==='webkit'?webkit:chromium,options=name==='webkit'&&process.env.TEST_WEBKIT_EXECUTABLE?{executablePath:process.env.TEST_WEBKIT_EXECUTABLE}:{};
    const browser=await engine.launch(options);
    try{for(const width of [402,320]){
        const height=width===402?700:568,reduce=width===320;
        const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:3,hasTouch:true,locale:'ja-JP',reducedMotion:reduce?'reduce':'no-preference'});
        page.on('pageerror',e=>report.errors.push(e.message));await page.route('**/api/gemini',r=>r.fulfill({status:503,body:'offline for deterministic story test'}));await page.goto(base+'/exhibition.html');
        const saved=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE_KEY);
        const idle=()=>page.waitForFunction(()=>!document.querySelector('#adventure').dataset.camera&&!document.querySelector('#adventure').inert);
        const click=action=>page.locator('[data-action="'+action+'"]').first().click();
        const seed=async state=>{await page.evaluate(({key,state})=>localStorage.setItem(key,JSON.stringify(state)),{key:SAVE_KEY,state});await page.reload();await page.locator('[data-action="depart"]').waitFor();await page.waitForTimeout(200);await click('depart');await idle();};
        const close=async()=>{const footer=page.locator('#overlay-footer [data-action="close"]');await (await footer.count()?footer:page.locator('#overlay header [data-action="close"]')).click();};
        const move=async()=>{await click('next');await idle();if(await page.locator('[data-action="journey-continue"]').count()){await click('journey-continue');await idle();}};
        const act=async(target,verb,itemId)=>{await page.locator('[data-action="target"][data-id="'+target+'"]').click();await page.locator('[data-action="item"][data-id="'+itemId+'"]').click();await page.locator('[data-action="verb"][data-verb="'+verb+'"]').click();await click('judge');await page.locator('#overlay[data-outcome]').waitFor();assert.ok(await page.locator('#overlay-footer').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight));};
        await seed(seedState([0,2,5]));await act('vines','切る','quest-0');assert.equal((await saved()).log.at(-1).visual,'cut');
        if(!reduce){assert.equal(await page.locator('.scene-feedback .feedback-photo img').getAttribute('src'),SAMPLES[0].photo);assert.ok(await page.locator('.vine-tail').evaluate(e=>e.getAnimations().length>0));await page.waitForTimeout(180);await page.screenshot({path:output+'/'+name+'-cut.png'});}
        await close();await page.waitForTimeout(reduce?700:1300);await page.reload();assert.equal(await page.locator('.scene-feedback').count(),0);assert.ok(await page.locator('.vine-tail').evaluate(e=>getComputedStyle(e).opacity==='0.12'));
        await move();assert.equal(storyFacts(await saved()).noisy,false);await act('glow','照らす','quest-1');assert.equal((await saved()).progress[1],1);assert.ok((await saved()).discoveries.includes('lantern'));await close();await act('glow','包む','quest-2');const rescued=await saved();assert.ok(storyFacts(rescued).rescued);assert.equal(rescued.bag.length,2);assert.equal(rescued.shots,2);await close();await move();
        assert.ok(await page.locator('.returning-friend').evaluate(e=>getComputedStyle(e).display!=='none'));assert.ok(await page.locator('.rescued-spark').evaluate(e=>getComputedStyle(e).display!=='none'));assert.equal(await page.locator('[data-action="story-choice"]').count(),1);
        assert.ok(await page.locator('[data-action="story-choice"]').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight));assert.ok(await page.locator('.scene-art').evaluate(e=>e.getBoundingClientRect().height>=200));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:output+'/'+name+'-'+width+'-earned.png'});
        await click('story-choice');await close();assert.equal((await saved()).log.at(-1).source,'story');assert.equal((await saved()).shots,3);await move();assert.equal((await saved()).phase,'journal');assert.match(await page.locator('.journey-finale').innerText(),/助けた灯/);
        report.checks.push({name,width,route:'quiet-rescue-friend',cutAnimation:!reduce,clothConsumed:true,earnedChoice:true,persistent:true});
        await seed(seedState([3,2,5]));await act('tablet','なぞる','quest-0');await close();await act('gate','たたく','quest-0');await page.locator('#overlay-footer [data-action="story-choice"][data-id="ruin-mechanism"]').click();await close();assert.ok(storyFacts(await saved()).rune);assert.ok(storyFacts(await saved()).noisy);await move();assert.ok(await page.locator('.scene-art').evaluate(e=>e.classList.contains('guardian-alert')));
        await act('darkness','照らす','quest-1');await close();await move();assert.equal(await page.locator('[data-action="story-choice"]').count(),1);assert.equal(await page.locator('[data-action="story-choice"]').getAttribute('data-id'),'remembered-rune');assert.ok(await page.locator('.returning-friend').evaluate(e=>getComputedStyle(e).display==='none'));await click('story-choice');await close();await move();assert.match(await page.locator('.journey-finale').innerText(),/森の秘密/);
        const final=await saved();assert.equal(final.shots,3);assert.ok(restoreState(JSON.stringify(final)));assert.equal(storyOptions(final).length,0);report.checks.push({name,width,route:'noisy-rune-bypass',earnedRuneOnly:true,endingDiffers:true,quotaUnchanged:true});
        if(width===402){let requests=0;await page.route('**/api/gemini',route=>{const prompt=route.request().postDataJSON().contents[0].parts[0].text;if(!prompt.startsWith('Task: judge.'))return route.fulfill({status:503,body:'offline'});requests++;return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({outcome:'partial',itemEffect:'keep',newName:'',toolUse:'きみはハサミの刃でつるを切った。',narrative:'つるが落ち、門の取っ手が現れた。'})}]}}]})});});await seed(seedState([0,2,5]));await act('vines','切る','quest-0');const next=page.locator('#overlay-footer [data-action="story-choice"][data-id="turn-handle"]');assert.ok(await next.isVisible());await next.click();const opened=await saved();assert.equal(opened.cleared[0],true);assert.equal(opened.shots,1);assert.equal(opened.log.at(-1).source,'story');assert.equal(requests,1,'Following an earned physical opening does not call AI again');await close();await page.reload();assert.ok((await saved()).cleared[0]);assert.equal(await page.locator('.scene-feedback').count(),0);report.checks.push({name,width,route:'cut-partial-turn-handle',noExtraAI:true,persistent:true});}
        await page.close();
    }}finally{await browser.close();}
}
assert.deepEqual(report.errors,[]);report.passed=true;await fs.writeFile(output+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
