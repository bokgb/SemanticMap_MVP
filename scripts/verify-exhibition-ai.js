// Real browser → local server → existing deployed Gemini proxy → UI smoke test.
// Run against a server configured with GEMINI_API_KEY or GEMINI_DEV_PROXY.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from '@playwright/test';
import {SAVE_KEY} from '../exhibition-core.js';
const base=process.env.TEST_ORIGIN||'http://127.0.0.1:8001';
const output='work/exhibition-adventure';await fs.mkdir(output,{recursive:true});
const report={at:new Date().toISOString(),apiResponses:[],actions:[],stages:[],errors:[]};
const responseReads=[],requestStarts=new Map();
const browser=await chromium.launch();
try{
    const page=await browser.newPage({viewport:{width:390,height:844},locale:'ja-JP'});
    page.on('pageerror',e=>report.errors.push(e.message));
    page.on('request',r=>{if(r.url().endsWith('/api/gemini'))requestStarts.set(r,Date.now());});
    page.on('response',r=>{if(r.url().endsWith('/api/gemini'))responseReads.push((async()=>{
        const data=await r.json().catch(()=>({})),kind=r.request().postDataJSON().contents[0].parts[0].text.match(/^Task: ([^.]+)\./)?.[1];
        report.apiResponses.push({kind,elapsedMs:Date.now()-requestStarts.get(r.request()),status:r.status(),modelVersion:data.modelVersion,finishReason:data.candidates?.[0]?.finishReason});
        if(kind==='recognize'){try{const result=JSON.parse(data.candidates[0].content.parts.filter(p=>p.text).map(p=>p.text).join(''));report.photoActions=result.actions;}catch{}}
    })());});
    const click=a=>page.locator(`[data-action="${a}"]`).first().click();
    const save=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE_KEY);
    await page.goto(base+'/exhibition.html');await click('start');await click('opening-skip');
    await page.locator('#camera-file').setInputFiles('assets/sample-photos/pen.jpg');
    await page.locator('#overlay-title').filter({hasText:/道具、みつけた。|写真を届けられなかったよ/}).waitFor({timeout:25000});
    if(!await page.locator('[data-action="store"]').isVisible())throw Error('Real photo recognition did not return a valid item before timeout');
    await click('store');report.recognized=(await save()).bag[0].word;
    for(const index of [4,5]){await click('samples');await page.locator(`[data-action="sample"][data-index="${index}"]`).click();await click('store');}
    await click('depart');
    for(const [stage,target,verb,index] of [[0,'tablet','調べる',0],[1,'monster','渡す',1],[2,'spirit','渡す',-1]]){
        if(await page.locator('[data-action="journey-continue"]').count()){await page.screenshot({path:output+`/live-journey-${stage+1}.png`});await click('journey-continue');}
        if(await page.locator('#overlay[open][data-kind="arrival"]').count()){await page.screenshot({path:output+`/live-arrival-${stage+1}.png`});await page.locator('#overlay [data-action="close"]').first().click();}
        await page.locator(`[data-action="target"][data-id="${target}"]`).click();
        const items=page.locator('[data-action="item"]'),timing=await (index<0?items.last():items.nth(index)).evaluate(el=>{const began=performance.now();el.click();return performance.now()-began;});assert.ok(timing<150,'Selecting a tool must not wait for AI');
        await page.locator('[data-action="verb"]').first().waitFor({timeout:15000});
        report.actions.push({stage,lookupMs:timing,verbs:await page.locator('[data-action="verb"]').allTextContents(),source:await page.locator('[data-action-source]').getAttribute('data-action-source')});
        const desired=page.locator(`[data-action="verb"][data-verb="${verb}"]`);await (await desired.count()?desired:page.locator('[data-action="verb"]').first()).click();
        for(let n=0;n<2;n++){
            await click('judge');await page.locator('.result-symbol').waitFor({timeout:25000});if(n===0)await page.screenshot({path:output+`/live-story-${stage+1}.png`});await click('close');
            const s=await save();report.stages.push({stage,attempt:n+1,...s.log.at(-1)});assert.ok(s.log.at(-1).narrative.length>0&&s.log.at(-1).narrative.length<=85,'The consequence should be a short game feedback beat');assert.ok(s.log.at(-1).toolUse.length<=80&&s.log.at(-1).toolUse.startsWith('きみは'),'The player must perform one concise photographed-tool action');
            if(s.cleared[stage])break;
            // If an item was consumed/transformed, choose a remaining one for the second idea.
            if(!await page.locator('[data-action="judge"]').isVisible()||!await page.locator('[data-action="judge"]').isEnabled()){
                await page.locator('[data-action="item"]').first().click();await page.locator('[data-action="verb"]').first().waitFor({timeout:15000});await page.locator('[data-action="verb"]').first().click();
            }
        }
        if(!(await save()).cleared[stage])await click('assist');
        await page.screenshot({path:output+`/live-stage-${stage+1}.png`,fullPage:true});await click('next');
    }
    await click('write');await page.locator('#letter-message').fill('ペンやパンが道具になって、楽しかったよ。また冒険しよう！');await click('send');await click('receive');
    await page.locator('.received').waitFor({timeout:25000});const end=await save();report.replySource=end.replySource;report.reply=end.reply;report.replyAuthor=end.replyAuthor;
    assert.equal(end.replyAuthor,'spirit');assert.ok(!/ポコ|Poco/.test(end.reply));assert.ok(/精霊/.test(end.reply));assert.equal(await page.locator('.world-companion, [class*="poco"], [data-id="poco"]').count(),0);
    await page.screenshot({path:output+'/live-reply.png',fullPage:true});await Promise.all(responseReads);assert.equal(end.replySource,'ai');assert.ok(report.stages.every(s=>s.source==='ai'));assert.deepEqual(report.errors,[]);if(process.env.EXPECTED_MODEL)assert.ok(report.apiResponses.every(r=>r.modelVersion===process.env.EXPECTED_MODEL),'Every live request must use the expected model');report.passed=true;
}catch(error){report.passed=false;report.failure=error.message;process.exitCode=1;}
finally{await Promise.all(responseReads);await browser.close();await fs.writeFile(output+'/live-ai-report.json',JSON.stringify(report,null,2));}
console.log(JSON.stringify({passed:report.passed,recognized:report.recognized,responses:report.apiResponses,judgments:report.stages.map(s=>({stage:s.stage,outcome:s.outcome,source:s.source})),replySource:report.replySource,failure:report.failure},null,2));
