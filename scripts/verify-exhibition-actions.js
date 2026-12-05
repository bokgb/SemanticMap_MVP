import assert from 'node:assert/strict';
import * as rules from '../exhibition-core.js';
import {SCENES,SAMPLES,LEGACY_SAMPLES,freshState,restoreState,applyJudgment,enterStage} from '../exhibition-core.js';
import {candidateVerbs,validateActions,fallbackActions,CUSTOM_VERB,validCustomIdea,availableActions} from '../exhibition-actions.js';

const cases=[
    {id:'scissors-vines',word:'ハサミ',traits:['刃がある','金属','切れる'],target:'vines',verbs:['切る','動かす'],required:['切る']},
    {id:'scissors-tablet',word:'ハサミ',traits:['刃がある','金属','光を反射する'],target:'tablet',verbs:['なぞる','こする'],forbidden:['切る','照らす']},
    {id:'weight-vines',word:'ダンベル',traits:['重い','硬い','握れる'],target:'vines',verbs:['重りにする','動かす','押す'],required:['重りにする','動かす'],forbidden:['照らす','切る']},
    {id:'bread-vines',word:'パン',traits:['食べられる','やわらかい'],target:'vines',verbs:[],forbidden:['切る','照らす','書く'],empty:true},
    {id:'pen-tablet',word:'ペン',traits:['書ける','細い','硬い'],target:'tablet',verbs:['なぞる','調べる'],required:['なぞる','調べる','書く']},
    {id:'light-tablet',word:'懐中電灯',traits:['光を出す','硬い'],target:'tablet',verbs:['照らす','調べる'],required:['照らす']},
    {id:'bread-monster',word:'パン',traits:['食べられる','やわらかい'],stage:1,target:'monster',verbs:['渡す','見せる'],required:['渡す']}
];
const targetFor=test=>SCENES[test.stage||0].targets.find(t=>t.id===test.target);
for(const test of cases){
    const allowed=candidateVerbs(test,targetFor(test));
    for(const verb of test.forbidden||[])assert.ok(!allowed.includes(verb),test.id+' must exclude '+verb);
    validateActions({verbs:test.verbs},test,targetFor(test));
    validateActions({verbs:fallbackActions(test,targetFor(test))},test,targetFor(test));
}
const scissors=cases[1];
for(const verbs of ['切る',['照らす'],['切る'],['調べる','調べる'],['調べる','動かす','こする','なぞる','押す','たたく'],['魔法をかける']])assert.throws(()=>validateActions({verbs},scissors,targetFor(scissors)));
const five=['調べる','こする','なぞる','押す','たたく'];
assert.deepEqual(validateActions({verbs:five},scissors,targetFor(scissors)),five);
assert.equal(availableActions({verbs:five},scissors,targetFor(scissors)).verbs.length,5);
assert.deepEqual(availableActions({verbs:[]},cases[3],targetFor(cases[3])).verbs,[],'Do not pad an unsuitable pair to five');
const state={...freshState(),phase:'play',stage:0,prepared:3,bag:[{...cases[2],id:'weight',photo:SAMPLES[0].photo,kana:''}]};
const verdict={outcome:'partial',itemEffect:'keep',newName:'',toolUse:'ダンベルを重りにしてつるをずらした。',narrative:'石碑が見えた。'};
assert.ok(applyJudgment(state,{target:'vines',itemId:'weight',verb:'重りにする'},verdict,'ai'),'A generated action outside the former target list must work');
assert.equal(applyJudgment(state,{target:'vines',itemId:'weight',verb:'照らす'},verdict,'ai'),false);
assert.equal(state.progress[0],1);
const stuck={...freshState(),phase:'play',stage:0,prepared:3,shots:1};
assert.equal(rules.assist,undefined,'The old core skip function is removed');assert.equal(enterStage(stuck),false);stuck.shots=0;stuck.attempts[0]=3;assert.equal(enterStage(stuck),false);assert.equal(stuck.cleared[0],false);assert.equal(stuck.log.length,0);
const legacy={...stuck,progress:[2,0,0],cleared:[true,false,false],log:[{stage:0,word:'別の道',target:SCENES[0].title,verb:'探す',sentence:'きみは別の道を選んだ。',narrative:'道が見つかった。',outcome:'assist',source:'assist',effect:'keep'}]};assert.ok(restoreState(JSON.stringify(legacy)),'Historical skip records remain readable without re-enabling the feature');

// New kits add physically different routes while historical sample saves still restore.
assert.deepEqual(SAMPLES.slice(0,3).map(i=>i.word),['ハサミ','ロープ','懐中電灯']);
for(const old of LEGACY_SAMPLES){const saved={...freshState(),phase:'prep',prepared:1,shots:2,bag:[{...old,id:'legacy',sample:true}]};assert.ok(restoreState(JSON.stringify(saved)));}
const cloth=SAMPLES.find(i=>i.word==='ハンカチ'),rope=SAMPLES.find(i=>i.word==='ロープ'),weight=cases[2];
assert.ok(fallbackActions(cloth,{id:'tablet'}).includes('こする'));assert.ok(fallbackActions(rope,{id:'vines'}).includes('結ぶ'));assert.ok(fallbackActions(weight,{id:'tablet'}).includes('たたく'));
for(const item of SAMPLES){assert.ok(fallbackActions(item,{id:'memory'}).includes('伝える'));assert.ok(SCENES.some(scene=>scene.targets.some(target=>fallbackActions(item,target).length)));}
assert.deepEqual(availableActions({verbs:[]},weight,{id:'tablet'}).verbs,['たたく','こする']);
assert.equal(validCustomIdea('   '),false);assert.equal(validCustomIdea('あ'.repeat(61)),false);
const customState={...freshState(),phase:'play',stage:0,prepared:3,shots:1,bag:[{...cases[3],id:'bread',photo:LEGACY_SAMPLES[1].photo,kana:'ぱん'}]};
const customAction={target:'vines',itemId:'bread',verb:CUSTOM_VERB,idea:'つるにパンを押し当ててみる'};
assert.equal(applyJudgment(customState,{...customAction,idea:''},verdict,'ai'),false);
assert.equal(applyJudgment(customState,{...customAction,target:'missing'},verdict,'ai'),false);
const failure={...verdict,outcome:'failure',itemEffect:'consume',toolUse:'きみはパンをつるに押し当てたが、押しのけられなかった。',narrative:'やわらかいパンはつぶれ、つるは動かなかった。'};
assert.ok(applyJudgment(customState,customAction,failure,'ai'));assert.equal(customState.bag.length,1);assert.equal(customState.progress[0],0);assert.equal(customState.shots,1);assert.equal(customState.log.at(-1).verb,customAction.idea);assert.ok(restoreState(JSON.stringify(customState)));
await import('./verify-exhibition-preload.js');
