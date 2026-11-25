import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import { chromium } from '@playwright/test';

const origin = process.env.STUDY_TEST_ORIGIN || 'http://127.0.0.1:8000';
const live = process.argv.includes('--live');
const output = 'work/learning-verification';
await fs.mkdir(output, {recursive:true});
const sandbox = {window:{}};
vm.runInNewContext(await fs.readFile('study-analysis.js','utf8'),sandbox);
const analysis = sandbox.window.KotobaStudyAnalysis;
assert.equal(analysis.signTest(0,0),null);
assert.ok(Math.abs(analysis.signTest(5,0)-0.0625)<1e-12);
assert.equal(analysis.signTest(3,3),1);
const special = {participant_code:'ST-123456789ABC',protocol:'day1-20-v1',run_type:'formal',is_test:false,status:'done',cards_fun:3,game_fun:4,reason:'line one\n"quote", second line'};
assert.equal(analysis.parseCSV(analysis.csv([special]))[0].reason,special.reason);
assert.equal(analysis.summarize([{...special,is_test:true}]).paired.length,0);
assert.equal(analysis.summarize([{...special,run_type:'pilot'}]).paired.length,0);
const pairedRows=Array.from({length:6},(_,index) => ({...special,participant_code:'test-'+index,cards_words:20,game_words:20,completed_tasks:4,cards_fun:3,game_fun:index===5?3:4,cards_clarity:4,game_clarity:4,cards_again:4,game_again:4}));
assert.equal(analysis.summarize(pairedRows).paired.length,6);
assert.equal(analysis.summarize(pairedRows).items[0].ties,1);
assert.ok(Math.abs(analysis.summarize(pairedRows).items[0].p-.0625)<1e-12);
const {validStudy} = await import('../supabase/functions/record-study/validation.js');

const browser = await chromium.launch({channel:'chrome',headless:true});
const errors = [];
const reports = [];
try {
    for (const assignment of live ? [0] : [1,2,3,4]) {
        const order=assignment===0?'live':assignment<=2?'cards_first':'game_first';
        const context = await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
        const page = await context.newPage();
        await page.addLocatorHandler(page.locator('.study-memo[open]'), async memo => {
            await memo.locator('.study-memo-body').evaluate(element => {element.scrollTop=element.scrollHeight;});
            await memo.locator('button').click();
        });
        page.on('pageerror',error => errors.push(error.message));
        if (!live) await page.route('**/functions/v1/record-study',async route => {
            const request = route.request();
            if (request.method() === 'OPTIONS') return route.fulfill({status:204,headers:{'access-control-allow-origin':origin,'access-control-allow-headers':'authorization,content-type'}});
            const body = request.postDataJSON();
            assert.ok(validStudy(body.record,body.op),'Client payload matches strict server schema');
            const code = 'ST-'+body.record.id.replaceAll('-','').slice(0,12).toUpperCase();
            return route.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':origin},body:JSON.stringify(body.op==='start'?{ok:true,order,code,assignment}:{ok:true})});
        });
        await page.goto(origin+'/experiment.html');
        await page.evaluate(() => localStorage.setItem('kotoba-hunter-progress-v1','normal-game-is-preserved'));
        await page.locator('[name="consent"]').check();
        assert.equal(await page.locator('[name="jlpt"]').count(),1);
        assert.equal(await page.locator('[name="years"], [name="games"], [data-level-self]').count(),0);
        await page.locator('[name="jlpt"]').selectOption(assignment===4?'':'N2');
        await page.locator('[name="test_language"]').selectOption(assignment<=2?'zh':'en');
        assert.equal(await page.locator('[name="known"], [name="knowledge_checked"]').count(),0);
        await page.screenshot({path:output+'/setup-'+order+'.png',fullPage:true});
        await page.locator('#study-setup [type="submit"]').click();
        await page.locator('[data-study="test-answer"]').first().waitFor({timeout:30000});
        async function quiz(expected,correct){
            await page.waitForFunction(()=>['pretest','posttest'].includes(KotobaStudyStore.current().stage));
            for(let i=0;i<expected;i++){
                const before=await page.evaluate(()=>{const r=KotobaStudyStore.current();const q=r.tests[KotobaStudyStore.quizKey(r)];return {index:q.index,choices:q.items[q.index].choices};});
                if(i===2){await page.reload();const after=await page.evaluate(()=>{const r=KotobaStudyStore.current();const q=r.tests[KotobaStudyStore.quizKey(r)];return {index:q.index,choices:q.items[q.index].choices};});assert.deepEqual(after,before);}
                await page.locator('[data-study="test-answer"][data-answer="'+(i<correct?0:4)+'"]').click();
                await page.waitForFunction(n=>{const r=KotobaStudyStore.current();return r.tests[KotobaStudyStore.quizKey(r)].items.filter(i=>i.answer!==null).length===n;},i+1);
                assert.equal(await page.locator('.study-choices .correct,.study-choices .incorrect').count(),0);
            }
            await page.screenshot({path:output+'/quiz-'+assignment+'-'+expected+'.png'});
            await page.locator('[data-study="test-submit"]').click();
        }
        await quiz(12,0);
        await page.locator('[data-study="begin"]').waitFor();
        const code = await page.locator('#study-code').textContent();
        console.log('Registered',order,code);
        const current = () => page.evaluate(() => KotobaStudyStore.current());
        async function dismissMemo() {
            await page.waitForTimeout(120);
        }
        async function cardCondition() {
            await page.locator('[data-study="card-next"]').waitFor();
            for (let index=0;index<6;index++) {
                await page.locator('[data-study="card-next"]').click();
                await page.waitForFunction(count => KotobaStudyStore.current().cards.confirmed.length === count,index+1);
                if (index===3) {
                    await page.reload();
                    assert.equal((await current()).cards.confirmed.length,4);
                    assert.equal((await current()).code,code);
                    await page.screenshot({path:output+'/cards-'+order+'.png',fullPage:true});
                }
            }
            await page.locator('[data-study="finish-cards"]').click();
        }
        async function gameCondition() {
            await page.waitForURL(url => url.searchParams.has('study'));
            await page.locator('[data-action="begin-play"]').waitFor();
            await page.locator('#courier-dialog-body').evaluate(element => {element.scrollTop=element.scrollHeight;});
            await page.locator('[data-action="begin-play"]').click();
            await dismissMemo();
            assert.equal(await page.locator('.study-memo[open]').count(),0,'No vocabulary popup on the opening story');
            assert.equal((await current()).game.confirmed.length,0,'Opening does not mark unseen words as learned');
            assert.equal(await page.locator('#research-consent').count(),0,'Study consent is collected once before registration');
            assert.equal(await page.evaluate(() => SemanticMap.studyGame.normalizeResult({match:true,object:'pen',word:'コーヒー'},true,'pen').match),false);
            assert.equal(await page.locator('.courier-test-menu').count(),0,'No skip menu in the experiment');
            for(let index=0;index<4;index++) {
                await page.locator('[data-letter-action="open"]').click(); await dismissMemo();
            }
            async function sample() {
                await dismissMemo();
                const capture = await page.evaluate(() => ({tutorial:SemanticMap.letterTutorial.isActive(),key:SemanticMap.letterTutorial.target()}));
                await page.locator('#courier-actions [data-action="sample"]').click();
                await page.locator('[data-action="use-sample"]').click();
                if(capture.tutorial) await page.waitForFunction(key => !!SemanticMap.letterTutorial.snapshot().state.captures[key],capture.key);
                if(capture.tutorial) await page.waitForFunction(() => SemanticMap.letterTutorial.target() || document.querySelector('[data-letter-action="start-writing"],[data-letter-action="send"]'));
                await page.waitForTimeout(200); await dismissMemo();
            }
            await sample();
            await page.locator('[data-letter-action="start-writing"]').waitFor();
            await page.reload(); await dismissMemo();
            assert.equal((await current()).code,code);
            await page.locator('[data-letter-action="start-writing"]').click(); await dismissMemo();
            for (let index=0;index<3;index++) await sample();
            await page.locator('[data-letter-action="send"]').click(); await dismissMemo();
            await page.locator('[data-letter-action="field"]').click();
            for(let index=0;index<2;index++){await page.locator('[data-action="departure-next"]').click();await dismissMemo();}
            await page.locator('[data-action="journey-map"]').click();
            await page.locator('[data-action="arrive"]').waitFor({timeout:30000});
            await page.locator('[data-action="arrive"]').click(); await dismissMemo();
            await page.locator('[data-action="shop-talk"]').click();
            await sample(); await page.locator('[data-action="pack"]').click();
            await page.locator('[data-action="next"]').click(); await dismissMemo();
            await page.locator('[data-action="arrive"]').click(); await sample();
            await page.locator('[data-action="next"]').click(); await dismissMemo();
            await page.locator('[data-action="arrive"]').click(); await sample();
            await page.locator('[data-action="next"]').click();
            await page.locator('#courier-dialog-footer [data-action="deliver-letter"]').click(); await dismissMemo();
            await page.screenshot({path:output+'/game-ending-'+order+'.png'});
            await page.locator('[data-study-return]').click();
            await page.waitForURL('**/experiment.html');
        }
        for (let position=0;position<2;position++) {
            const method=await page.evaluate(() => KotobaStudyStore.condition());
            console.log('Starting',position,method);
            await page.locator('[data-study="begin"]').click();
            if (method==='cards') await cardCondition(); else await gameCondition();
            await quiz(6,method==='cards'?3:5);
            await page.locator('#study-rating').waitFor();
            await page.locator('[name="fun"][value="'+(method==='cards'?3:4)+'"]').check();
            await page.locator('[name="clarity"][value="4"]').check();
            await page.locator('[name="again"][value="4"]').check();
            await page.locator('#study-rating [type="submit"]').click();
            await page.waitForFunction(() => ['break','comparison'].includes(KotobaStudyStore.current().stage));
        }
        await page.locator('[name="preference"][value="game"]').check();
        await page.locator('[name="reason"]').fill('Synthetic browser test, not a participant.');
        assert.equal(await page.locator('[name="jlpt"]').count(),0,'No repeat background form');
        await page.screenshot({path:output+'/comparison-'+order+'.png',fullPage:true});
        await page.locator('#study-comparison [type="submit"]').click();
        await page.locator('[data-study="new"]').waitFor();
        const record = await current();
        assert.equal(record.stage,'done'); assert.equal(record.cards.confirmed.length,6);
        assert.equal(record.profile.years,'');
        assert.equal(record.profile.jlpt,assignment===4?'':'N2');
        assert.equal(record.profile.known,null);
        assert.equal(record.game.confirmed.length,6); assert.equal(record.game.completed_tasks,4);
        assert.equal(record.game.sample_count,7); assert.equal(record.is_test,true);
        assert.equal(await page.evaluate(() => localStorage.getItem('kotoba-hunter-progress-v1')),'normal-game-is-preserved');
        assert.ok(validStudy(await page.evaluate(() => KotobaStudyStore.payload(KotobaStudyStore.current())),'save'));
        assert.equal(record.tests.pre.score,0);assert.equal(record.tests.cards.score,3);assert.equal(record.tests.game.score,5);
        const invalid=await page.evaluate(() => KotobaStudyStore.payload(KotobaStudyStore.current()));
        assert.equal(validStudy({...invalid,photo:'private-image'},'save'),false);
        assert.equal(validStudy({...invalid,game:{...invalid.game,confirmed:invalid.game.confirmed.slice(1)}},'save'),false);
        if(live){
            const responses=await page.evaluate(async () => {
                const row=KotobaStudyStore.current(),record=KotobaStudyStore.payload(row);
                const url='https://lzjbxukiptyyzebbvrro.supabase.co/functions/v1/record-study';
                const post=(token,body) => fetch(url,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(body)}).then(response => response.status);
                return {
                    duplicate:await post(row.write_key,{op:'save',record}),
                    wrongKey:await post('a'.repeat(64),{op:'save',record}),
                    changedScore:await post(row.write_key,{op:'save',record:{...record,sequence:record.sequence+1,tests:{...record.tests,pre:{...record.tests.pre,score:12}}}}),
                    privateField:await post(row.write_key,{op:'save',record:{...record,photo:'must-not-store'}}),
                    editFinalProfile:await post(row.write_key,{op:'save',record:{...record,sequence:record.sequence+1,profile:{...record.profile,jlpt:'N1'}}})
                };
            });
            assert.deepEqual(responses,{duplicate:200,wrongKey:409,changedScore:400,privateField:400,editFinalProfile:409});
        }
        await page.locator('[data-study="retry-sync"]').click();
        assert.ok((await current()).ack >= record.sequence);
        await page.screenshot({path:output+'/done-'+order+'.png',fullPage:true});
        await page.goto(origin+'/study-results.html');
        assert.match(await page.locator('#analysis-results').textContent(),/まだありません/);
        await page.locator('#include-pilot').check();await page.locator('#include-test').check();
        assert.match(await page.locator('#analysis-results').textContent(),/そろった記録 1件/);
        await page.screenshot({path:output+'/analysis-'+order+'.png',fullPage:true});
        await page.goto(origin+'/experiment.html'); await page.locator('[data-study="new"]').click();
        await page.waitForFunction(() => KotobaStudyStore.current() === null);
        assert.equal(await current(),null);assert.equal(await page.evaluate(() => KotobaStudyStore.read().records.length),1);
        assert.equal(await page.evaluate(id => localStorage.getItem('kotoba-hunter-progress-v1:study:'+id),record.id),null,'Completed photos are cleared only from the experiment namespace');
        reports.push({code,order:record.order,assignment:record.assignment,words:6,tasks:4,samples:7,paired:true,uploaded:live});
        await context.close();
    }
    assert.deepEqual(errors,[]);
    await fs.writeFile(output+'/report'+(live?'-live':'')+'.json',JSON.stringify({reports,errors},null,2));
    console.log(JSON.stringify({reports,errors}));
} finally { await browser.close(); }
