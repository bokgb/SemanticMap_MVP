import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium,webkit} from '@playwright/test';
import {SAVE_KEY,SAMPLES,freshState,restoreState,addItem,canDiscardItem,discardItem,applyJudgment,takeStoryChoice} from '../exhibition-core.js';
import {ACTION_CACHE_KEY,fallbackActions} from '../exhibition-actions.js';

const base=process.env.TEST_ORIGIN||'http://127.0.0.1:8012',output='work/exhibition-bag';await fs.mkdir(output,{recursive:true});
const report={checks:[],errors:[],realAI:false};
const full=()=>({...freshState(),phase:'play',stage:0,prepared:3,shots:1,bag:SAMPLES.slice(0,5).map((item,n)=>({...item,id:'bag-'+n}))});
{
    const s=full(),original=s.bag.map(i=>i.id);assert.equal(discardItem(s,'missing'),null);assert.ok(discardItem(s,'bag-2'));assert.deepEqual(s.bag.map(i=>i.id),original.filter(id=>id!=='bag-2'));assert.equal(s.shots,1);assert.equal(s.log.length,0);assert.ok(restoreState(JSON.stringify(s)));assert.equal(discardItem(s,'bag-2'),null);
    s.shots=0;while(s.bag.length>1)assert.ok(discardItem(s,s.bag[0].id));assert.equal(canDiscardItem(s,s.bag[0].id),false);assert.equal(discardItem(s,s.bag[0].id),null);s.shots=1;assert.ok(discardItem(s,s.bag[0].id));assert.equal(s.bag.length,0);assert.ok(restoreState(JSON.stringify(s)));
    const prep={...full(),phase:'prep',stage:-1,shots:0,bag:full().bag.slice(0,3)};assert.ok(discardItem(prep,'bag-1'));assert.equal(prep.prepared,2);assert.equal(prep.shots,1);assert.ok(restoreState(JSON.stringify(prep)));assert.ok(addItem(prep,{...SAMPLES[1],id:'retake'}));assert.equal(prep.prepared,3);assert.equal(prep.shots,0);assert.ok(restoreState(JSON.stringify(prep)));
    const twins=full(),a={...SAMPLES[3],id:'pen-a',photo:'data:image/jpeg;base64,AAAA'},b={...a,id:'pen-b',photo:'data:image/jpeg;base64,BBBB'};twins.bag=[b,a];const clue={outcome:'partial',worldChange:'rune-read',nextHook:'',toolUse:'きみはペンで石碑をなぞった。',narrative:'印が読めた。',itemEffect:'keep',newName:''};assert.ok(applyJudgment(twins,{target:'tablet',verb:'なぞる',itemId:a.id},clue,'ai'));assert.equal(twins.log[0].itemId,a.id);assert.ok(discardItem(twins,b.id));assert.equal(twins.log[0].photo,undefined);assert.ok(discardItem(twins,a.id));assert.equal(twins.log[0].photo,a.photo);assert.ok(takeStoryChoice(twins,'ruin-mechanism'));assert.ok(twins.cleared[0]);assert.ok(restoreState(JSON.stringify(twins)));
    const old=full();old.log=[{...twins.log[0]}];delete old.log[0].itemId;delete old.log[0].photo;old.bag=[{...a}];assert.ok(discardItem(old,a.id));assert.equal(old.log[0].photo,a.photo);
    const repeated=full();repeated.bag=[{...a}];repeated.log=Array.from({length:8},()=>({...twins.log[0],photo:undefined}));assert.ok(discardItem(repeated,a.id));assert.equal(repeated.log.filter(e=>e.photo).length,1,'Removing a card must not multiply its photograph across repeated attempts');
    assert.equal(discardItem({...s,phase:'journal'},'missing'),null);
    report.checks.push('Full and partial bag removal; idempotent deletion; play quota unchanged; preparation can retake; last zero-quota card protected; same-name and legacy adventure receipts retained');
}
for(const name of ['chromium','webkit']){
    const browser=await (name==='webkit'?webkit:chromium).launch(name==='webkit'&&process.env.TEST_WEBKIT_EXECUTABLE?{executablePath:process.env.TEST_WEBKIT_EXECUTABLE}:{});
    try{
        const page=await browser.newPage({viewport:{width:name==='webkit'?320:402,height:name==='webkit'?568:700},hasTouch:true,locale:'ja-JP',reducedMotion:'reduce'});
        page.on('pageerror',e=>report.errors.push(e.message));let mode='normal',held=[],prepareReady;
        const response=json=>({status:200,contentType:'application/json',body:JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify(json)}]}}]})});
        const prepared=data=>({items:data.items.map(item=>({itemId:item.id,actions:Object.fromEntries(data.targets.map(target=>[target.id,fallbackActions(item,target)]))}))});
        await page.route('**/api/gemini',route=>{
            const prompt=route.request().postDataJSON().contents[0].parts[0].text;
            if(prompt.startsWith('Task: prepareActions.')){const data=JSON.parse(prompt.match(/Data: (.*)$/s)[1]);if(mode==='held'){held.push({route,data});prepareReady?.();return;}return route.fulfill(response(prepared(data)));}
            if(prompt.startsWith('Task: recognize.'))return route.fulfill(response({recognized:true,kind:'item',word:'りんご',kana:'りんご',traits:['食べられる','丸い'],actions:{gate:[],tablet:[],vines:[]}}));
            return route.fulfill({status:503,body:'No judgment needed for inventory management'});
        });
        await page.goto(base+'/exhibition.html');
        const save=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE_KEY);
        const seed=async(s,cache=[])=>{await page.evaluate(({key,cacheKey,s,cache})=>{localStorage.setItem(key,JSON.stringify(s));localStorage.setItem(cacheKey,JSON.stringify(cache));localStorage.setItem('research-sentinel','keep');},{key:SAVE_KEY,cacheKey:ACTION_CACHE_KEY,s,cache});await page.reload();};
        const close=()=>page.locator('#overlay header [data-action="close"]').click();
        const remove=async id=>{await page.locator(`#overlay-body [data-action="discard"][data-id="${id}"]`).click();await page.locator('#overlay-footer [data-action="discard-confirm"]').click();};
        // Remove directly from the photographed card row, without selecting the tool.
        const cave={...full(),stage:1,shots:0,cleared:[true,false,false],progress:[2,0,0],bag:[0,2,3,3,3].map((index,n)=>({...SAMPLES[index],id:'bag-'+n}))};
        await seed(cave);await page.locator('[data-action="target"][data-id="darkness"]').click();
        assert.equal(await page.locator('.bag-card').count(),5);assert.equal(await page.locator('.bag-remove').count(),5);assert.equal(await page.locator('.bag-slot .bag-remove').count(),0,'Delete must not be nested inside the select button');
        const targets=await page.locator('.bag-remove').evaluateAll(nodes=>nodes.map(node=>{const r=node.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,height:r.height};}));assert.ok(targets.every(r=>r.left>=0&&r.right<=(name==='webkit'?320:402)&&r.width>=44&&r.height>=44));
        await page.screenshot({path:`${output}/${name}-inline-delete.png`});
        const beforeInline=JSON.stringify(await save());await page.locator('.bag-remove[data-id="bag-3"]').click();await page.locator('#overlay[data-kind="discard"]').waitFor();assert.equal(JSON.stringify(await save()),beforeInline);assert.equal(await page.locator('.equipped-photo').count(),0);await page.locator('#overlay-footer [data-action="close"]').click();assert.equal(JSON.stringify(await save()),beforeInline);assert.equal(await page.locator('#overlay[open]').count(),0);
        await page.locator('.bag-remove[data-id="bag-3"]').click();await page.locator('#overlay-footer [data-action="discard-confirm"]').click();const inline=await save();assert.deepEqual(inline.bag.map(i=>i.id),cave.bag.filter(i=>i.id!=='bag-3').map(i=>i.id));assert.equal(inline.shots,0);assert.equal(inline.log.length,0);assert.equal(await page.locator('#overlay[open]').count(),0);assert.equal(await page.locator('.bag-remove').count(),4);assert.equal(await page.locator('.bag-slot.empty .bag-remove').count(),0);assert.match(await page.locator('.dock-heading h2').innerText(),/暗い道/);
        await page.reload();await page.locator('[data-action="target"][data-id="darkness"]').click();assert.equal(await page.locator('.bag-remove[data-id="bag-3"]').count(),0);assert.equal(await page.locator('.bag-card').count(),4);
        const snapshot=JSON.stringify(full());
        mode='held';const ready=new Promise(resolve=>prepareReady=resolve);await seed(JSON.parse(snapshot));await ready;
        await page.locator('[data-action="target"][data-id="vines"]').click();await page.locator('[data-action="item"][data-id="bag-0"]').click();await page.locator('[data-verb="切る"]').click();await page.locator('.bag-manage').click();
        assert.equal(await page.locator('.bag-item').count(),5);await page.locator('#overlay-body').evaluate(e=>e.scrollTop=e.scrollHeight);assert.ok(await page.locator('#overlay-footer').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight));await page.screenshot({path:`${output}/${name}-full-bag.png`});
        await page.locator('#overlay-body [data-action="discard"][data-id="bag-0"]').click();assert.equal(JSON.stringify(await save()),snapshot);await page.locator('#overlay-footer [data-action="bag"]').click();assert.equal(JSON.stringify(await save()),snapshot);
        await remove('bag-0');let s=await save();assert.equal(s.bag.length,4);assert.equal(s.shots,1);assert.equal(s.log.length,0);assert.equal(s.attempts[0],0);assert.ok(!s.bag.some(i=>i.id==='bag-0'));
        mode='normal';for(const h of held.splice(0))await h.route.fulfill(response(prepared(h.data))).catch(()=>{});
        await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)||'[]').length>=12,ACTION_CACHE_KEY);
        assert.ok((await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),ACTION_CACHE_KEY)).every(([key])=>JSON.parse(key)[2]!=='bag-0'));
        await close();assert.equal(await page.locator('.equipped-photo').count(),0);assert.equal(await page.locator('[data-action="verb"]').count(),0);await page.reload();assert.equal((await save()).bag.length,4);
        // A newly recognized full-bag photo survives management and is charged only on acceptance.
        await seed(full());await page.locator('#album-file').setInputFiles('assets/sample-photos/pen.jpg');await page.locator('#overlay[data-kind="photo"] [data-action="bag"]').click();assert.ok(await page.locator('#overlay-footer [data-action="review-pending"]').isVisible());await remove('bag-1');await page.locator('#overlay[data-kind="photo"] [data-action="store"]').waitFor();s=await save();assert.equal(s.bag.length,4);assert.equal(s.shots,1);assert.match(await page.locator('#overlay-body').innerText(),/りんご/);await page.locator('[data-action="store"]').click();s=await save();assert.equal(s.bag.length,5);assert.equal(s.shots,0);assert.equal(s.bag.at(-1).word,'りんご');
        await page.locator('.bag-manage').click();await remove('bag-2');assert.equal((await save()).shots,0);await close();await page.locator('[data-action="photo-help"]').click();assert.ok(await page.locator('#overlay [data-action="camera"]').isDisabled());await close();
        // Keep a final card when there is no way to photograph a replacement.
        await seed({...full(),shots:0,bag:full().bag.slice(0,1)});await page.locator('.bag-manage').click();assert.ok(await page.locator('#overlay-body [data-action="discard"]').isDisabled());assert.match(await page.locator('.bag-note').innerText(),/最後の1枚/);await close();
        // Deleting a preparation card must not strand a player below the initial three.
        await seed({...full(),phase:'prep',stage:-1,shots:0,bag:full().bag.slice(0,3)});await page.locator('.bag-remove[data-id="bag-0"]').click();await page.locator('#overlay-footer [data-action="discard-confirm"]').click();s=await save();assert.equal(s.prepared,2);assert.equal(s.shots,1);assert.equal(await page.locator('#overlay[open]').count(),0);await page.locator('[data-action="samples"]').click();await page.locator('[data-action="sample"][data-index="0"]').click();await page.locator('[data-action="store"]').click();s=await save();assert.equal(s.prepared,3);assert.equal(s.shots,0);assert.ok(await page.locator('[data-action="depart"]').isVisible());await page.reload();assert.ok(await page.locator('[data-action="depart"]').isVisible());
        assert.equal(await page.evaluate(()=>localStorage.getItem('research-sentinel')),'keep');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));report.checks.push(`${name}: 44px inline delete controls; no accidental selection; cancel/delete returns to the card row; duplicate names; full bag -> confirmation/cancel -> remove; selected action/cache cleared; late preload cannot restore card; refresh; pending photo retained; quota; final-card protection; preparation retake; original store untouched`);
    }finally{await browser.close();}
}
assert.deepEqual(report.errors,[]);report.passed=true;await fs.writeFile(`${output}/report.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report));
