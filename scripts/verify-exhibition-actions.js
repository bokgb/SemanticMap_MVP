import assert from 'node:assert/strict';
import {SCENES,SAMPLES,freshState,applyJudgment,assist} from '../exhibition-core.js';
import {candidateVerbs,validateActions,fallbackActions} from '../exhibition-actions.js';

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
for(const verbs of ['切る',['照らす'],['切る'],['調べる','調べる'],['調べる','こする','なぞる','押す'],['魔法をかける']])assert.throws(()=>validateActions({verbs},scissors,targetFor(scissors)));
const state={...freshState(),phase:'play',stage:0,prepared:3,bag:[{...cases[2],id:'weight',photo:SAMPLES[0].photo,kana:''}]};
const verdict={outcome:'partial',itemEffect:'keep',newName:'',toolUse:'ダンベルを重りにしてつるをずらした。',narrative:'石碑が見えた。',poco:'重さが役立ったね。'};
assert.ok(applyJudgment(state,{target:'vines',itemId:'weight',verb:'重りにする'},verdict,'ai'),'A generated action outside the former target list must work');
assert.equal(applyJudgment(state,{target:'vines',itemId:'weight',verb:'照らす'},verdict,'ai'),false);
assert.equal(state.progress[0],1);
const stuck={...freshState(),phase:'play',stage:0,prepared:3,shots:1};
assert.equal(assist(stuck,true),false);stuck.shots=0;assert.ok(assist(stuck,true));assert.equal(stuck.attempts[0],0);assert.equal(stuck.log.at(-1).outcome,'assist');

await import('./verify-exhibition-preload.js');
