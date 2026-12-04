import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium,webkit} from '@playwright/test';
import {SAVE_KEY,SCENES,SAMPLES,LEGACY_SAMPLES,freshState} from '../exhibition-core.js';
import {storyScene} from '../exhibition-story.js';
const base=process.env.TEST_ORIGIN||'http://127.0.0.1:8000',output=process.env.TEST_OUTPUT||'work/exhibition-story';await fs.mkdir(output,{recursive:true});
const engine=process.env.TEST_BROWSER==='webkit'?webkit:chromium;
const report={browser:engine.name(),playerOpening:[],scenes:[],results:[],errors:[],realAI:false},browser=await engine.launch(process.env.TEST_WEBKIT_EXECUTABLE?{executablePath:process.env.TEST_WEBKIT_EXECUTABLE}:{});
try{
    const page=await browser.newPage({locale:'ja-JP',reducedMotion:'reduce'});page.on('pageerror',e=>report.errors.push(e.message));
    let requests=0,outcome='partial',verbose=false;
    await page.route('**/api/gemini',route=>{
        requests++;const prompt=route.request().postDataJSON().contents[0].parts[0].text;
        if(!prompt.startsWith('Task: judge.'))return route.fulfill({status:503,body:'offline'});
        const narrative=verbose?'つるがぎしりと鳴り、石碑にかかった葉がゆっくりずれていく。ほこりの下に浅い文字の溝が現れ、きみはそこに印を見つけた。門はまだ動かないが、石碑の印を調べれば、開ける仕掛けがわかるかもしれない。':outcome==='failure'?'深くからんだつるは動かない。ダンベルは無事に手元に残った。':outcome==='success'?'つるが外れ、きみが取っ手を回すと石の門が開いた。':'ぎしり。つるがずれ、石碑の文字が現れた。門はまだ動かない。';
        return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({outcome,toolUse:'きみはダンベルを重りにしてつるを引っぱり、石碑の前からずらそうとした。',narrative,itemEffect:'keep',newName:''})}]}}]})});
    });
    const items=()=>SAMPLES.slice(0,3).map((item,i)=>({...item,id:'story-'+i,sample:true}));
    const seed=async state=>{await page.evaluate(({key,state})=>localStorage.setItem(key,JSON.stringify(state)),{key:SAVE_KEY,state});await page.reload();await page.locator('h1').waitFor();};
    const controls=async()=>assert.ok(await page.evaluate(()=>{const d=document.querySelector('#overlay'),h=d.querySelector('header').getBoundingClientRect(),f=d.querySelector('footer').getBoundingClientRect();return h.top>=0&&f.bottom<=innerHeight&&d.getBoundingClientRect().right<=innerWidth&&document.documentElement.scrollWidth<=innerWidth;}),'Narration scrolls while header and footer stay on screen');
    const close=()=>page.locator('#overlay-footer [data-action="close"]').click();
    await page.goto(base+'/exhibition.html');
    for(const [width,height] of [[320,568],[390,667],[390,844],[1440,900]]){
        await page.setViewportSize({width,height});await seed(freshState());
        assert.ok((await page.locator('.cover-title h1').innerText()).includes('きみ'));assert.equal(await page.locator('.cover-poco, .cover-photos, .viewfinder, .game-cover img').count(),0);
        assert.ok(await page.locator('.cover-start>.primary').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight));await page.screenshot({path:`${output}/player-cover-${width}.png`});
        const camp=await page.locator('.game-cover>.world-svg').evaluate(e=>({art:e.outerHTML,rect:JSON.stringify(e.getBoundingClientRect())}));
        await page.evaluate(()=>window.firstCampNode=document.querySelector('.camp-art'));await page.locator('[data-action="start"]').click();assert.equal(await page.locator('.camp-intro .narrator-label').innerText(),'語り手');assert.ok(await page.evaluate(()=>window.firstCampNode===document.querySelector('.camp-art')),'Opening keeps the cover camp mounted');
        assert.equal(await page.locator('[class*="poco"], .world-companion, [data-id="poco"]').count(),0);assert.ok(!/ポコ|Poco/.test(await page.locator('body').innerText()));
        assert.deepEqual(await page.locator('.game-cover>.world-svg').evaluate(e=>({art:e.outerHTML,rect:JSON.stringify(e.getBoundingClientRect())})),camp,'Starting must leave the camp and camera unchanged');
        await page.screenshot({path:`${output}/solo-opening-${width}.png`});
        await page.locator('[data-action="opening-back"]').click();assert.ok(await page.locator('.cover-title').isVisible());await page.locator('[data-action="start"]').click();await page.reload();assert.ok(await page.locator('.camp-intro').isVisible());
        for(let step=0;step<4;step++){
            const current=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),SAVE_KEY);assert.equal(current.openingStep,step);assert.equal(current.shots,3);assert.equal(current.prepared,0);assert.equal(await page.locator('.opening-line br').count(),2);assert.ok((await page.locator('.opening-line').innerText()).length<=65,'Three brief sentences form one readable beat');
            assert.equal(await page.locator('.camp-intro').getAttribute('data-typing'),'false','Reduced motion shows the whole beat immediately');
            assert.equal(await page.locator('.camp-cues[aria-hidden="true"]').count(),1);assert.equal(await page.locator('.camp-sfx').count(),3);
            const cue=page.locator(step===0?'.sfx-wind':step===2?'.sfx-magic':'.sfx-fire');assert.ok(await cue.isVisible());assert.ok(await cue.evaluate(e=>{const r=e.getBoundingClientRect(),panel=document.querySelector('.camp-intro').getBoundingClientRect();return r.top>55&&r.bottom<panel.top&&r.left>=0&&r.right<=innerWidth;}),'Sound words stay in the scene above the dialogue');
            assert.ok(await cue.evaluate(e=>e.getAnimations().length===0),'Reduced motion keeps sound words still');

            assert.equal(await page.locator('.wake-lids').count(),step===0?1:0,'The waking animation only belongs to the first beat');
            assert.deepEqual(await page.locator('.game-cover>.world-svg').evaluate(e=>({art:e.outerHTML,rect:JSON.stringify(e.getBoundingClientRect())})),camp);
            assert.ok(await page.evaluate(()=>{const fire=document.querySelector('.camp-fire').getBoundingClientRect(),tent=document.querySelector('.camp-tent').getBoundingClientRect(),panel=document.querySelector('.camp-intro').getBoundingClientRect();return fire.top>0&&fire.bottom<panel.top-5&&tent.bottom<panel.top-5&&panel.height<innerHeight*.4&&document.documentElement.scrollWidth<=innerWidth;}),'The larger dialogue leaves the entire campfire and tent visible');
            assert.ok(await page.locator('.camp-intro-controls').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight));await page.screenshot({path:output+'/grouped-'+step+'-'+width+'-'+height+'.png'});
            if(step===1&&width===390&&height===667){await page.reload();assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).openingStep,SAVE_KEY),step);}
            await page.evaluate(()=>{window.campBefore=document.querySelector('.camp-art');window.panelBefore=document.querySelector('.camp-intro');});
            await (step===0?page.locator('.opening-line'):page.locator('[data-action="opening-next"]')).click();
            if(step<3)assert.ok(await page.evaluate(()=>window.campBefore===document.querySelector('.camp-art')&&window.panelBefore===document.querySelector('.camp-intro')),'Turning a page reuses the camp and panel without restarting their animations');
        }
        assert.ok((await page.locator('.dock-heading').innerText()).includes('きみのもちもの'));
        assert.deepEqual(await page.locator('.prep-world>.world-svg').evaluate(e=>({art:e.outerHTML,rect:JSON.stringify(e.getBoundingClientRect())})),camp,'Preparation must keep the same camp and camera');
        assert.ok(await page.evaluate(()=>document.querySelector('.camp-fire').getBoundingClientRect().bottom<document.querySelector('.pack-dock').getBoundingClientRect().top-5),'Preparing tools must not cover the campfire');await page.screenshot({path:`${output}/camp-preparation-${width}-${height}.png`});
        assert.ok(!/ポコ|Poco/.test(await page.locator('body').innerText()));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        report.playerOpening.push({width,height,solo:true,campContinuous:true,storyBeats:4,previousNextClicks:12,nextClicks:4,fireVisibleInPreparation:true,backAndRestore:true});
    }
    // Old introduction steps remain valid; an old letter remains historical data.
    const legacy={...freshState(),openingStep:3};delete legacy.openingLine;await seed(legacy);await page.locator('[data-action="opening-next"]').click();assert.ok(await page.locator('.pack-dock').isVisible());
    const historical={...freshState(),phase:'reply',stage:2,prepared:3,bag:items(),cleared:[true,true,true],progress:[2,2,2],reply:'前の旅の手紙です。ポコより',replySource:'ai'};delete historical.replyAuthor;
    await seed(historical);assert.equal(await page.locator('h1').innerText(),'冒険、クリア！');assert.equal(await page.locator('.received').count(),0);assert.equal(await page.locator('body').getAttribute('data-phase'),'journal');
    await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'no-preference'});await seed({...freshState(),openingStep:0});
    await page.waitForTimeout(150);const letters=await page.locator('.opening-line .type-char').evaluateAll(elements=>({total:elements.length,visible:elements.filter(e=>Number(getComputedStyle(e).opacity)>.9).length}));assert.ok(letters.visible>0&&letters.visible<letters.total,'Letters appear gradually without moving the paragraph');assert.ok(await page.locator('.type-char').evaluateAll(elements=>elements.every(e=>e.getAnimations().length===0)),'Letters share one frame timeline instead of individual CSS animations');
    const beforeReveal=await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY);await page.locator('[data-action="opening-next"]').click();assert.equal(await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY),beforeReveal,'First tap reveals without advancing');assert.equal(await page.locator('.camp-intro').getAttribute('data-typing'),'false');
    await page.locator('[data-action="opening-next"]').click();assert.equal(await page.locator('.camp-intro').getAttribute('data-typing'),'true');await page.locator('.opening-line').click();assert.equal(await page.locator('.camp-intro').getAttribute('data-typing'),'false');assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).openingStep,SAVE_KEY),1);await page.locator('.opening-line').click();assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).openingStep,SAVE_KEY),2);assert.equal(await page.locator('.camp-intro').getAttribute('data-typing'),'true');
    await page.locator('[data-action="opening-back"]').click();assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).openingStep,SAVE_KEY),1);await page.locator('[data-action="opening-skip"]').click();await page.waitForTimeout(150);assert.equal(await page.locator('.type-char').count(),0);assert.ok(await page.locator('.pack-dock').isVisible());
    await seed({...freshState(),openingStep:2,openingLine:1});assert.equal(await page.locator('.opening-line br').count(),2,'An old sentence save resumes its complete story beat');await page.waitForFunction(()=>document.querySelector('.camp-intro')?.dataset.typing==='false',null,{timeout:6500});assert.equal(await page.locator('[data-action="opening-next"]').innerText(),'森の奥を見つめる');await page.locator('[data-action="opening-next"]').click();assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).openingStep,SAVE_KEY),3);assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).openingLine,SAVE_KEY),0);
    await page.locator('[data-action="reset"]').click();await page.locator('[data-action="confirm-reset"]').click();assert.ok(await page.locator('[data-action="start"]').isVisible());assert.equal(await page.locator('.type-char').count(),0);await page.emulateMedia({reducedMotion:'reduce'});
    report.typewriter={gradual:true,tapToReveal:true,backAndSkipCancel:true,naturalCompletion:true,reducedMotion:true};
    for(const [width,height] of [[320,568],[390,844],[768,1024],[1440,900]]){
        await page.setViewportSize({width,height});
        for(let stage=0;stage<3;stage++){
            const state={...freshState(),phase:stage===0?'prep':'play',stage:stage-1,prepared:3,shots:0,bag:items(),cleared:[0,1,2].map(i=>i<stage),progress:[0,1,2].map(i=>i<stage?2:0)};
            if(stage>0)state.log=[{stage:stage-1,word:stage===1?'ハサミ':'懐中電灯',target:stage===1?'つる':'暗い道',verb:stage===1?'切る':'照らす',outcome:'success',source:'test',effect:'keep',sentence:'きみは道をひらいた。',toolUse:stage===1?'きみはハサミの刃で、つるを切って取っ手を自由にした。':'きみは懐中電灯で暗い道の足元を照らした。',narrative:stage===1?'石の門が開いた。':'細い道を安全に通れるようになった。'}];
            await seed(state);if(stage===0)assert.ok(await page.evaluate(()=>document.querySelector('.camp-fire').getBoundingClientRect().bottom<document.querySelector('.pack-dock').getBoundingClientRect().top-5),'The fire stays visible with a packed bag too');await page.locator(`[data-action="${stage===0?'depart':'next'}"]`).click();assert.equal(await page.locator('#overlay[open]').count(),0,'A brief transition leaves the world visible');
            assert.equal(await page.locator('.photo-reward, .photo-lesson, [data-action="journey-camera"], .photo-nudge').count(),0,'Entering never promotes another photo');
            const entered=await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY);
            assert.equal(JSON.parse(entered).shots,1,'The normal stage credit is still awarded');
            if(stage>0){
                assert.equal(await page.locator('.journey-story').count(),1);assert.equal(await page.locator('.journey-action').innerText(),state.log.at(-1).toolUse);assert.ok((await page.locator('.journey-clear').innerText()).includes(SCENES[stage-1].title));
                assert.ok(await page.locator('.journey-controls').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight),'Transition buttons stay visible');await page.screenshot({path:output+'/journey-'+(stage+1)+'-'+width+'.png'});
                await page.locator('[data-action="journey-continue"]').click();
            }else assert.equal(await page.locator('.journey-story').count(),0,'The first departure opens the ruins directly');
            assert.equal(await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY),entered,'Continuing must not award or spend another shot');assert.equal(await page.locator('.journey-story').count(),0);
            if(width<780)assert.ok(await page.locator('.control-dock').evaluate(e=>e.getBoundingClientRect().height<190),'Idle exploration has no tall blank panel');
            const scene=storyScene(JSON.parse(entered),SCENES[stage],stage);assert.equal(await page.locator('.scene-problem').innerText(),scene.arrival);assert.ok(scene.arrival.length<=55);
            const saved=await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY);
            await page.locator('[data-action="photo-help"]').click();assert.ok((await page.locator('#overlay-body').innerText()).includes('残り1回'));assert.ok(await page.locator('#overlay [data-action="camera"]').isEnabled());await close();
            await page.screenshot({path:`${output}/explore-${stage+1}-${width}.png`});
            await page.waitForTimeout(300);const before=requests;
            for(const target of scene.targets){
                assert.equal(await page.locator('.target-discovery').count(),0);
                await page.locator(`[data-action="target"][data-id="${target.id}"]`).click();
                assert.equal(await page.locator('.target-discovery').innerText(),target.detail);assert.ok(target.detail.length<=45);
                assert.equal(await page.locator('#overlay[open]').count(),0);assert.equal(await page.locator('[data-action="verb"]').count(),0);assert.equal(await page.locator('.photo-nudge, #adventure .capture-row').count(),0,'Inspecting alone does not promote new tools');
                assert.ok(await page.locator('.scene-art').evaluate(e=>e.getBoundingClientRect().height>=innerHeight*.4));
                assert.ok(await page.locator('.help-row').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight),'Exploration controls stay in view');
                await page.screenshot({path:`${output}/discovery-${target.id}-${width}.png`});await page.locator('[data-action="rechoose"]').click();
            }
            assert.equal(requests,before,'Examining objects must not call AI');
            await page.locator('#adventure [data-action="scene"]').click();
            for(const text of [scene.lead,scene.obstacle,scene.clue])assert.ok((await page.locator('.scene-narration').innerText()).includes(text));
            await page.locator('#overlay-body').evaluate(e=>e.scrollTop=e.scrollHeight);await controls();await close();assert.equal(requests,before,'Rereading must not call AI');const reread=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),SAVE_KEY);assert.deepEqual({...reread,discoveries:[]},{...JSON.parse(saved),discoveries:[]});if(stage===1)assert.deepEqual([...reread.discoveries].sort(),['guardian','lantern']);
            if(stage===0&&width===390){
                await page.locator('[data-action="photo-help"]').click();await page.locator('#overlay [data-action="samples"]').click();await page.locator('[data-action="sample"][data-index="3"]').click();await page.locator('[data-action="store"]').click();
                const collected=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),SAVE_KEY);assert.equal(collected.shots,0);assert.equal(collected.bag.length,4);assert.equal(collected.bag.at(-1).word,SAMPLES[3].word);
                await page.locator('[data-action="photo-help"]').click();assert.ok(await page.locator('#overlay [data-action="camera"]').isDisabled());await close();
            }
            await page.reload();assert.equal(await page.locator('#overlay[open]').count(),0,'Reload preserves progress without forcing the arrival again');
            assert.equal(await page.locator('.journey-story').count(),0,'Reload must not replay the transition or award another photo');
            report.scenes.push({stage,width,height,directFirstArrival:stage===0,photoPromptDeferred:true,discoveries:SCENES[stage].targets.length,reopenWithoutRequest:true});
        }
    }
    const photo=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=240;canvas.height=180;const c=canvas.getContext('2d');c.fillStyle='#eee5c9';c.fillRect(0,0,240,180);c.fillStyle='#35483e';c.fillRect(50,80,140,20);c.fillRect(35,45,30,90);c.fillRect(175,45,30,90);return canvas.toDataURL('image/jpeg');});
    for(const [width,height] of [[320,568],[390,844]]){
        await page.setViewportSize({width,height});
        for(const [result,longResponse] of [['failure',false],['partial',false],['success',false],['partial',true]]){
            const animate=width===390&&result==='partial'&&!longResponse;await page.emulateMedia({reducedMotion:animate?'no-preference':'reduce'});
            outcome=result;verbose=longResponse;await seed({...freshState(),phase:'play',stage:0,prepared:3,shots:1,bag:[{id:'weight',word:'ダンベル',kana:'だんべる',traits:['重い','硬い','握れる'],photo}]});
            await page.locator('[data-action="target"][data-id="vines"]').click();await page.locator('[data-action="item"]').click();await page.locator(`[data-verb="${longResponse?'重りにする':'動かす'}"]`).click();await page.locator('[data-action="judge"]').click();await page.locator(`#overlay[data-outcome="${result}"]`).waitFor();
            assert.equal(await page.locator('#overlay .used-tool-copy>strong').innerText(),'ダンベル');assert.ok((await page.locator('.dm-narration').innerText()).includes('つる'));assert.equal(await page.locator('#overlay .poco-talk, #overlay .story-next').count(),0);assert.ok(!/ポコ|Poco/.test(await page.locator('body').innerText()));
            if(animate){assert.equal(await page.locator('#overlay').getAttribute('data-typing'),'true');const before=await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY);await page.locator('.result-story').click();assert.equal(await page.locator('#overlay').getAttribute('data-typing'),'false');assert.equal(await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY),before);}
            assert.ok(await page.locator('#overlay').evaluate(e=>e.getBoundingClientRect().height<=innerHeight*.55),'Result leaves the upper scene visible');
            assert.equal(await page.locator('.vines-moved').count(),result==='failure'?0:1,'Moving vines or using a weight must change the visible vines');
            if(!longResponse)assert.ok((await page.locator('.result-story').innerText()).length<=85);
            await page.locator('#overlay-body').evaluate(e=>e.scrollTop=e.scrollHeight);await controls();await page.locator('#overlay-body').evaluate(e=>e.scrollTop=0);await page.screenshot({path:`${output}/result-${result}${longResponse?'-long':''}-${width}.png`});await close();
            assert.equal(await page.locator('.photo-nudge').count(),result==='failure'?1:0,'Only a blocked attempt suggests another photo');
            if(result==='failure'&&width===390){const before=await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY),chooser=page.waitForEvent('filechooser');await page.locator('.photo-nudge [data-action="camera"]').click();await(await chooser).setFiles([]);assert.equal(await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY),before,'Cancelling a contextual photo keeps the credit and progress');await page.screenshot({path:output+'/blocked-'+width+'.png'});}
            if(result!=='success'){const saved=await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY),last=JSON.parse(saved).log.at(-1);await page.locator('[data-action="rechoose"]').click();await page.locator('[data-action="rechoose"]').click();assert.ok((await page.locator('.scene-problem').textContent()).includes(longResponse?'この場所に変化を残している':last.narrative));await page.locator('#adventure [data-action="scene"]').click();assert.ok((await page.locator('.scene-recap').innerText()).includes(last.narrative));await page.locator('.scene-memory summary').click();await page.locator('#overlay-body').evaluate(e=>e.scrollTop=e.scrollHeight);await controls();await close();assert.equal(await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY),saved);}
            report.results.push({outcome:result,width,height,longResponse});
        }
    }
    await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:667});
    for(const shots of [1,0]){
        await seed({...freshState(),phase:'play',stage:0,prepared:3,shots,bag:[{...LEGACY_SAMPLES[1],id:'bread',sample:true},{...LEGACY_SAMPLES[0],id:'pen',sample:true}]});
        assert.equal(await page.locator('.photo-nudge').count(),0);
        await page.locator('[data-action="target"][data-id="vines"]').click();assert.equal(await page.locator('.photo-nudge').count(),0);
        await page.locator('[data-action="item"][data-id="bread"]').click();assert.equal(await page.locator('[data-action="verb"]').count(),0);assert.equal(await page.locator('.photo-nudge').count(),0,'No shortcut invites another use before another photo');assert.ok(await page.locator('[data-action="custom"]').isVisible());
        await page.screenshot({path:output+'/unmatched-'+shots+'.png'});
        assert.ok(await page.locator('.help-row').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight));
        await page.locator('.tool-actions [data-action="rechoose"]').click();await page.locator('[data-action="target"][data-id="tablet"]').click();await page.locator('[data-action="item"][data-id="pen"]').click();
        assert.ok(await page.locator('[data-action="verb"]').count());assert.equal(await page.locator('.photo-nudge').count(),0,'A different usable plan hides the prompt');
        assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).shots,SAVE_KEY),shots);
    }
    report.contextualPhotoHint={freshArrival:false,failure:true,unmatchedTool:false,partial:false,success:false,noCredit:false,cancelPreservesState:true};
    await page.emulateMedia({reducedMotion:'no-preference'});await page.setViewportSize({width:390,height:667});
    await seed({...freshState(),phase:'prep',prepared:3,shots:0,bag:items()});await page.evaluate(()=>{const next=document.querySelector('[data-action="depart"]');next.click();next.click();});assert.ok(['preparing','leaving'].includes(await page.locator('#adventure').getAttribute('data-camera')));assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).shots,SAVE_KEY),0);
    await page.waitForFunction(()=>!document.querySelector('#adventure').dataset.camera&&!document.querySelector('#adventure').inert);const arrived=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),SAVE_KEY);assert.equal(arrived.stage,0);assert.equal(arrived.shots,1);assert.equal(await page.locator('.camera-transition').count(),0);
    await page.emulateMedia({reducedMotion:'reduce'});await seed({...freshState(),phase:'prep',prepared:3,shots:0,bag:items()});await page.locator('[data-action="depart"]').click();assert.equal(await page.locator('.camera-transition').count(),0);assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).shots,SAVE_KEY),1);report.camera={sameCampDOM:true,animatedEntry:true,rapidClicksCommitOnce:true,reducedMotionInstant:true,cleanup:true};
    await page.emulateMedia({reducedMotion:'no-preference'});await seed({...freshState(),phase:'prep',prepared:3,shots:0,bag:items()});await page.waitForTimeout(300);
    await page.evaluate(()=>{const animate=Element.prototype.animate;window.cameraFailureInjected=false;Element.prototype.animate=function(...args){if(this.classList.contains('camera-near')){window.cameraFailureInjected=true;throw Error('Simulated animation failure');}return animate.apply(this,args);};document.querySelector('[data-action="depart"]').click();});
    await page.waitForFunction(()=>!document.querySelector('#adventure').dataset.camera&&!document.querySelector('#adventure').inert);assert.equal(await page.evaluate(()=>window.cameraFailureInjected),true);const recovered=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),SAVE_KEY);assert.equal(recovered.phase,'play');assert.equal(recovered.stage,0);assert.equal(recovered.shots,1);assert.equal(await page.locator('.camera-transition').count(),0);assert.ok(await page.locator('[data-action="target"]').first().isVisible());report.camera.animationFailureRecovers=true;
    assert.deepEqual(report.errors,[]);report.passed=true;
}catch(error){report.passed=false;report.failure=error.message;process.exitCode=1;}
finally{await browser.close();await fs.writeFile(output+'/report.json',JSON.stringify(report,null,2));}
console.log(JSON.stringify(report,null,2));
