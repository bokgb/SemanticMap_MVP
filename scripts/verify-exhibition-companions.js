import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium,webkit} from '@playwright/test';
import {SAVE_KEY,SCENES,SAMPLES,freshState,restoreState,validItem,applyJudgment,validateJudgment,fallbackJudgment,enterStage,takeStoryChoice} from '../exhibition-core.js';
import {ACTION_CACHE_KEY,candidateVerbs,fallbackActions,availableActions,actionCacheKey} from '../exhibition-actions.js';

const live=process.argv.includes('--live'),base=process.env.TEST_ORIGIN||'http://127.0.0.1:8000',output='work/exhibition-companions';
await fs.mkdir(output,{recursive:true});
const report={live,checks:[],responses:[],errors:[]},photo='data:image/jpeg;base64,AAAA';
const friend=(id='friend')=>({id,kind:'companion',word:'写真の友だち',kana:'しゃしんのともだち',traits:['手で支えられる','話せる'],photo,sample:false});
const pikachu=()=>({...friend('pikachu'),word:'ピカチュウ',kana:'ぴかちゅう',traits:['電気を出せる','電撃が使える']});
const play=(companion=friend())=>({...freshState(),phase:'play',stage:0,prepared:3,shots:3,bag:[{...SAMPLES[3],id:'pen',sample:true},companion]});
const judgment=(outcome='partial')=>({outcome,toolUse:'きみは写真の友だちに、石の門を支えるよう頼んだ。',narrative:outcome==='success'?'門が開き、通れる道がひらいた。':'門が少し動いたが、つるが取っ手に残っている。',itemEffect:'keep',newName:'',departure:'写真の友だちは手助けを終え、光の粒になって消えた。'});
// Consumption belongs to the game state, regardless of the model's itemEffect.
for(const outcome of ['success','partial','failure']){
    const s=play(),action={target:'gate',verb:'支える',itemId:'friend'};
    assert.ok(applyJudgment(s,action,judgment(outcome),'ai'));
    assert.equal(s.bag.some(i=>i.id==='friend'),false);assert.equal(s.log[0].effect,'consume');
    assert.equal(s.log[0].kind,'companion');assert.equal(s.log[0].photo,photo);assert.ok(s.log[0].departure);
    assert.ok(restoreState(JSON.stringify(s)));assert.equal(applyJudgment(s,action,judgment(),'ai'),false);
    if(outcome==='success'){assert.equal(s.cleared[0],true);assert.ok(enterStage(s));assert.equal(s.bag.some(i=>i.id==='friend'),false);}
}
const ordinary=play({...SAMPLES[0],id:'scissors'});
assert.ok(applyJudgment(ordinary,{target:'gate',verb:'調べる',itemId:'scissors'},judgment('failure'),'ai'));assert.equal(ordinary.bag.length,2);
assert.ok(validItem(friend()));assert.equal(validItem({...friend(),kind:'unknown'}),false);
assert.ok(restoreState(JSON.stringify(play({...SAMPLES[0],id:'legacy'}))),'Old items need no new kind field');
assert.notEqual(actionCacheKey(0,'gate',friend()),actionCacheKey(0,'gate',{...friend(),kind:'item'}));
assert.ok(!candidateVerbs(friend(),{id:'monster'}).includes('渡す'));
assert.ok(!candidateVerbs(friend(),{id:'vines'}).includes('切る'));
assert.ok(candidateVerbs({...friend(),traits:['刃で切れる']},{id:'vines'}).includes('切る'));
assert.ok(candidateVerbs({...friend(),traits:['光を出せる']},{id:'darkness'}).includes('照らす'));
assert.throws(()=>validateJudgment({...judgment(),departure:''},{kind:'companion',word:'写真の友だち',target:'石の門',actor:'player'}));
const offline=play(),offlineAction={target:'gate',verb:'支える',itemId:'friend'};
assert.ok(applyJudgment(offline,offlineAction,fallbackJudgment(offline,offlineAction),'fallback'));assert.equal(offline.bag.length,1);assert.ok(offline.log[0].departure);
report.checks.push('one use on all outcomes; no stage recharge; legacy saves; role-specific verbs; offline departure');
// A full, older social-action cache must never hide the player's combat choice.
for(const prepared of [undefined,{verbs:[]},{verbs:['伝える','楽しませる','調べる']},{verbs:['戦う','伝える']}]){
    const verbs=availableActions(prepared,pikachu(),{id:'monster'}).verbs;
    assert.ok(verbs.includes('戦う'));assert.ok(verbs.length<=3);assert.equal(new Set(verbs).size,verbs.length);
}
assert.ok(fallbackActions(pikachu(),{id:'monster'}).includes('戦う'));
assert.ok(!availableActions(undefined,pikachu(),{id:'spirit'}).verbs.includes('戦う'));
for(const helper of [pikachu(),{...friend('swordsman'),word:'剣士',traits:['剣で戦える']},friend()]){
    const s={...play(helper),stage:1,cleared:[true,false,false],progress:[2,0,0]},action={itemId:helper.id,target:'monster',verb:'戦う'};
    assert.ok(applyJudgment(s,action,fallbackJudgment(s,action),'fallback'));
    assert.equal(s.log.at(-1).outcome,helper.id==='friend'?'partial':'success');
    assert.equal(s.bag.some(i=>i.id===helper.id),false);assert.equal(s.log.at(-1).visual,'knock');
    assert.ok(restoreState(JSON.stringify(s)));
    if(helper.id==='pikachu')assert.match(s.log.at(-1).toolUse,/電撃/);
}
report.checks.push('combat survives full cached/social recommendations; listed powers work offline; ordinary helpers gain no invented power');

for(const name of live?['chromium']:['chromium','webkit']){
    const browser=await (name==='webkit'?webkit:chromium).launch(name==='webkit'&&process.env.TEST_WEBKIT_EXECUTABLE?{executablePath:process.env.TEST_WEBKIT_EXECUTABLE}:{});
    try{
        const page=await browser.newPage({viewport:{width:402,height:700},deviceScaleFactor:3,hasTouch:true,locale:'ja-JP',reducedMotion:'reduce'});
        page.on('pageerror',e=>report.errors.push(e.message));
        let mode='photo',held,heldResolve;
        const response=json=>({status:200,contentType:'application/json',body:JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify(json)}]}}]})});
        await page.route('**/api/gemini',async route=>{
            const body=route.request().postDataJSON(),prompt=body.contents[0].parts[0].text,kind=prompt.match(/^Task: ([^.]+)\./)?.[1];
            if(kind==='prepareActions')return route.fulfill({status:503,body:'deterministic local choices'});
            if(live){
                const response=await route.fetch({timeout:30000}),data=await response.json();
                const text=data.candidates?.[0]?.content?.parts?.filter(p=>p.text).map(p=>p.text).join('');
                let result;try{result=JSON.parse(text);}catch{}
                report.responses.push({kind,status:response.status(),model:data.modelVersion,usage:data.usageMetadata,result});
                return route.fulfill({response});
            }
            if(kind==='recognize'){
                assert.match(prompt,/ACCEPT photos of real people/);assert.match(prompt,/anime\/manga\/game characters/);
                return route.fulfill(response({recognized:true,kind:mode==='item'?'item':'companion',word:mode==='anime'?'剣士':'写真の友だち',kana:'しゃしんのなかま',traits:mode==='anime'?['刃で切れる']:['手で支えられる','話せる'],actions:{gate:['支える'],tablet:['調べる'],vines:mode==='anime'?['切る']:['動かす']}}));
            }
            assert.ok(body.generationConfig.response_schema.required.includes('departure'));
            if(mode==='held'){held=route;heldResolve();return;}
            if(mode==='offline')return route.fulfill({status:503,body:'offline'});
            if(mode==='battle'){
                assert.match(prompt,/friendly does not forbid combat/);
                assert.match(prompt,/電気を出せる/);
                return route.fulfill(response({outcome:'success',toolUse:'きみはピカチュウに魔物と戦うよう頼み、小さな電撃で道をあけてもらった。',narrative:'バチッ。スライムが横に跳び、洞窟の先へ進めるようになった。',itemEffect:'consume',newName:'',worldChange:'leave-guardian',nextHook:'',departure:'ピカチュウは力を使い、光の粒になって消えた。'}));
            }
            return route.fulfill(response({...judgment(mode),worldChange:mode==='failure'?'none':mode==='success'?'enter-quiet':'gate-ready',nextHook:'門の開け方を選ぼう。'}));
        });
        const save=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE_KEY);
        const seed=async state=>{await page.evaluate(({key,state})=>localStorage.setItem(key,JSON.stringify(state)),{key:SAVE_KEY,state});await page.reload();};
        const close=()=>page.locator('#overlay header [data-action="close"]').click();
        const choose=async id=>{await page.locator('[data-action="target"][data-id="gate"]').click();await page.locator(`[data-action="item"][data-id="${id}"]`).click();const support=page.locator('[data-verb="支える"]');await (live&&!await support.count()?page.locator('[data-action="verb"]').first():support).click();};
        await page.goto(base+'/exhibition.html');await page.locator('[data-action="privacy"]').click();const notice=await page.locator('#overlay-body').innerText();assert.match(notice,/Google Gemini API/);assert.match(notice,/保存/);assert.match(notice,/削除/);assert.doesNotMatch(notice,/人物|キャラクター|仲間/);await page.locator('#overlay-body').evaluate(e=>e.scrollTop=e.scrollHeight);assert.ok(await page.locator('#overlay-footer').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight));await page.locator('#overlay-footer [data-action="close"]').click();await page.locator('[data-action="start"]').click();for(let beat=0;beat<4;beat++){assert.doesNotMatch(await page.locator('.camp-intro').innerText(),/人物|キャラクター|仲間/);await page.locator('[data-action="opening-next"]').click();}await seed({...play(),bag:[{...SAMPLES[3],id:'pen'}]});
        for(const type of live?['person','anime']:['person','anime','item']){
            mode=type;
            const path=live?`${output}/${type==='person'?'person.jpg':'anime-phone.jpg'}`:'assets/sample-photos/pen.jpg';
            await page.locator('#album-file').setInputFiles(path);
            await page.locator('[data-action="store"]').waitFor({timeout:25000});
            if(type!=='item')assert.match(await page.locator('#overlay-body').innerText(),/一度/);
            await page.locator('[data-action="store"]').click();
            const state=await save(),item=state.bag.at(-1);
            assert.equal(item.kind,type==='item'?'item':'companion');assert.equal(state.shots,3-(type==='person'?1:type==='anime'?2:3));
            await page.locator('[data-action="target"][data-id="gate"]').click();
            if(type!=='item')assert.equal(await page.locator('.companion-card-badge').count(),type==='person'?1:2);
        }
        await page.screenshot({path:`${output}/${name}${live?'-live':''}-bag.png`});
        if(live){
            await fs.writeFile(`${output}/live-recognition.json`,JSON.stringify({responses:report.responses,state:await save()},null,2));
            const state=await save(),id=state.bag.find(i=>i.kind==='companion').id;await choose(id);await page.locator('[data-action="judge"]').click();
            await page.locator('#overlay[data-kind="result"]').waitFor({timeout:25000});
            const after=await save();assert.ok(!after.bag.some(i=>i.id===id));assert.ok(after.log.at(-1).departure);assert.equal(after.log.at(-1).source,'ai');
            assert.ok(report.responses.every(r=>r.status===200&&r.model==='gemini-4-hydrogen'));
            await page.screenshot({path:`${output}/live-result.png`});report.checks.push('real Gemini: person + anime on screen accepted; companion acted and departed');
        }else{
            // Opening and cancelling an action never spends the companion.
            const dataPhoto=(await save()).bag[1].photo;await seed(play({...friend(),photo:dataPhoto}));await choose('friend');
            const before=JSON.stringify(await save()),incoming=new Promise(resolve=>heldResolve=resolve);mode='held';
            await page.locator('[data-action="judge"]').click();await incoming;await close();await held.fulfill(response(judgment())).catch(()=>{});
            assert.equal(JSON.stringify(await save()),before);
            for(const outcome of ['success','partial','failure','offline']){
                await seed(play({...friend(),photo:dataPhoto}));mode=outcome;await choose('friend');
                assert.match(await page.locator('.companion-note').innerText(),/一度/);await page.locator('[data-action="judge"]').click();
                await page.locator('#overlay[data-kind="result"]').waitFor();
                const state=await save();assert.equal(state.bag.some(i=>i.id==='friend'),false);assert.ok(state.bag.some(i=>i.id==='pen'));
                assert.match(await page.locator('#overlay-body .companion-departure').innerText(),/消えた/);
                assert.ok(await page.locator('#overlay-footer').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight));
                if(outcome==='partial')await page.screenshot({path:`${output}/${name}-result.png`});
                await close();await page.reload();assert.ok(!(await save()).bag.some(i=>i.id==='friend'));
                if(outcome==='success')assert.ok((await save()).log.at(-1).photo,'Consumed companion photo survives reload');
            }
            report.checks.push(`${name}: photo card labels; cancellation; all outcomes; offline; reload; mobile result controls`);
            for(const combatMode of ['battle','offline']){
                const helper={...pikachu(),photo:dataPhoto},state={...play(helper),stage:1,cleared:[true,false,false],progress:[2,0,0]};
                const cached=[[actionCacheKey(1,'monster',helper),{verbs:['伝える','楽しませる','調べる'],source:'ai'}]];
                await page.evaluate(({key,cached})=>localStorage.setItem(key,JSON.stringify(cached)),{key:ACTION_CACHE_KEY,cached});
                mode=combatMode;await seed(state);
                await page.locator('[data-action="target"][data-id="monster"]').click();
                await page.locator('[data-action="item"][data-id="pikachu"]').click();
                assert.equal(await page.locator('[data-verb="戦う"]').count(),1);
                assert.ok(await page.locator('[data-action="verb"]').count()<=3);
                if(combatMode==='battle')await page.screenshot({path:`${output}/${name}-pikachu-actions.png`});
                await page.locator('[data-verb="戦う"]').click();await page.locator('[data-action="judge"]').click();
                await page.locator('#overlay[data-kind="result"]').waitFor();
                const after=await save(),entry=after.log.at(-1);
                assert.equal(after.cleared[1],true);assert.equal(entry.worldChange,'leave-guardian');
                assert.equal(entry.source,combatMode==='battle'?'ai':'fallback');assert.match(entry.toolUse,/ピカチュウ.*魔物.*電撃/);
                assert.equal(entry.visual,'knock');assert.ok(!entry.storyTags.includes('friend'));
                assert.ok(entry.departure);assert.ok(!after.bag.some(i=>i.id==='pikachu'));assert.equal(after.shots,state.shots);
                assert.ok(await page.locator('#overlay-footer').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight));
                if(combatMode==='battle')await page.screenshot({path:`${output}/${name}-pikachu-result.png`});
                await close();await page.reload();assert.ok(!(await save()).bag.some(i=>i.id==='pikachu'));
            }
            report.checks.push(`${name}: existing cached Pikachu offers combat; AI and offline attacks open cave; helper consumed; progress survives reload`);
        }
    }finally{await browser.close();}
}
assert.deepEqual(report.errors,[]);report.passed=true;
await fs.writeFile(`${output}/${live?'live-':'mock-'}report.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report));
