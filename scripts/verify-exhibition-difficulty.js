import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium,webkit} from '@playwright/test';
import {SAVE_KEY,SAMPLES,freshState,applyJudgment,fallbackJudgment,difficultyContext,restoreState,enterStage} from '../exhibition-core.js';
import {ACTION_CACHE_KEY} from '../exhibition-actions.js';

const live=process.argv.includes('--live'),base=process.env.TEST_ORIGIN||'http://127.0.0.1:8012',output='work/exhibition-difficulty';
await fs.mkdir(output,{recursive:true});
const report={live,checks:[],requests:[],errors:[]};
const ruler={id:'ruler',word:'定規',kana:'じょうぎ',traits:['木製','硬い','細長い'],photo:SAMPLES[3].photo};
const stateFor=(stage=0,item=ruler)=>({...freshState(),phase:'play',stage,prepared:3,shots:1,bag:[{...item}],cleared:[stage>0,stage>1,false],progress:[stage>0?2:0,stage>1?2:0,0]});
const verdict=(outcome='failure',worldChange='none')=>({outcome,worldChange,nextHook:'',toolUse:'きみは定規でつるを支え、取っ手からずらそうとした。',narrative:outcome==='success'?'ゆるんだつるが外れ、門が開いた。':outcome==='partial'?'つるがゆるみ、取っ手に手が届いた。':'つるは動かず、通り道はまだ開かない。',itemEffect:'keep',newName:''});
const failed=(count,stage=0,item=ruler)=>{
    const s=stateFor(stage,item),target=['gate','monster','altar'][stage];
    for(let n=0;n<count;n++)assert.ok(applyJudgment(s,{target,verb:'調べる',itemId:item.id},{...verdict(),toolUse:`きみは${item.word}で${target}を調べた。`},'ai'));
    return s;
};
const action={target:'vines',verb:'支える',itemId:'ruler'};
for(const count of [0,1,2,3,4,5,7]){
    const s=failed(count),expected=count>=5?2:count>=3?1:0;
    assert.deepEqual(difficultyContext(s),{consecutiveFailures:count,assistLevel:expected});
    assert.deepEqual(difficultyContext(restoreState(JSON.stringify(s))),difficultyContext(s));
    assert.equal(s.cleared[0],false,'Failures alone never open a scene');
}
for(const stage of [0,1,2]){
    const s=failed(5,stage);assert.equal(difficultyContext(s).assistLevel,2);
    s.stage=(stage+1)%3;s.cleared[s.stage]=false;assert.equal(difficultyContext(s).assistLevel,0);
}
for(const count of [0,2,3,4,5,8]){
    const s=failed(count),r=fallbackJudgment(s,action);
    assert.equal(r.outcome,'failure');
    if(count<5)assert.deepEqual(r,fallbackJudgment(stateFor(),action),'The original fallback judgment stays unchanged');
    else assert.match(r.narrative,/石碑/);
    assert.ok(applyJudgment(s,action,r,'fallback'));assert.equal(s.cleared[0],false);assert.equal(s.log.at(-1).worldChange,'none');
    assert.equal(s.shots,1);assert.equal(s.bag.length,1);assert.match(s.log.at(-1).toolUse,/定規.*つる/);
    assert.ok(restoreState(JSON.stringify(s)));
    assert.equal(difficultyContext(s).consecutiveFailures,count+1);
}
const clue=failed(4);assert.ok(applyJudgment(clue,{target:'tablet',verb:'たたく',itemId:'ruler'},fallbackJudgment(clue,{target:'tablet',verb:'たたく',itemId:'ruler'}),'fallback'));assert.equal(clue.log.at(-1).outcome,'partial');assert.equal(clue.cleared[0],false,'Reading a clue never becomes automatic scene completion');
assert.equal(difficultyContext(clue).assistLevel,0,'An earned clue ends the failure streak');
const impossible=failed(4,0,{...SAMPLES[4],id:'ruler'}),before=JSON.stringify(impossible);
assert.equal(fallbackJudgment(impossible,{...action,verb:'切る'}).outcome,'failure');
assert.equal(applyJudgment(impossible,{...action,verb:'切る'},verdict('success','enter-quiet'),'ai'),false);assert.equal(JSON.stringify(impossible),before);
assert.equal(fallbackJudgment(impossible,{...action,verb:'工夫する',idea:'パンから光を出す'}).outcome,'failure');
const respectedFailure=failed(4);assert.ok(applyJudgment(respectedFailure,action,verdict(),'ai'));assert.equal(respectedFailure.cleared[0],false);assert.equal(difficultyContext(respectedFailure).consecutiveFailures,5,'Do not relabel an AI failure as success');
const next=failed(4);applyJudgment(next,action,verdict('success','enter-quiet'),'ai');assert.ok(enterStage(next));assert.equal(difficultyContext(next).assistLevel,0);
const helper=failed(4);helper.bag=[{...SAMPLES[0],id:'swordsman',word:'剣士',kind:'companion'}];const helpAction={target:'vines',verb:'切る',itemId:'swordsman'};assert.ok(applyJudgment(helper,helpAction,fallbackJudgment(helper,helpAction),'fallback'));assert.ok(helper.cleared[0]);assert.equal(helper.bag.length,0);assert.ok(helper.log.at(-1).departure,'Difficulty assistance never recharges a one-use helper');
const departing=failed(5);departing.bag=[{...SAMPLES[0],id:'swordsman',word:'剣士',kind:'companion'}];const failedHelp={target:'gate',verb:'たたく',itemId:'swordsman'},lastHelp=fallbackJudgment(departing,failedHelp);assert.equal(lastHelp.outcome,'failure');assert.doesNotMatch(lastHelp.narrative,/剣士/,'A hint must not recommend a helper departing now');assert.ok(applyJudgment(departing,failedHelp,lastHelp,'fallback'));assert.equal(departing.bag.length,0);
for(const [stage,target,verb,item] of [[1,'monster','見せる',ruler],[1,'glow','支える',ruler],[2,'spirit','見せる',ruler],[2,'altar','結ぶ',{...ruler,word:'ケーブル',traits:['長い','結べる']}],[2,'altar','照らす',{...ruler,word:'LED',traits:['光を出せる']}]] ){
    const s=failed(5,stage,item),a={target,verb,itemId:item.id},normal=fallbackJudgment(stateFor(stage,item),a),helped=fallbackJudgment(s,a);assert.equal(helped.outcome,normal.outcome);assert.equal(helped.itemEffect,normal.itemEffect);assert.ok(applyJudgment(s,a,helped,'fallback'));assert.equal(s.cleared[stage],false);assert.ok(restoreState(JSON.stringify(s)));
}
for(const [stage,target,verb,item] of [[0,'vines','切る',SAMPLES[0]],[1,'glow','包む',SAMPLES[5]],[2,'altar','照らす',SAMPLES[2]]]){const s=stateFor(stage,{...item,id:'ruler'}),a={target,verb,itemId:'ruler'};assert.equal(difficultyContext(s).assistLevel,0);assert.ok(applyJudgment(s,a,fallbackJudgment(s,a),'fallback'));assert.ok(s.cleared[stage],'Sound first attempts can still succeed normally');}
report.checks.push('Original first-attempt outcomes; 3 failures for slight AI leniency; 5 for clearer hints only; no fallback outcome/world-change/item-effect promotion; refresh persists; stage/progress reset; one-use helpers; sound solutions still succeed');

for(const name of live?['chromium']:['chromium','webkit']){
    const browser=await (name==='webkit'?webkit:chromium).launch(name==='webkit'&&process.env.TEST_WEBKIT_EXECUTABLE?{executablePath:process.env.TEST_WEBKIT_EXECUTABLE}:{});
    try{
        const page=await browser.newPage({viewport:{width:name==='webkit'?320:402,height:name==='webkit'?568:700},hasTouch:true,locale:'ja-JP',reducedMotion:'reduce'});
        page.on('pageerror',e=>report.errors.push(e.message));
        let mode='failure',held,holdReady;
        const response=result=>({status:200,contentType:'application/json',body:JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify(result)}]}}]})});
        await page.route('**/api/gemini',async route=>{
            const prompt=route.request().postDataJSON().contents[0].parts[0].text;
            if(!prompt.startsWith('Task: judge.'))return route.fulfill({status:503,body:'No provider request for background preparation'});
            const world=JSON.parse(prompt.match(/World data: (.*)\. Return exactly/)[1]);
            report.requests.push({browser:name,mode,difficulty:world.difficulty||null});
            if(world.difficulty){assert.match(prompt,/ADAPTIVE DIFFICULTY/);assert.match(prompt,/SLIGHT benefit/);assert.match(prompt,/Physically impossible or unrelated uses still fail/);assert.match(prompt,/Never guarantee success/);}
            else assert.doesNotMatch(prompt,/ADAPTIVE DIFFICULTY|assistLevel|consecutiveFailures/,'Normal requests carry no assistance instructions or metadata');
            if(live){
                assert.equal(world.difficulty,undefined,'Live check uses an original, unassisted first attempt');
                const res=await route.fetch({timeout:30000}),data=await res.json();let result;try{result=JSON.parse(data.candidates?.[0]?.content?.parts?.filter(p=>p.text).map(p=>p.text).join(''));}catch{}
                report.liveResult={status:res.status(),model:data.modelVersion,result};return route.fulfill({response:res});
            }
            if(mode==='held'){held=route;holdReady();return;}
            if(mode==='offline')return route.fulfill({status:503,body:'offline'});
            const result=mode==='partial'?verdict('partial','gate-ready'):mode==='success'?verdict('success','enter-quiet'):verdict();
            if(mode==='failure'){const player=JSON.parse(prompt.match(/Player data: (.*)\. Outcome success/s)[1]);result.toolUse=`きみは${player.item.word}で${player.target}を支えようとした。`;}
            return route.fulfill(response(result));
        });
        await page.goto(base+'/exhibition.html');
        const save=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE_KEY);
        const seed=async state=>{await page.evaluate(({key,cache,state})=>{localStorage.setItem(key,JSON.stringify(state));localStorage.removeItem(cache);},{key:SAVE_KEY,cache:ACTION_CACHE_KEY,state});await page.reload();};
        const choose=async(target='vines',verb='支える')=>{await page.locator(`[data-action="target"][data-id="${target}"]`).click();await page.locator('[data-action="item"][data-id="ruler"]').click();await page.locator(`[data-verb="${verb}"]`).click();};
        const close=()=>page.locator('#overlay header [data-action="close"]').click();
        const attempt=async(target='vines',verb='支える')=>{await choose(target,verb);await page.locator('[data-action="judge"]').click();await page.locator('#overlay[data-kind="result"]').waitFor({timeout:30000});return save();};
        if(!live){
            for(const [stage,target] of [[0,'gate'],[1,'glow'],[2,'altar']]){await seed(stateFor(stage));const first=await attempt(target);assert.equal(report.requests.at(-1).difficulty,null);assert.equal(first.cleared[stage],false);await close();}
            await seed(stateFor());
            let s=await attempt('gate');assert.equal(difficultyContext(s).consecutiveFailures,1);await close();
            s=await attempt();assert.equal(difficultyContext(s).consecutiveFailures,2);await close();await page.reload();
            s=await attempt();assert.equal(report.requests.at(-1).difficulty,null);assert.equal(difficultyContext(s).consecutiveFailures,3);await close();
            mode='partial';s=await attempt();assert.deepEqual(report.requests.at(-1).difficulty,{consecutiveFailures:3,assistLevel:1});assert.equal(s.cleared[0],false);assert.equal(difficultyContext(s).assistLevel,0);assert.ok(await page.locator('#overlay-footer [data-action="story-choice"]').count());await close();
            await seed(failed(5));mode='failure';s=await attempt();assert.equal(s.cleared[0],false);assert.equal(difficultyContext(s).consecutiveFailures,6);await close();
            await seed(failed(5));mode='held';await choose();const prior=JSON.stringify(await save()),incoming=new Promise(resolve=>holdReady=resolve);await page.locator('[data-action="judge"]').click();await incoming;await close();await held.fulfill(response(verdict('success','enter-quiet'))).catch(()=>{});assert.equal(JSON.stringify(await save()),prior,'Cancelling a request never changes the streak or grants success');
            mode='offline';await seed(failed(5));s=await attempt();assert.equal(s.log.at(-1).source,'fallback');assert.equal(s.cleared[0],false);assert.equal(s.log.at(-1).outcome,'failure');assert.equal(s.log.at(-1).worldChange,'none');assert.match(s.log.at(-1).narrative,/石碑/);assert.equal(await page.locator('#overlay-footer [data-action="story-choice"]').count(),0);await close();
            mode='success';
        }
        await seed(live?stateFor(0,{...SAMPLES[0],id:'ruler'}):failed(5));const s=await attempt('vines',live?'切る':'支える');assert.equal(s.log.at(-1).source,'ai');assert.ok(s.cleared[0]);assert.equal(s.bag.length,1);assert.equal(s.shots,1);assert.equal(difficultyContext(s).assistLevel,0);
        assert.doesNotMatch(await page.locator('#overlay-body').innerText(),/assistLevel|consecutiveFailures|難易度|連続失敗/);
        assert.ok(await page.locator('#overlay-footer').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight));await page.screenshot({path:`${output}/${name}-${live?'live':'mock'}-success.png`});await close();await page.reload();assert.ok((await save()).cleared[0]);
        if(live){assert.equal(report.liveResult.status,200);assert.equal(report.liveResult.model,'gemini-4-hydrogen');}
        report.checks.push(`${name}: every scene's first request has no assistance instructions; first three attempts normal; saved streak; mild help after 3; hint after 5 creates no clue or pass; earned progress resets; cancellation unchanged; successful route persists`);
    }finally{await browser.close();}
}
assert.deepEqual(report.errors,[]);report.passed=true;await fs.writeFile(`${output}/${live?'live':'mock'}-report.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report));
