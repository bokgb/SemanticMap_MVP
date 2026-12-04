import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium,webkit} from '@playwright/test';
import {freshState,SAVE_KEY,SAMPLES} from '../exhibition-core.js';

const base=process.env.TEST_ORIGIN||'http://127.0.0.1:8000',output='work/exhibition-ambience';
await fs.mkdir(output,{recursive:true});
const report={checks:[],errors:[]};
// Completed first chapters let this check exercise real next/journey transitions without AI calls.
const state={...freshState(),phase:'play',prepared:3,stage:0,shots:3,cleared:[true,true,false],progress:[2,2,0],bag:[0,5,2].map(i=>({...SAMPLES[i],id:'item-'+i,sample:true}))};
for(const name of ['chromium','webkit']){
    const browser=await (name==='webkit'?webkit:chromium).launch(name==='webkit'&&process.env.TEST_WEBKIT_EXECUTABLE?{executablePath:process.env.TEST_WEBKIT_EXECUTABLE}:{});
    let page;
    try{
        page=await browser.newPage({viewport:{width:name==='webkit'?320:402,height:name==='webkit'?568:700},locale:'ja-JP',reducedMotion:'no-preference'});
        page.on('pageerror',error=>report.errors.push(error.message));
        await page.addInitScript(()=>{
            const Native=window.AudioContext||window.webkitAudioContext,probes=[],byContext=new WeakMap();
            window.sceneAudioAvailable=!!Native;window.sceneAudioProbe=()=>[];
            if(!Native)return;
            const connect=AudioNode.prototype.connect;
            function ObservedContext(options){const context=new Native(options),analyser=context.createAnalyser();analyser.fftSize=2048;const probe={context,analyser,ambient:false};probes.push(probe);byContext.set(context,analyser);const makeSource=context.createBufferSource.bind(context);context.createBufferSource=()=>{const source=makeSource(),start=source.start.bind(source);source.start=(...args)=>{if(source.loop)probe.ambient=true;return start(...args);};return source;};return context;}
            ObservedContext.prototype=Native.prototype;window.AudioContext=ObservedContext;window.webkitAudioContext=ObservedContext;
            AudioNode.prototype.connect=function(destination,...options){const analyser=byContext.get(this.context);if(analyser&&destination===this.context.destination)connect.call(this,analyser);return connect.call(this,destination,...options);};
            window.sceneAudioProbe=()=>probes.map(({context,analyser,ambient})=>{const samples=new Float32Array(analyser.fftSize);analyser.getFloatTimeDomainData(samples);return {ambient,state:context.state,rms:Math.sqrt(samples.reduce((sum,x)=>sum+x*x,0)/samples.length),peak:Math.max(...samples.map(Math.abs))};});
        });
        await page.route('**/api/gemini',route=>route.fulfill({status:503,body:'No paid requests for scene effects checks'}));
        await page.goto(base+'/exhibition.html');await page.evaluate(({key,state})=>{localStorage.setItem(key,JSON.stringify(state));localStorage.removeItem('semantic-map-adventure-sound-v01');},{key:SAVE_KEY,state});await page.reload();
        assert.equal(await page.evaluate(()=>sceneAudioProbe().length),0,'Sound must wait for a trusted gesture');
        await page.locator('.chapter-count').click();await page.waitForTimeout(400);
        const available=await page.evaluate(()=>sceneAudioAvailable),signals=[];
        const check=async stage=>{
            assert.ok(await page.locator(`.atmosphere-${stage}`).isVisible());assert.equal(await page.locator('.ambient-word').count(),2);
            const before=await page.locator('.scene-motes i').first().evaluate(e=>getComputedStyle(e).transform);await page.waitForTimeout(350);const after=await page.locator('.scene-motes i').first().evaluate(e=>getComputedStyle(e).transform);assert.notEqual(before,after,'Particles must actually move');
            assert.ok(await page.locator('.scene-atmosphere').evaluate(e=>getComputedStyle(e).pointerEvents==='none'),'Effects cannot intercept game controls');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No horizontal overflow');
            if(available){const all=await page.evaluate(()=>sceneAudioProbe()),signal=all.find(p=>p.ambient);assert.ok(signal,'The looping environment graph must exist');report.lastSignal={name,stage,all};assert.equal(signal.state,'running');assert.ok(signal.rms>.00001&&signal.peak<.3,'Each scene has a quiet nonzero native audio signal: '+JSON.stringify(report.lastSignal));signals.push({stage,...signal});}
            await page.screenshot({path:`${output}/${name}-scene-${stage}.png`});
        };
        await check(0);
        for(const stage of [1,2]){await page.locator('[data-action="next"]').click();await page.locator('[data-action="journey-continue"]').click();await check(stage);}
        assert.ok(await page.locator('.atmosphere-2 .scene-motes i').count()>=6);
        await page.locator('[data-action="target"][data-id="altar"]').click();await page.locator('[data-action="item"][data-id="item-0"]').click();await page.locator('[data-verb="支える"]').click();await page.locator('[data-action="judge"]').click();await page.locator('#overlay[data-kind="result"]').waitFor();assert.ok(await page.locator('.atmosphere-2.sheltered').isVisible(),'Repairing the windshield changes the atmosphere');await page.locator('#overlay header [data-action="close"]').click();
        if(available){
            await page.locator('[data-action="sound"]').click();await page.waitForTimeout(300);assert.ok(await page.evaluate(()=>sceneAudioProbe().every(p=>p.rms<.00001)),'Mute silences effects and ambience');await page.reload();await page.locator('.chapter-count').click();await page.waitForTimeout(200);assert.equal(await page.evaluate(()=>sceneAudioProbe().length),0,'Saved mute stays off after reload');await page.locator('[data-action="sound"]').click();await page.waitForTimeout(300);assert.ok(await page.evaluate(()=>sceneAudioProbe().find(p=>p.ambient).rms>.00001));
            await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});await page.waitForTimeout(120);assert.ok(await page.evaluate(()=>sceneAudioProbe().every(p=>p.state==='suspended')),'A hidden page stops sound');await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'));});await page.locator('.chapter-count').click();await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>sceneAudioProbe().find(p=>p.ambient).state),'running');
        }
        await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.locator('.scene-motes i').first().evaluate(e=>getComputedStyle(e).animationName),'none');assert.equal(await page.locator('.ambient-word-a').evaluate(e=>Number(getComputedStyle(e).opacity)),.45,'Reduced motion retains a readable scene cue');
        await page.locator('.topbar [data-action="reset"]').click();await page.locator('[data-action="confirm-reset"]').click();await page.waitForTimeout(250);if(available)assert.ok(await page.evaluate(()=>sceneAudioProbe().every(p=>p.rms<.00001)),'Reset stops scene ambience');
        report.checks.push({name,nativeAudioAvailable:available,signals,transitions:'ruins → cave → altar',motion:true,muteAndHidden:available,reducedMotion:true,actualIPhone:false});
    }catch(error){await page?.screenshot({path:`${output}/${name}-failure.png`}).catch(()=>{});report.failure=String(error);throw error;}
    finally{await browser.close();await fs.writeFile(output+'/report.json',JSON.stringify(report,null,2));}
}
assert.deepEqual(report.errors,[]);report.passed=true;await fs.writeFile(output+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
