import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from '@playwright/test';
import {SAVE_KEY,SCENES,SAMPLES,freshState} from '../exhibition-core.js';
import {ACTION_CACHE_KEY,actionCacheKey,validateActions,fallbackActions} from '../exhibition-actions.js';

const live=process.argv.includes('--live'),base=process.env.TEST_ORIGIN||'http://127.0.0.1:8000',output='work/exhibition-preload';
await fs.mkdir(output,{recursive:true});
const cases=[
    {id:'scissors-vines',word:'ハサミ',traits:['刃がある','金属','切れる'],target:'vines',verbs:['切る','動かす'],required:'切る'},
    {id:'scissors-tablet',word:'ハサミ',traits:['刃がある','金属','光を反射する'],target:'tablet',verbs:['なぞる','こする'],forbidden:['切る','照らす']},
    {id:'bread-vines',word:'パン',traits:['食べられる','やわらかい'],target:'vines',verbs:[],empty:true},
    {id:'five-tablet',word:'多機能ペン',traits:['書ける','硬い'],target:'tablet',verbs:['書く','なぞる','こする','たたく','調べる']}
];
const report={mode:live?'real scene batches from recognized metadata':'mocked preload lifecycle',cases:[],responses:[],errors:[]},reads=[];
const browser=await chromium.launch();
try{
    const page=await browser.newPage({viewport:{width:390,height:844},locale:'ja-JP',reducedMotion:'reduce'});
    let requests=0,mode='normal',held=[];
    page.on('pageerror',e=>report.errors.push(e.message));page.on('request',r=>{if(r.url().endsWith('/api/gemini'))requests++;});
    page.on('response',r=>{if(live&&r.url().endsWith('/api/gemini'))reads.push((async()=>{const body=await r.json().catch(()=>({}));report.responses.push({status:r.status(),model:body.modelVersion,finish:body.candidates?.[0]?.finishReason});})());});
    const response=result=>({status:200,contentType:'application/json',body:JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify(result)}]}}]})});
    const prepared=data=>({items:data.items.map(item=>({itemId:item.id,actions:Object.fromEntries(data.targets.map(target=>[target.id,mode==='invalid'?['照らす']:cases.find(c=>c.word===item.word&&c.target===target.id)?.verbs||fallbackActions(item,target)]))}))});
    if(!live)await page.route('**/api/gemini',route=>{
        const prompt=route.request().postDataJSON().contents[0].parts[0].text;
        if(prompt.startsWith('Task: recognize.'))return route.fulfill(response({recognized:true,kind:'item',word:'ペン',kana:'ぺん',traits:['細い','書ける','硬い'],actions:{gate:['調べる'],tablet:['なぞる','書く'],vines:['動かす']}}));
        if(prompt.startsWith('Task: judge.')){const data=JSON.parse(prompt.match(/Player data: (.*)\. Outcome success/s)[1]);return route.fulfill(response(data.idea?{outcome:'failure',worldChange:'none',nextHook:'別の使い方を考えてみよう。',itemEffect:'keep',newName:'',toolUse:'きみは'+data.item.word+'を'+data.target+'に押し当て、葉をこすってみた。',narrative:'やわらかいパンでは、からんだつるを動かせなかった。'}:{outcome:'partial',worldChange:'rune-read',nextHook:'石碑でわかった手順で、門を開けよう。',itemEffect:'keep',newName:'',toolUse:'きみはペンで石碑の溝をなぞり、仕掛けの文字を読み解いた。',narrative:'下の印は読めた。門はまだ閉じている。'}));}
        assert.ok(prompt.startsWith('Task: prepareActions.'));const data=JSON.parse(prompt.match(/Data: (.*)$/s)[1]);
        if(mode==='pending'){held.push({route,data});return;}
        return route.fulfill(response(prepared(data)));
    });
    await page.goto(base+'/exhibition.html');
    const seed=async(test,{clear=true,phase='play'}={})=>{
        const saved={...freshState(),phase,stage:phase==='play'?0:-1,prepared:phase==='play'?3:0,shots:phase==='play'?1:3,bag:test?[{...test,id:'tool',kana:'',photo:SAMPLES[0].photo}]:[]};
        await page.evaluate(({key,cacheKey,saved,clear})=>{localStorage.setItem(key,JSON.stringify(saved));if(clear)localStorage.removeItem(cacheKey);},{key:SAVE_KEY,cacheKey:ACTION_CACHE_KEY,saved,clear});await page.reload();await page.locator('h1').waitFor();return saved.bag[0];
    };
    const waitPrepared=async(stage,target,item)=>page.waitForFunction(({cacheKey,key})=>{try{return JSON.parse(localStorage.getItem(cacheKey)||'[]').some(([k])=>k===key);}catch{return false;}},{cacheKey:ACTION_CACHE_KEY,key:actionCacheKey(stage,target,item)},{timeout:20000});
    const select=async target=>{
        await page.locator(`[data-action="target"][data-id="${target}"]`).click();
        return page.locator('[data-action="item"]').evaluate(el=>{const began=performance.now();el.click();return {lookupMs:performance.now()-began,verbs:[...document.querySelectorAll('[data-action="verb"]')].map(e=>e.textContent),source:document.querySelector('[data-action-source]').dataset.actionSource,waiting:!!document.querySelector('.action-thinking')};});
    };
    const waitHeld=async()=>{for(let n=0;n<30&&!held.length;n++)await page.waitForTimeout(50);assert.ok(held.length,'A scene batch should start before a selection request');};
    for(const test of cases){
        const began=Date.now(),item=await seed(test);await waitPrepared(0,test.target,item);const count=requests,result=await select(test.target);
        assert.equal(result.source,result.verbs.length?'ai':'fallback');assert.equal(result.waiting,false);assert.ok(result.lookupMs<150);assert.equal(requests,count,'Selecting a prepared pair must not request AI');
        validateActions(result,item,SCENES[0].targets.find(t=>t.id===test.target));if(test.required)assert.ok(result.verbs.includes(test.required));for(const v of test.forbidden||[])assert.ok(!result.verbs.includes(v));if(test.empty&&!live)assert.deepEqual(result.verbs,[]);
        const cache=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),ACTION_CACHE_KEY);assert.equal(cache.filter(([key])=>JSON.parse(key)[0]===0).length,3,'One batch prepares every target');
        report.cases.push({id:test.id,preparationMs:Date.now()-began,...result});
        if(test.id==='five-tablet'){
            assert.equal(result.verbs.length,5);
            for(const viewport of [{width:320,height:568},{width:402,height:700}]){
                await page.setViewportSize(viewport);
                const bounds=await page.locator('[data-action="verb"]').evaluateAll(nodes=>nodes.map(node=>{const r=node.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,height:r.height};}));
                assert.ok(bounds.every(r=>r.left>=0&&r.right<=viewport.width&&r.top>=0&&r.bottom<=viewport.height&&r.height>=44));
                assert.ok(new Set(bounds.map(r=>Math.round(r.top))).size>=2,'Five choices wrap into multiple rows');
                await page.locator('[data-action="verb"]').last().click();assert.ok(await page.locator('[data-action="judge"]').isEnabled());
                await page.screenshot({path:`${output}/five-actions-${viewport.width}.png`});
            }
            await page.setViewportSize({width:390,height:844});
        }
    }
    // All targets and a reload use the same prepared result, without another call.
    const lastSource=(await select('vines')).source;let count=requests;await select('tablet');await select('gate');await page.reload();await page.locator('.scene-art').waitFor();await page.waitForTimeout(300);assert.equal(requests,count);assert.equal((await select('vines')).source,lastSource);
    if(!live){
        // No recommended action still permits a player-authored physical attempt.
        await select('vines');const beforeCustom=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),SAVE_KEY);await page.locator('[data-action="custom"]').click();assert.ok(await page.locator('[data-action="judge"]').isDisabled());await page.locator('#custom-idea').fill('   ');assert.ok(await page.locator('[data-action="judge"]').isDisabled());await page.locator('#custom-idea').fill('パンでつるの葉を軽くこすってみる');assert.ok(await page.locator('[data-action="judge"]').isEnabled());await page.locator('[data-action="judge"]').click();await page.locator('#overlay[data-outcome="failure"]').waitFor();const afterCustom=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),SAVE_KEY);assert.equal(afterCustom.log.at(-1).source,'ai');assert.equal(afterCustom.log.at(-1).verb,'パンでつるの葉を軽くこすってみる');assert.equal(afterCustom.shots,beforeCustom.shots);assert.equal(afterCustom.bag.length,beforeCustom.bag.length);assert.equal(afterCustom.progress[0],0);await page.locator('#overlay-footer [data-action="close"]').click();report.customAttempt='blank disabled, authored plan reaches structured judgment, physical failure recorded, quota and item preserved';
        // A cold pair is immediately usable; a later result does not move a chosen action.
        mode='pending';let item=await seed(cases[0]);const cold=await select('vines');assert.deepEqual(cold.verbs,['切る','支える','動かす']);assert.equal(cold.source,'fallback');assert.equal(cold.waiting,false);assert.ok(cold.lookupMs<150);await page.locator('[data-verb="切る"]').click();await waitHeld();
        for(const {route,data} of held.splice(0)){const batch=prepared(data);batch.items[0].actions.vines=['動かす'];await route.fulfill(response(batch));}await waitPrepared(0,'vines',item);
        assert.equal(await page.locator('[data-verb="切る"]').getAttribute('aria-pressed'),'true');assert.deepEqual(await page.locator('[data-action="verb"]').allTextContents(),['切る','支える','動かす']);
        assert.deepEqual((await select('vines')).verbs,['動かす','切る','支える']);report.coldLookupMs=cold.lookupMs;
        // Changing target does not cancel useful scene preparation or show another target's verbs.
        item=await seed(cases[0]);await select('vines');await waitHeld();await select('tablet');
        for(const {route,data} of held.splice(0))await route.fulfill(response(prepared(data)));await waitPrepared(0,'tablet',item);assert.equal(await page.locator('[data-verb="切る"]').count(),0);
        // Photo recognition returns all first-scene actions in the same response.
        mode='normal';await seed(null,{phase:'prep'});count=requests;await page.locator('#camera-file').setInputFiles('assets/sample-photos/pen.jpg');await page.locator('[data-action="store"]').click();
        await page.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));s.phase='play';s.stage=0;s.prepared=3;localStorage.setItem(k,JSON.stringify(s));},SAVE_KEY);await page.reload();await page.locator('.scene-art').waitFor();const combined=await select('tablet');assert.equal(combined.source,'ai');assert.deepEqual(combined.verbs,['なぞる','書く','調べる','たたく','こする']);await page.waitForTimeout(300);assert.equal(requests,count+1,'Recognition and all scene actions require one call');
        // Prepare the next scene during the judgment, then select there without a request.
        await page.locator('[data-verb="なぞる"]').click();await page.locator('[data-action="judge"]').click();await page.locator('#overlay[data-outcome]').waitFor();item=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).bag[0],SAVE_KEY);await waitPrepared(1,'monster',item);await page.locator('#overlay-footer [data-action="story-choice"][data-id="ruin-mechanism"]').click();await page.locator('#overlay [data-action="close"]').first().click();count=requests;await page.locator('#adventure [data-action="next"]').click();await page.locator('[data-action="journey-continue"]').click();assert.equal((await select('monster')).source,'ai');assert.equal(requests,count);
        // Invalid batches and a timeout retain instant physically matched choices.
        mode='invalid';await seed(cases[0]);assert.deepEqual((await select('vines')).verbs,['切る','支える','動かす']);await page.waitForTimeout(300);assert.equal(await page.locator('[data-verb="照らす"]').count(),0);
        mode='pending';await page.clock.install();await seed(cases[0]);assert.deepEqual((await select('vines')).verbs,['切る','支える','動かす']);await page.clock.fastForward(250);await waitHeld();await page.clock.fastForward(12500);assert.equal(await page.locator('.action-thinking').count(),0);assert.ok(await page.locator('[data-verb="切る"]').isVisible());await page.clock.resume();
        // Reset aborts all queued work and cannot restore a late cache or spend credits.
        await page.locator('[data-action="reset"]').first().click();await page.locator('[data-action="confirm-reset"]').click();for(const {route,data} of held.splice(0))await route.fulfill(response(prepared(data))).catch(()=>{});await page.locator('[data-action="start"]').waitFor();
        assert.equal(await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY),null);assert.equal(await page.evaluate(k=>localStorage.getItem(k),ACTION_CACHE_KEY),null);
        report.lifecycle='one photo call for recognition plus all targets, scene-wide batching, persistent cache, no selection requests, cold instant fallback, stable chosen actions, target switching, next-scene preload, malformed batch, timeout and reset passed';
    }
    await Promise.all(reads);assert.deepEqual(report.errors,[]);if(live){assert.equal(report.responses.length,cases.length);assert.ok(report.responses.every(r=>r.status===200&&r.model==='gemini-4-hydrogen'&&r.finish==='STOP'));}
    report.passed=true;
}catch(error){report.passed=false;report.failure=error.message;process.exitCode=1;}
finally{await Promise.all(reads);await browser.close();await fs.writeFile(`${output}/${live?'live':'mock'}-report.json`,JSON.stringify(report,null,2));}
console.log(JSON.stringify(report,null,2));
