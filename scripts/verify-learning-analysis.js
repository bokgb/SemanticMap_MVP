import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import {chromium} from '@playwright/test';
import {validStudy} from '../supabase/functions/record-study/validation.js';
const scope={window:{}};
for(const file of ['study-learning.js','study-analysis.js']) vm.runInNewContext(await fs.readFile(file,'utf8'),scope);
const L=scope.window.KotobaStudyLearning,A=scope.window.KotobaStudyAnalysis;
const previous={protocol:L.previousProtocol,assignment:1};
assert.equal(L.allWords(previous).length,12);
assert.equal(L.byId('stationery').word,'便箋','Historical materials retain their original meanings');
assert.equal(L.versionFor(previous),'candidate-20261119');
assert.equal(L.versionFor({protocol:L.protocol}),'daily-20261125');
assert.equal(L.idsFor(previous,'cards').includes('address'),true);
assert.equal(L.idsFor({protocol:L.protocol,assignment:1},'cards').includes('address'),false,'New and old learning words cannot mix');
assert.equal(L.words.some(w=>['便箋','木陰','木漏れ日','並木'].includes(w.word)),false);
for(let assignment=1;assignment<=4;assignment++){
    const run={assignment};const cards=L.idsFor(run,'cards'),game=L.idsFor(run,'game');
    assert.equal(cards.length,6);assert.equal(game.length,6);assert.equal(cards.filter(id=>game.includes(id)).length,0);
}
const row={participant_code:'synthetic',protocol:L.protocol,run_type:'formal',is_test:false,status:'done',cards_words:6,game_words:6,completed_tasks:4,
    cards_pre:2,cards_post:4,game_pre:1,game_post:5,cards_fun:3,game_fun:4,cards_clarity:4,game_clarity:4,cards_again:4,game_again:4};
let summary=A.summarize([row]);
assert.equal(summary.gains.cardsMedian,2);assert.equal(summary.gains.gameMedian,4);assert.equal(summary.gains.differenceMedian,2);
assert.equal(summary.items[0].p,null,'Fun is secondary in v2');
assert.equal(A.summarize([{...row,cards_pre:''}]).paired.length,0,'Missing is not zero');
assert.equal(A.summarize([{...row,game_post:null}]).paired.length,0);
assert.equal(A.summarize([{...row,is_test:true}]).paired.length,0);
assert.equal(A.summarize([{...row,run_type:'pilot'}]).paired.length,0);
assert.equal(A.summarize([{...row,protocol:'day1-20-v1'}]).paired.length,0);
assert.equal(A.summarize([{...row,protocol:L.previousProtocol}]).paired.length,0,'Old and daily records are separate');
assert.equal(A.summarize([{...row,protocol:L.previousProtocol}],{protocol:L.previousProtocol}).paired.length,1,'Old learning records remain analysable');
summary=A.summarize(Array.from({length:6},(_,i)=>({...row,participant_code:'fake'+i,game_post:i===5?3:5})));
assert.equal(summary.gains.ties,1);assert.equal(summary.gains.p,.0625);
const quiz=L.makeQuiz(L.words.map(w=>w.id));assert.equal(quiz.items.length,12);
assert.equal(L.score(quiz),null);quiz.items.forEach((item,i)=>item.answer=i<3?0:4);quiz.submitted_at=new Date().toISOString();
assert.equal(L.score(quiz),3);
const roundtrip=A.parseCSV(A.csv([{...row,reason:'=not a formula',pre_test:JSON.stringify(quiz)}]));
assert.equal(roundtrip[0].reason,"'=not a formula");assert.equal(JSON.parse(roundtrip[0].pre_test).items.length,12);
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
    const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();
    const empty=()=>({started_at:null,ended_at:null,active_ms:0,elapsed_ms:0,confirmed:[],completed:false,ratings:null});
    const record={id:crypto.randomUUID(),sequence:2,ack:0,code:'ST-LEGACY',write_key:'b'.repeat(64),started_at:new Date().toISOString(),protocol:'day1-20-v1',consent_version:'comparison-1',run_type:'pilot',is_test:true,language:'ja',order:'cards_first',planned_minutes:0,profile:{jlpt:'',years:'',games:'',known:null},stage:'ready',position:0,cards:{...empty(),index:0},game:{...empty(),completed_tasks:0,game_stage:'opening',sample_count:0,issue_count:0},final:null};
    await page.route('**/functions/v1/record-study',async route=>{
        if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type'}});
        const body=route.request().postDataJSON();assert.equal(validStudy(body.record,body.op),true);
        return route.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{"ok":true}'});
    });
    await page.goto('http://127.0.0.1:8000/experiment.html');
    await page.evaluate(r=>localStorage.setItem('kotoba-hunter-comparison-v1',JSON.stringify({version:1,current:r.id,records:[r]})),record);
    await page.reload();await page.locator('[data-study="begin"]').click();
    await page.locator('[data-study="card-next"]').click();
    await page.waitForFunction(()=>KotobaStudyStore.current().cards.confirmed.length===1);await page.reload();
    assert.equal(await page.evaluate(()=>KotobaStudyStore.current().cards.confirmed.length),1);
    assert.match(await page.locator('#study-app').textContent(),/20/);
    page.on('dialog',d=>d.accept());await page.locator('[data-study="stop"]').click();
    await page.locator('[data-study="new"]').waitFor();
    assert.equal(await page.evaluate(()=>KotobaStudyStore.current().stage),'withdrawn');
    await page.goto('http://127.0.0.1:8000/study-results.html');
    await page.locator('#analysis-protocol').selectOption('day1-20-v1');
    await page.locator('#include-pilot').check();await page.locator('#include-test').check();
    assert.match(await page.locator('#analysis-results').textContent(),/対象の記録 1件/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Mobile has no page-level overflow');
    console.log('PASS: gains, missing values, quiz scoring, CSV, version separation, legacy resume/withdrawal, mobile width');
}finally{await browser.close();}
