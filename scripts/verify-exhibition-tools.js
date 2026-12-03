import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from '@playwright/test';
import {SAVE_KEY,SAMPLES,freshState} from '../exhibition-core.js';

const live=process.argv.includes('--live');
const base=process.env.TEST_ORIGIN||(live?'http://127.0.0.1:8001':'http://127.0.0.1:8000');
const output='work/exhibition-tools';await fs.mkdir(output,{recursive:true});
const cases=[
    {id:'dumbbell',word:'ダンベル',traits:['重い','硬い','握れる'],stage:0,target:'vines',targetName:'つる',verb:'動かす',progress:1,outcome:'partial',toolUse:'ダンベルを重りにしてつるを引っぱり、石碑にかかる部分をずらした。',narrative:'石碑の文字が見えるようになった。'},
    {id:'scissors',word:'ハサミ',traits:['刃がある','切れる','金属'],stage:0,target:'vines',targetName:'つる',verb:'切る',outcome:'success',toolUse:'ハサミの刃でつるを切り、門の取っ手にからんだ部分を取りのぞいた。',narrative:'取っ手が自由に動くようになった。'},
    {id:'bread',word:'パン',traits:['食べられる','やわらかい'],stage:0,target:'vines',targetName:'つる',verb:'調べる',outcome:'failure',toolUse:'パンを使ってつるを調べようとしたが、やわらかいため葉をよけられなかった。',narrative:'つるは残ったままだ。'},
    {id:'consumed',word:'パン',traits:['食べられる'],stage:1,target:'monster',targetName:'魔物',verb:'渡す',outcome:'success',effect:'consume',toolUse:'パンを魔物に差し出すと、おいしそうに食べはじめた。',narrative:'魔物が道をあけてくれた。'},
    {id:'transformed',word:'コーラ',traits:['飲める','容器'],stage:2,target:'spirit',targetName:'精霊',verb:'渡す',outcome:'partial',effect:'transform',newName:'空の容器',toolUse:'コーラを精霊に渡すと、飲み終えた空の容器を返してくれた。',narrative:'少しなかよくなれた。'},
    {id:'generic-rejected',word:'ダンベル',traits:['重い','硬い'],stage:0,target:'vines',targetName:'つる',verb:'動かす',outcome:'partial',generic:true,narrative:'つるを動かすと、石碑の文字がさらに見やすくなった。'}
];
const browser=await chromium.launch(),report={mode:live?'real AI judgments from seeded item metadata; not a photo recognition test':'mocked responses and fallback',cases:[],errors:[]};
try{
    const page=await browser.newPage({viewport:{width:390,height:844},locale:'ja-JP',reducedMotion:'reduce'});
    page.on('pageerror',e=>report.errors.push(e.message));
    let active;
    if(!live)await page.route('**/api/gemini',route=>{
        const prompt=route.request().postDataJSON().contents[0].parts[0].text,actions=prompt.startsWith('Task: prepareActions.');
        const result=actions?{items:JSON.parse(prompt.match(/Data: (.*)$/s)[1]).items.map(item=>({itemId:item.id,actions:{[active.target]:[active.verb]}}))}:{outcome:active.outcome,...(!active.generic?{toolUse:'きみは'+active.toolUse}:{}),narrative:active.narrative,poco:'きみの工夫で、道具の特徴を生かせたね。',itemEffect:active.effect||'keep',newName:active.newName||''};
        return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify(result)}]}}]})});
    });
    await page.goto(base+'/exhibition.html');
    for(const test of live?cases.slice(0,3):cases){
        active=test;
        const viewport=!live&&['bread','consumed'].includes(test.id)?{width:320,height:568}:{width:390,height:844};await page.setViewportSize(viewport);
        // Draw neutral test fixtures locally; no user photograph is uploaded by this test.
        const photo=/dumbbell|scissors|generic/.test(test.id)?await page.evaluate(kind=>{
            const canvas=document.createElement('canvas');canvas.width=300;canvas.height=240;const c=canvas.getContext('2d');c.fillStyle='#f4f1e7';c.fillRect(0,0,300,240);c.strokeStyle='#47545b';c.lineCap='round';
            if(kind==='scissors'){c.lineWidth=10;c.beginPath();c.arc(80,168,30,0,Math.PI*2);c.stroke();c.beginPath();c.arc(148,185,27,0,Math.PI*2);c.stroke();c.lineWidth=16;c.beginPath();c.moveTo(102,149);c.lineTo(228,40);c.moveTo(154,159);c.lineTo(140,35);c.stroke();c.fillStyle='#b1b7b4';c.beginPath();c.arc(142,130,9,0,Math.PI*2);c.fill();}
            else{c.lineWidth=17;c.beginPath();c.moveTo(80,120);c.lineTo(220,120);c.stroke();c.fillStyle='#28353b';c.fillRect(48,65,35,110);c.fillRect(217,65,35,110);c.fillRect(85,78,22,85);c.fillRect(193,78,22,85);}
            return canvas.toDataURL('image/jpeg',.75);
        },test.id==='scissors'?'scissors':'dumbbell'):SAMPLES.find(s=>s.word===test.word).photo;
        const state={...freshState(),phase:'play',stage:test.stage,prepared:3,shots:1,bag:[{id:'tool-fixture',word:test.word,kana:'',traits:test.traits,photo}]};
        if(test.progress){state.progress[test.stage]=test.progress;state.attempts[test.stage]=1;}
        await page.evaluate(({key,state})=>localStorage.setItem(key,JSON.stringify(state)),{key:SAVE_KEY,state});await page.reload();
        await page.locator(`[data-action="target"][data-id="${test.target}"]`).click();await page.locator('[data-action="item"]').click();
        await page.locator('[data-action-source="ai"], [data-action-source="fallback"]').waitFor({timeout:15000});
        if(live&&!await page.locator('[data-action="verb"]').count()){
            assert.equal(test.id,'bread');assert.ok(await page.getByRole('button',{name:'別の道具を選ぶ'}).isVisible());
            report.cases.push({id:test.id,word:test.word,target:test.targetName,outcome:'no-matching-action',source:await page.locator('[data-action-source]').getAttribute('data-action-source')});continue;
        }
        const expected=page.locator(`[data-action="verb"][data-verb="${test.verb}"]`);await (await expected.count()?expected:page.locator('[data-action="verb"]').first()).click();await page.locator('[data-action="judge"]').click();
        await page.locator('#overlay[data-outcome]').waitFor({timeout:20000});
        const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE_KEY),entry=saved.log.at(-1);
        if(live)assert.ok(entry.narrative.length>0&&entry.narrative.length<=85&&entry.toolUse.length<=80,'Real feedback should keep the action and consequence short');
        assert.ok(entry.toolUse.includes(test.word)&&entry.toolUse.includes(test.targetName));assert.equal(entry.source,test.generic?'fallback':'ai');
        assert.ok(entry.toolUse.startsWith('きみは'),'The player must be the actor');
        assert.equal(await page.locator('#overlay .used-tool-copy>strong').innerText(),test.word);assert.ok((await page.locator('#overlay .used-tool-copy>span').innerText()).includes(test.targetName));
        assert.equal(await page.locator('#overlay .used-tool-photo img').getAttribute('src'),photo);
        await page.locator('#overlay .used-tool-photo img').evaluate(img=>img.decode());
        if(!live){assert.equal(entry.outcome,test.outcome);if(test.effect==='consume')assert.equal(saved.bag.length,0);if(test.effect==='transform')assert.equal(saved.bag[0].word,test.newName);}
        await page.screenshot({path:`${output}/${live?'live':'mock'}-${test.id}.png`});
        await page.locator('#overlay-body').evaluate(el=>el.scrollTop=el.scrollHeight);
        assert.ok(await page.evaluate(()=>{const h=document.querySelector('#overlay header').getBoundingClientRect(),f=document.querySelector('#overlay-footer').getBoundingClientRect();return h.top>=0&&f.bottom<=innerHeight;}),'Result sheet controls must stay visible');
        await page.locator('#overlay-footer [data-action="close"]').click();
        if(saved.cleared[test.stage]){assert.equal(await page.locator('.clear-message .used-tool-copy>strong').innerText(),test.word);assert.equal(await page.locator('.clear-message .used-tool-photo img').getAttribute('src'),photo);assert.ok(await page.locator('[data-action="next"]').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight),'Next-stage button stays in the screen');}
        if(test.id==='scissors'&&entry.outcome!=='failure')assert.ok(await page.locator('.vines-cut').count());
        report.cases.push({id:test.id,viewport,word:entry.word,target:entry.target,outcome:entry.outcome,source:entry.source,toolUse:entry.toolUse,narrative:entry.narrative});
    }
    assert.deepEqual(report.errors,[]);report.passed=true;
}finally{await browser.close();await fs.writeFile(`${output}/${live?'live':'mock'}-report.json`,JSON.stringify(report,null,2));}
console.log(JSON.stringify(report,null,2));
