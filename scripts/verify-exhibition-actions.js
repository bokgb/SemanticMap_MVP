import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from '@playwright/test';
import {SAVE_KEY,SCENES,SAMPLES,freshState,applyJudgment,assist} from '../exhibition-core.js';
import {candidateVerbs,validateActions,fallbackActions} from '../exhibition-actions.js';

const live=process.argv.includes('--live'),base=process.env.TEST_ORIGIN||'http://127.0.0.1:8000';
const output='work/exhibition-actions';await fs.mkdir(output,{recursive:true});
const cases=[
    {id:'scissors-vines',word:'ハサミ',traits:['刃がある','金属','切れる'],target:'vines',verbs:['切る','動かす'],required:['切る']},
    {id:'scissors-tablet',word:'ハサミ',traits:['刃がある','金属','光を反射する'],target:'tablet',verbs:['なぞる','こする'],forbidden:['切る','照らす']},
    {id:'weight-vines',word:'ダンベル',traits:['重い','硬い','握れる'],target:'vines',verbs:['重りにする','動かす','押す'],required:['重りにする','動かす'],forbidden:['照らす','切る']},
    {id:'bread-vines',word:'パン',traits:['食べられる','やわらかい'],target:'vines',verbs:[],forbidden:['切る','照らす','書く'],empty:true},
    {id:'pen-tablet',word:'ペン',traits:['書ける','細い','硬い'],target:'tablet',verbs:['なぞる','調べる'],required:['なぞる','調べる','書く']},
    {id:'light-tablet',word:'懐中電灯',traits:['光を出す','硬い'],target:'tablet',verbs:['照らす','調べる'],required:['照らす']},
    {id:'bread-monster',word:'パン',traits:['食べられる','やわらかい'],stage:1,target:'monster',verbs:['渡す','見せる'],required:['渡す']}
];
const targetFor=test=>SCENES[test.stage||0].targets.find(t=>t.id===test.target);
for(const test of cases){
    const allowed=candidateVerbs(test,targetFor(test));
    for(const verb of test.forbidden||[])assert.ok(!allowed.includes(verb),test.id+' must exclude '+verb);
    validateActions({verbs:test.verbs},test,targetFor(test));
    validateActions({verbs:fallbackActions(test,targetFor(test))},test,targetFor(test));
}
const scissors=cases[1];
for(const verbs of ['切る',['照らす'],['切る'],['調べる','調べる'],['調べる','こする','なぞる','押す'],['魔法をかける']])assert.throws(()=>validateActions({verbs},scissors,targetFor(scissors)));
const state={...freshState(),phase:'play',stage:0,prepared:3,bag:[{...cases[2],id:'weight',photo:SAMPLES[0].photo,kana:''}]};
const verdict={outcome:'partial',itemEffect:'keep',newName:'',toolUse:'ダンベルを重りにしてつるをずらした。',narrative:'石碑が見えた。',poco:'重さが役立ったね。'};
assert.ok(applyJudgment(state,{target:'vines',itemId:'weight',verb:'重りにする'},verdict,'ai'),'A generated action outside the former target list must work');
assert.equal(applyJudgment(state,{target:'vines',itemId:'weight',verb:'照らす'},verdict,'ai'),false);
assert.equal(state.progress[0],1);
const stuck={...freshState(),phase:'play',stage:0,prepared:3,shots:1};
assert.equal(assist(stuck,true),false);stuck.shots=0;assert.ok(assist(stuck,true));assert.equal(stuck.attempts[0],0);assert.equal(stuck.log.at(-1).outcome,'assist');

const report={mode:live?'real Hydrogen action generation from recognized item metadata; not raw photo recognition':'mocked actions, rules and asynchronous browser behavior',cases:[],responses:[],errors:[]},reads=[];
const browser=await chromium.launch();
try{
    const page=await browser.newPage({viewport:{width:390,height:844},locale:'ja-JP',reducedMotion:'reduce'});
    page.on('pageerror',e=>report.errors.push(e.message));
    page.on('response',r=>{if(live&&r.url().endsWith('/api/gemini'))reads.push((async()=>{const body=await r.json().catch(()=>({}));report.responses.push({status:r.status(),model:body.modelVersion,finish:body.candidates?.[0]?.finishReason});})());});
    let mode='normal',requests=0,held=[];
    const response=verbs=>({status:200,contentType:'application/json',body:JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({verbs})}]}}]})});
    if(!live)await page.route('**/api/gemini',async route=>{
        requests++;const prompt=route.request().postDataJSON().contents[0].parts[0].text;
        assert.ok(prompt.startsWith('Task: actions.'));
        if(mode==='pending'){held.push(route);return;}
        if(mode==='invalid')return route.fulfill(response(['照らす']));
        const data=JSON.parse(prompt.match(/Data: (.*)$/s)[1]),test=cases.find(c=>c.word===data.item.word&&c.target===data.target.id);
        return route.fulfill(response(test?.verbs||fallbackActions(data.item,data.target)));
    });
    await page.goto(base+'/exhibition.html');
    const seed=async test=>{
        // Neutral, clearly labelled fixture. This image is never sent for recognition.
        const photo=await page.evaluate(word=>{const c=document.createElement('canvas');c.width=240;c.height=180;const ctx=c.getContext('2d');ctx.fillStyle='#eee5c9';ctx.fillRect(0,0,240,180);ctx.fillStyle='#293f36';ctx.font='bold 24px sans-serif';ctx.textAlign='center';ctx.fillText(word,120,92);ctx.font='12px sans-serif';ctx.fillText('TEST FIXTURE',120,125);return c.toDataURL('image/jpeg');},test.word);
        const saved={...freshState(),phase:'play',stage:test.stage||0,prepared:3,shots:1,bag:[{id:'tool',word:test.word,kana:'',traits:test.traits,photo}]};
        await page.evaluate(({key,saved})=>localStorage.setItem(key,JSON.stringify(saved)),{key:SAVE_KEY,saved});await page.reload();await page.locator('.scene-art').waitFor();
    };
    const select=async test=>{await page.locator(`[data-action="target"][data-id="${test.target}"]`).click();await page.locator('[data-action="item"]').click();};
    const ready=()=>page.locator('[data-action-source="ai"], [data-action-source="fallback"]').waitFor({timeout:15000});
    for(const test of cases){
        await page.setViewportSize(test.id==='weight-vines'?{width:320,height:568}:{width:390,height:844});
        await seed(test);const before=await page.evaluate(key=>localStorage.getItem(key),SAVE_KEY),began=Date.now();await select(test);await ready();
        const verbs=await page.locator('[data-action="verb"]').allTextContents(),source=await page.locator('[data-action-source]').getAttribute('data-action-source');
        validateActions({verbs},test,targetFor(test));
        for(const verb of test.forbidden||[])assert.ok(!verbs.includes(verb));
        if(test.required)assert.ok(test.required.some(v=>verbs.includes(v)),test.id+' must offer a suitable primary action');
        assert.equal(source,'ai',test.id+' must use generated actions');assert.equal(await page.evaluate(key=>localStorage.getItem(key),SAVE_KEY),before,'Suggestions must not change photos, credits or progress');
        if(test.empty)assert.deepEqual(verbs,[],'Do not fill an unsuitable pair with invented actions');
        if(verbs.length){await page.locator('[data-action="verb"]').first().click();assert.ok(await page.locator('[data-action="judge"]').isEnabled());}
        else{assert.equal(await page.locator('[data-action="judge"]').count(),0);assert.ok(await page.getByRole('button',{name:'別の道具を選ぶ'}).isVisible());}
        assert.ok(await page.locator('.control-dock button').evaluateAll(buttons=>buttons.every(button=>{const r=button.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth;})),'Generated action controls fit the screen');
        if(['scissors-tablet','weight-vines'].includes(test.id))await page.screenshot({path:`${output}/${live?'live':'mock'}-${test.id}.png`});
        report.cases.push({id:test.id,verbs,source,elapsedMs:Date.now()-began});
    }
    if(!live){
        // Reuse the same pair without another AI request.
        const count=requests;await page.locator('[data-action="rechoose"]').click();await page.locator('[data-action="item"]').click();await ready();assert.equal(requests,count);
        // An empty list cannot trap a player who has no photo credits or recorded attempts.
        await page.setViewportSize({width:320,height:568});await seed(cases[3]);await page.evaluate(key=>{const s=JSON.parse(localStorage.getItem(key));s.shots=0;localStorage.setItem(key,JSON.stringify(s));},SAVE_KEY);await page.reload();await select(cases[3]);await ready();
        assert.ok(await page.locator('.control-dock button').evaluateAll(buttons=>buttons.every(button=>{const r=button.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;})));await page.screenshot({path:`${output}/mock-unmatched-help.png`});
        await page.locator('[data-action="assist"]').click();
        const helped=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE_KEY);assert.ok(helped.cleared[0]);assert.equal(helped.shots,0);assert.equal(helped.attempts[0],0);assert.equal(helped.log.at(-1).outcome,'assist');
        // Reject an impossible provider response and offer a labelled physical fallback.
        mode='invalid';await seed(cases[0]);await select(cases[0]);await ready();assert.equal(await page.locator('[data-action-source]').getAttribute('data-action-source'),'fallback');assert.deepEqual(await page.locator('[data-action="verb"]').allTextContents(),['切る']);
        // Returning/changing targets cancels the old request; a late result cannot replace the new pair.
        mode='pending';await seed(cases[0]);await select(cases[0]);await page.locator('.action-thinking').waitFor();await page.waitForFunction(()=>document.querySelector('[data-action-source]')?.getAttribute('data-action-source')==='');
        await page.locator('[data-action="target"][data-id="tablet"]').click();mode='normal';await page.locator('[data-action="item"]').click();await ready();
        for(const route of held.splice(0))await route.fulfill(response(['切る'])).catch(()=>{});
        assert.ok(!(await page.locator('[data-action="verb"]').allTextContents()).includes('切る'));
        // Timeout offers fallback without spending a photo; reset discards pending results.
        mode='pending';await seed(cases[0]);await page.clock.install();await select(cases[0]);await page.locator('.action-thinking').waitFor();await page.clock.fastForward(12500);await ready();assert.equal(await page.locator('[data-action-source]').getAttribute('data-action-source'),'fallback');assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).shots,SAVE_KEY),1);await page.clock.resume();
        await seed(cases[0]);await select(cases[0]);await page.locator('.action-thinking').waitFor();await page.locator('[data-action="reset"]').first().click();await page.locator('[data-action="confirm-reset"]').click();
        for(const route of held.splice(0))await route.fulfill(response(['切る'])).catch(()=>{});
        await page.locator('[data-action="start"]').waitFor();assert.equal(await page.locator('[data-action="verb"]').count(),0);assert.equal(await page.evaluate(key=>localStorage.getItem(key),SAVE_KEY),null);
        report.asyncChecks='cache, empty actions with no credits can ask Poco, invalid capability rejection, stale target cancellation, 12s timeout, credit preservation and reset passed';
    }
    await Promise.all(reads);assert.deepEqual(report.errors,[]);
    if(live){assert.equal(report.responses.length,cases.length);assert.ok(report.responses.every(r=>r.status===200&&r.model==='gemini-4-hydrogen'&&r.finish==='STOP'));}
    report.passed=true;
}catch(error){report.passed=false;report.failure=error.message;process.exitCode=1;}
finally{await Promise.all(reads);await browser.close();await fs.writeFile(`${output}/${live?'live':'mock'}-report.json`,JSON.stringify(report,null,2));}
console.log(JSON.stringify(report,null,2));
