import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from '@playwright/test';
import {SAVE_KEY,SCENES,LEGACY_SAMPLES as SAMPLES,freshState,restoreState,addItem,enterStage,applyJudgment,validateJudgment,fallbackJudgment,takeStoryChoice} from '../exhibition-core.js';

const base=process.env.TEST_ORIGIN||'http://127.0.0.1:8000';
const out='work/exhibition-adventure';await fs.mkdir(out,{recursive:true});
const reports=[],errors=[];
const item=(index=0)=>({...SAMPLES[index],traits:[...SAMPLES[index].traits],id:crypto.randomUUID(),sample:true});
const judgment=(outcome='success',itemEffect='keep',newName='')=>({outcome,itemEffect,newName,narrative:outcome==='failure'?'道はまだ開かない。別の使い方を考えよう。':'道具を使うと、門の仕掛けが動き出した。'});
const prep=()=>{const s=freshState();s.phase='prep';for(let n=0;n<3;n++)assert.ok(addItem(s,item(n)));return s;};
const play=()=>{const s=prep();assert.ok(enterStage(s));return s;};
const commit=(s,target,verb,worldChange)=>assert.ok(applyJudgment(s,{target,verb,itemId:s.bag[0].id},{...judgment('success'),worldChange,nextHook:'残る準備を確かめよう。'},'ai'));
const readyCave=s=>{commit(s,'glow','支える','lantern-sheltered');commit(s,'darkness','調べる','path-found');commit(s,'darkness','支える','path-secured');};
// Rules: credits, replacement transactions, outcomes, items and help.
{
    const s=play();assert.equal(s.shots,1);assert.equal(s.bag.length,3);assert.equal(enterStage(s),false);
    assert.equal(addItem(s,{...item(),word:''}),false);assert.equal(s.shots,1);
    assert.equal(applyJudgment(s,{target:'gate',verb:'渡す',itemId:s.bag[0].id},judgment(),'ai'),false);
    const a={target:'gate',verb:'調べる',itemId:s.bag[0].id};
    assert.ok(applyJudgment(s,a,judgment('failure','consume'),'ai'));assert.equal(s.bag.length,3);assert.equal(s.progress[0],0);
    assert.equal(enterStage(s),false);
    assert.ok(applyJudgment(s,a,judgment('partial'),'ai'));assert.equal(s.progress[0],0);assert.equal(s.cleared[0],false);
    assert.equal(enterStage(s),false);assert.ok(applyJudgment(s,{target:'tablet',verb:'調べる',itemId:s.bag[0].id},judgment('partial'),'ai'));commit(s,'gate','支える','gate-unlatched');assert.ok(takeStoryChoice(s,'ruin-mechanism'));assert.ok(enterStage(s));assert.equal(s.shots,2);
    assert.ok(addItem(s,item(3)));assert.ok(addItem(s,item(4)));assert.equal(s.bag.length,5);assert.equal(s.shots,0);
    assert.ok(applyJudgment(s,{target:'monster',verb:'渡す',itemId:s.bag[0].id},judgment(),'ai'));readyCave(s);assert.ok(takeStoryChoice(s,'ask-guardian'));assert.ok(enterStage(s));assert.equal(s.shots,1);
    const rejected=item();assert.equal(addItem(s,rejected),false);assert.equal(s.shots,1);assert.equal(s.bag.length,5);
    const replacement=item();assert.ok(addItem(s,replacement,s.bag[0].id));assert.equal(s.shots,0);assert.equal(s.bag.length,5);
    assert.ok(applyJudgment(s,{target:'spirit',verb:'渡す',itemId:replacement.id},judgment('partial','transform','空の容器'),'ai'));
    assert.equal(s.bag[0].word,'空の容器');
    assert.ok(applyJudgment(s,{target:'spirit',verb:'渡す',itemId:replacement.id},judgment('partial','consume'),'ai'));assert.equal(s.bag.length,4);assert.equal(s.cleared[2],false);assert.equal(enterStage(s),false);assert.ok(applyJudgment(s,{target:'altar',verb:'工夫する',idea:'容器で風よけを支える',itemId:s.bag.at(-1).id},{...judgment('success'),worldChange:'wind-blocked',nextHook:'火種を灯につなごう。'},'ai'));assert.ok(takeStoryChoice(s,'remembered-rune'));assert.ok(takeStoryChoice(s,'align-exit'));
    assert.ok(enterStage(s));assert.equal(s.phase,'journal');assert.ok(restoreState(JSON.stringify(s)));
    assert.equal(restoreState('{bad'),null);assert.equal(restoreState(JSON.stringify({...s,shots:-1})),null);
    assert.throws(()=>validateJudgment({...judgment(),outcome:'win'}));assert.throws(()=>validateJudgment(judgment('success','transform')));
    assert.throws(()=>validateJudgment(judgment(),{word:'ダンベル',target:'つる'}),'Generic verdicts must not hide the photographed item');
    assert.throws(()=>validateJudgment({...judgment(),toolUse:'ダンベルでつるを動かし、石碑を照らした。'},{word:'ダンベル',target:'つる',traits:['重い','硬い']}),'A weight must not be invented as a light source');
    assert.throws(()=>validateJudgment({...judgment(),toolUse:'ポコはペンで石碑を調べた。'},{word:'ペン',target:'石碑',actor:'player'}),'Poco must not replace the player as the actor');
    validateJudgment({...judgment(),toolUse:'きみはペンで石碑を調べた。'},{word:'ペン',target:'石碑',actor:'player'});
    const weighted=play();weighted.bag[0].word='ダンベル';weighted.bag[0].traits=['重い','硬い'];
    const pull={target:'vines',verb:'動かす',itemId:weighted.bag[0].id};const weightResult=fallbackJudgment(weighted,pull);
    validateJudgment(weightResult,{word:'ダンベル',target:'つる'});assert.match(weightResult.toolUse,/重り/);assert.equal(weightResult.outcome,'partial');
    weighted.bag[0].word='ハサミ';const cut={...pull,verb:'切る'};const scissorsResult=fallbackJudgment(weighted,cut);
    validateJudgment(scissorsResult,{word:'ハサミ',target:'つる'});assert.match(scissorsResult.toolUse,/刃/);assert.equal(scissorsResult.outcome,'success');
    assert.ok(applyJudgment(weighted,cut,scissorsResult,'fallback'));assert.equal(restoreState(JSON.stringify(weighted)).log.at(-1).toolUse,scissorsResult.toolUse);
    const unsuitable=play();unsuitable.bag[0].word='パン';assert.equal(fallbackJudgment(unsuitable,{...cut,itemId:unsuitable.bag[0].id}).outcome,'failure');
    const tracing=play(),writing={target:'tablet',verb:'書く',itemId:tracing.bag[0].id};
    const inscription=fallbackJudgment(tracing,writing);assert.equal(inscription.outcome,'partial');assert.ok(!inscription.narrative.includes('精霊'),'A tablet in the ruins must not invent the later spirit');assert.ok(inscription.narrative.length>0&&inscription.narrative.length<=85,'Fallback feedback stays short too');
    tracing.progress[0]=1;const combined=fallbackJudgment(tracing,writing);assert.ok(!combined.narrative.includes('石の門が開いた'));assert.ok(applyJudgment(tracing,writing,combined,'fallback'));assert.equal(tracing.cleared[0],false);commit(tracing,'gate','支える','gate-unlatched');assert.ok(takeStoryChoice(tracing,'ruin-mechanism'));assert.ok(tracing.cleared[0]);
    reports.push('Rules passed: initial 3; +1 each stage; carried credits; 5 slots; atomic replacement; partial results do not auto-clear; failure keeps item; transform/consume; no skip after failures or exhausted photos; save validation.');
}
const browser=await chromium.launch();
const response=r=>({status:200,contentType:'application/json',body:JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify(r)}]}}]})});
try{
    const context=await browser.newContext({viewport:{width:390,height:844},locale:'ja-JP',reducedMotion:'reduce'});
    const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
    let apiMode='photo',lastRequest;
    const mockApi=async route=>{
        lastRequest=route.request().postDataJSON();
        const prompt=lastRequest.contents[0].parts[0].text;
        if(prompt.startsWith('Task: prepareActions.')){
            const data=JSON.parse(prompt.match(/Data: (.*)$/s)[1]);
            return route.fulfill(response({items:data.items.map(item=>({itemId:item.id,actions:Object.fromEntries(data.targets.map(target=>[target.id,target.id==='memory'?['書く','伝える']:target.id==='monster'?['渡す','見せる']:target.id==='vines'?['動かす','調べる']:target.id==='gate'?['開ける','調べる']:['調べる','なぞる']]))}))}));
        }
        if(apiMode==='offline')return route.fulfill({status:503,body:'offline'});
        if(apiMode==='slow')return; // Browser AbortController must end this pending request.
        if(apiMode==='bad')return route.fulfill(response({outcome:'win'}));
        if(apiMode==='unrecognized')return route.fulfill(response({recognized:false,word:'',kana:'',traits:[]}));
        if(apiMode==='reply')return route.fulfill(response({reply:'冒険者のきみへ\nペンで石碑を調べ、パンを魔物に渡した旅のこと、手紙から伝わってきました。きみの工夫が森に残した変化を、大切にしています。\n森の精霊より'}));
        if(apiMode==='photo')return route.fulfill(response({recognized:true,word:'ペン',kana:'ぺん',traits:['書ける','細い'],actions:{gate:['調べる'],tablet:['調べる','なぞる'],vines:['動かす','調べる']}}));
        const data=JSON.parse(lastRequest.contents[0].parts[0].text.match(/Player data: (.*)\. Outcome success/s)[1]);
        return route.fulfill(response({...judgment(apiMode),worldChange:apiMode==='failure'?'none':lastRequest.generationConfig.response_schema.properties.worldChange.enum.find(c=>c!=='none')||'none',nextHook:'まだ残る仕掛けを調べてみよう。',toolUse:`きみは${data.item.word}を使って${data.target}に「${data.verb}」を試した。`}));
    };
    await page.route('**/api/gemini',mockApi);
    const save=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE_KEY);
    const click=async a=>{const modal=page.locator(`#overlay[open] [data-action="${a}"]`);await (await modal.count()?modal:page.locator(`[data-action="${a}"]`)).first().click();};
    const seed=async s=>{await page.evaluate(({key,s})=>localStorage.setItem(key,JSON.stringify(s)),{key:SAVE_KEY,s});await page.reload();await page.locator('h1').waitFor();};
    const choose=async(target,verb,index=0)=>{
        if(await page.locator('[data-action="journey-continue"]').count())await click('journey-continue');
        if(await page.locator('#overlay[open][data-kind="arrival"]').count())await click('close');
        await page.locator(`[data-action="target"][data-id="${target}"]`).click();
        assert.equal(await page.locator('[data-action="verb"]').count(),0,'Choose a tool before showing verbs');
        await page.locator('[data-action="item"]').nth(index).click();
        await page.locator(`[data-action="verb"][data-verb="${verb}"]`).waitFor();assert.equal(await page.locator('[data-action="judge"]').isEnabled(),false,'A new tool needs a verb');
        await page.locator(`[data-action="verb"][data-verb="${verb}"]`).click();
        assert.ok(await page.locator('[data-action="judge"]').isEnabled());
    };
    const openSamples=async()=>{if(!await page.locator('[data-action="samples"]').count())await click('photo-help');await click('samples');};
    const addSample=async index=>{await openSamples();await page.locator(`[data-action="sample"][data-index="${index}"]`).click();await click('store');};
    const within=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No horizontal overflow');
    await page.goto(base+'/exhibition.html');await page.locator('[data-action="start"]').waitFor();
    await page.evaluate(()=>{localStorage.setItem('kotoba-hunter-progress-v1','experiment-sentinel');localStorage.setItem('kotoba-hunter-sound-v1','off');localStorage.setItem('research-sentinel','keep');});
    await page.screenshot({path:out+'/01-intro-mobile.png',fullPage:true});await within();
    await click('sound');assert.equal(await page.evaluate(()=>localStorage.getItem('kotoba-hunter-sound-v1')),'off');
    await click('start');await click('opening-skip');assert.equal((await save()).shots,3);
    apiMode='unrecognized';await page.locator('#camera-file').setInputFiles('assets/sample-photos/pen.jpg');await page.getByText('撮影回数は減っていません。',{exact:true}).waitFor();assert.equal((await save()).shots,3);await click('close');
    apiMode='photo';await page.locator('#camera-file').setInputFiles('assets/sample-photos/pen.jpg');await page.locator('[data-action="store"]').waitFor();
    assert.equal(lastRequest.contents[0].parts[1].inline_data.mime_type,'image/jpeg');assert.ok(lastRequest.contents[0].parts[1].inline_data.data.length<500000);
    await page.screenshot({path:out+'/02-photo-transfer.png',fullPage:true});await click('store');assert.equal((await save()).shots,2);
    await addSample(4);await addSample(5);assert.equal((await save()).prepared,3);assert.equal((await save()).shots,0);
    await page.reload();await page.locator('[data-action="depart"]').waitFor();assert.equal((await save()).bag.length,3);
    await click('depart');assert.equal((await save()).shots,1);await choose('gate','調べる');apiMode='failure';await click('judge');await page.locator('#overlay[open][data-outcome="failure"]').waitFor();assert.equal((await save()).cleared[0],false);assert.equal((await save()).bag.length,3);await click('close');
    apiMode='partial';await click('judge');await page.locator('#overlay[open][data-outcome="partial"]').waitFor();assert.equal((await save()).progress[0],0);await click('close');assert.equal(await page.locator('[data-action="assist"]').count(),0);
    await page.screenshot({path:out+'/03-ruins-partial.png',fullPage:true});
    await click('judge');await page.locator('#overlay[open][data-outcome="partial"]').waitFor();await click('close');assert.equal((await save()).cleared[0],false);assert.equal(await page.locator('[data-action="assist"]').count(),0);await choose('tablet','調べる');await click('judge');await page.locator('#overlay[open][data-outcome="partial"]').waitFor();await click('close');await choose('gate','支える');await click('judge');await page.locator('#overlay[open][data-outcome]').waitFor();await page.locator('#overlay-footer [data-id="ruin-mechanism"]').click();await click('close');await click('next');assert.equal((await save()).shots,2);
    await choose('monster','渡す');await click('rechoose');await addSample(1);assert.equal(await page.locator('[data-action="judge"]').isEnabled(),false);await click('rechoose');await addSample(2);assert.equal((await save()).bag.length,5);assert.equal((await save()).shots,0);
    await choose('monster','渡す',1);apiMode='success';await click('judge');await page.locator('#overlay[open][data-outcome="success"]').waitFor();await click('close');for(const [target,verb,index] of [['glow','支える',0],['darkness','照らす',4],['darkness','支える',0]]){await choose(target,verb,index);await click('judge');await page.locator('#overlay[open][data-outcome]').waitFor();if(target!=='darkness'||verb!=='支える')await click('close');}await page.locator('#overlay-footer [data-action="story-choice"][data-id="ask-guardian"]').click();await click('close');await click('next');assert.equal((await save()).shots,1);
    await choose('memory','書く');await click('rechoose');await openSamples();await page.locator('[data-action="sample"][data-index="3"]').click();await page.getByText('バッグがいっぱいです。入れ替える道具を選んでね。').waitFor();await click('close');assert.equal((await save()).shots,1);
    await openSamples();await page.locator('[data-action="sample"][data-index="3"]').click();await page.locator('[data-action="replace"]').first().click();assert.equal((await save()).shots,0);assert.equal((await save()).bag.length,5);
    await choose('memory','書く');await within();await page.screenshot({path:out+'/04-altar-action.png',fullPage:true});
    apiMode='bad';await click('judge');await page.locator('#overlay[open][data-outcome="partial"]').waitFor();assert.equal((await save()).log.at(-1).source,'fallback');await click('close');await click('judge');await page.locator('#overlay[open][data-outcome="partial"]').waitFor();await click('close');assert.equal((await save()).cleared[2],false);assert.equal(await page.locator('[data-action="assist"]').count(),0);await choose('altar','支える');await click('judge');await page.locator('#overlay[open][data-outcome]').waitFor();await click('close');await choose('altar','照らす',4);await click('judge');await page.locator('#overlay[open][data-outcome="success"]').waitFor();await page.locator('#overlay-footer [data-id="align-exit"]').click();await click('close');await click('next');await click('write');
    await page.locator('#letter-message').fill('パンを渡したら友だちになれて、楽しかった！');await page.reload();await page.locator('#letter-message').waitFor();assert.ok((await page.locator('#letter-message').inputValue()).includes('友だち'));
    await click('send');assert.equal((await save()).phase,'sent');await page.screenshot({path:out+'/05-sent-letter.png',fullPage:true});apiMode='reply';await click('receive');await page.locator('.received').waitFor();assert.equal((await save()).replySource,'ai');await within();
    await page.screenshot({path:out+'/06-reply-mobile.png',fullPage:true});await click('records');await page.locator('#overlay-body').evaluate(el=>el.scrollTop=el.scrollHeight);
    assert.ok(await page.evaluate(()=>{const h=document.querySelector('#overlay header').getBoundingClientRect(),f=document.querySelector('#overlay-footer').getBoundingClientRect();return h.top>=0&&f.bottom<=innerHeight;}),'Modal controls stay accessible');await click('close');
    await page.setViewportSize({width:1440,height:1000});await seed(play());await choose('tablet','調べる');await page.screenshot({path:out+'/07-desktop.png',fullPage:true});await within();
    // Cancellation cannot store a late result, and an actual timer expiry uses fallback.
    apiMode='slow';const before=await save();await click('judge');await page.locator('.transfer').waitFor();await click('close');await page.waitForTimeout(100);assert.deepEqual((await save()).log,before.log);
    await page.clock.install();await click('judge');await page.locator('.transfer').waitFor();await page.clock.fastForward(20500);await page.locator('#overlay[open][data-outcome="partial"]').waitFor();assert.equal((await save()).log.at(-1).source,'fallback');await click('close');await page.clock.resume();
    const helpState=play(),helpAction={target:'gate',verb:'調べる',itemId:helpState.bag[0].id};applyJudgment(helpState,helpAction,judgment('failure'),'ai');applyJudgment(helpState,helpAction,judgment('failure'),'ai');await seed(helpState);assert.equal(await page.locator('[data-action="assist"]').count(),0);const unchanged=JSON.stringify(await save());await page.evaluate(()=>{const old=document.createElement('button');old.dataset.action='assist';document.body.append(old);old.click();old.remove();});assert.equal(JSON.stringify(await save()),unchanged,'A stale skip action cannot advance or alter the save');assert.equal((await save()).cleared[0],false);assert.equal(await page.locator('[data-action="next"]').count(),0);await seed({...helpState,bag:[],shots:0});assert.equal(await page.locator('[data-action="assist"]').count(),0,'Empty bag and no photos never enable a skip');assert.equal((await save()).cleared[0],false);await seed(helpState);await choose('tablet','調べる');apiMode='partial';await click('judge');await page.locator('#overlay[open][data-outcome="partial"]').waitFor();await click('close');await choose('gate','支える');await click('judge');await page.locator('#overlay[open][data-outcome]').waitFor();await page.locator('#overlay-footer [data-id="ruin-mechanism"]').click();await click('close');
    // Reset while a request is pending, then reload: no stale response or old photos.
    await click('next');await choose('monster','渡す');apiMode='slow';await click('judge');await page.locator('.transfer').waitFor();await page.locator('#overlay [data-action="close"]').first().click();await click('reset');await click('confirm-reset');assert.equal(await save(),null);
    assert.equal(await page.evaluate(()=>localStorage.getItem('kotoba-hunter-progress-v1')),'experiment-sentinel');assert.equal(await page.evaluate(()=>localStorage.getItem('research-sentinel')),'keep');assert.equal(await page.evaluate(()=>localStorage.getItem('kotoba-hunter-sound-v1')),'off');
    await page.reload();await page.locator('[data-action="start"]').waitFor();
    // Real local API, with no provider configuration: recover through sample path.
    await page.unroute('**/api/gemini');await click('start');await click('opening-skip');await page.locator('#album-file').setInputFiles('assets/sample-photos/pen.jpg');await page.getByText('撮影回数は減っていません。',{exact:true}).waitFor();assert.equal((await save()).shots,3);await click('samples');await page.locator('[data-action="sample"]').first().click();await click('store');assert.equal((await save()).bag.length,1);
    // Object → tool → verb, backtracking and fresh photos preserve the intended context.
    await page.route('**/api/gemini',mockApi);
    await seed(play());await choose('vines','動かす');await click('rechoose');
    assert.equal(await page.locator('[data-action="verb"]').count(),0);
    assert.equal(await page.locator('[data-action="target"][data-id="vines"]').getAttribute('aria-pressed'),'true');
    await page.locator('[data-action="item"]').nth(1).click();
    assert.ok((await page.locator('.dock-heading h2').innerText()).includes('パン'));
    assert.equal(await page.locator('[data-action="judge"]').isEnabled(),false);
    await page.locator('[data-action="verb"][data-verb="動かす"]').click();
    assert.equal(await page.locator('[data-action="verb"][data-verb="切る"]').count(),0,'Bread must not offer cutting');
    await page.locator('[data-action="verb"][data-verb="調べる"]').click();
    assert.equal(await page.locator('[data-action="verb"][aria-pressed="true"]').innerText(),'調べる');
    assert.ok((await page.locator('.dock-heading h2').innerText()).includes('パン'));
    await click('rechoose');await click('rechoose');
    assert.equal(await page.locator('[data-action="item"]').count(),0);
    assert.equal(await page.locator('[data-action="target"][aria-pressed="true"]').count(),0);
    await page.locator('[data-action="target"][data-id="vines"]').click();apiMode='photo';
    await page.locator('#camera-file').setInputFiles('assets/sample-photos/pen.jpg');await page.locator('[data-action="store"]').waitFor();await click('store');
    assert.equal((await save()).shots,0);assert.equal((await save()).bag.length,4);
    assert.equal(await page.locator('[data-action="target"][data-id="vines"]').getAttribute('aria-pressed'),'true');
    assert.ok((await page.locator('.dock-heading h2').innerText()).includes('ペン'));
    assert.equal(await page.locator('[data-action="judge"]').isEnabled(),false);
    for(const [width,height] of [[320,568],[390,844],[768,1024],[1440,900]]){
        await page.setViewportSize({width,height});await seed(play());await within();
        await page.locator('[data-action="target"][data-id="vines"]').click();await page.screenshot({path:`${out}/order-${width}-tool.png`});
        await page.locator('[data-action="item"]').first().click();await page.locator('[data-action="verb"][data-verb="動かす"]').click();await within();
        assert.ok(await page.locator('.control-dock button').evaluateAll(buttons=>buttons.every(button=>{const b=button.getBoundingClientRect();return b.top>=0&&b.bottom<=innerHeight;})),'Tool, verb and confirm controls remain within the screen');
        await page.screenshot({path:`${out}/order-${width}-verb.png`});
    }
    // Quota/storage errors remain playable and are honestly labelled.
    await page.addInitScript(()=>{Storage.prototype.setItem=()=>{throw new DOMException('Quota exceeded','QuotaExceededError');};});await page.reload();await page.locator('h1').waitFor();await click('reset');await click('confirm-reset');await click('start');await click('opening-skip');await page.locator('#save-notice').waitFor();await addSample(0);
    assert.deepEqual(errors,[]);
    reports.push('Browser passed: object → tool → verb, backtracking, changing verbs keeps the tool, newly photographed tool keeps the target and requires a verb; JPEG upload + structured request, recognition rejection without credit loss, sample setup, refresh, failure/partial/success, full bag cancel + replace, malformed AI fallback, letter/send/reply, modal scrolling, 320/390/768/1440 widths, request cancellation + timeout, removed skip action, reset isolation, unavailable real local API, storage quota recovery.');
    await context.close();
}finally{await browser.close();}
await fs.writeFile(out+'/report.json',JSON.stringify({at:new Date().toISOString(),reports,errors,realProviderVerified:false},null,2));
console.log(reports.join('\n'));console.log('Screenshots and report: '+out);
