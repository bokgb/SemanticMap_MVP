// Story consequences come from committed actions, never from generated prose alone.
import {episodeFacts,episodeGoal} from './exhibition-episodes.js?v=combat36';
export const STORY_TAGS=['noise','rune','friend','rescued','bypass','cut','shift'];
export const STORY_VISUALS=['cut','shift','rune','knock','offer','light','shelter','mend','open','fail'];
export const DISCOVERIES=['guardian','lantern'];
export function storyEvent(stage,action,item,result,cleared){
    const verb=action.verb==='工夫する'?action.idea||'':action.verb,traits=item.word+' '+item.traits.join(' '),ok=result.outcome!=='failure',tags=[];
    const cutting=/切る|切り|切断/.test(verb)&&/ハサミ|はさみ|鋏|剪刀|ナイフ|カッター|刃/.test(traits);
    const striking=/たたく|叩く|打つ|ぶつけ/.test(verb)&&/硬い|固い|金属|重い|ダンベル|ハサミ|ペン/.test(traits);
    if(result.worldChange!==undefined){
        const change=result.worldChange;
        if(stage===0&&striking&&['gate','tablet'].includes(action.target)||change==='enter-force')tags.push('noise');
        if(change==='rune-read')tags.push('rune');
        if(stage===0&&action.target==='vines'&&change!=='none')tags.push(cutting?'cut':'shift');
        if(change==='escort-light')tags.push('friend','rescued');
        if(change==='leave-guardian')tags.push('bypass');
        if(stage===1&&action.target==='monster'&&verb==='戦う')return {storyTags:tags,visual:ok?'knock':'fail',consequence:''};
        const visual=change==='rune-read'?'rune':stage===0&&action.target==='vines'&&change!=='none'?(cutting?'cut':'shift'):change==='gate-unlatched'?'shift':change.startsWith('enter-')?'open':change==='guardian-calm'?'offer':['lantern-sheltered','escort-light'].includes(change)?'shelter':change==='leave-guardian'?(action.target==='monster'?'offer':'light'):change==='path-found'?'light':change==='path-secured'?'mend':change==='wind-blocked'?'mend':change==='exit-mark-found'||change==='exit-aligned'?'rune':change==='light-connected'?'light':change==='spirit-guidance'?'offer':ok?'mend':'fail';
        return {storyTags:tags,visual,consequence:change==='rune-read'?'下の印は「取っ手を左へ」。この手順で門を開けられる。':''};
    }
    let visual=ok?'mend':'fail',consequence='';
    if(stage===0){
        if(striking&&['gate','tablet'].includes(action.target)){tags.push('noise');visual=ok?'knock':'fail';consequence='ゴン……。洞窟の方から、何かが動く音が返った。';}
        if(ok&&action.target==='tablet'&&/調べる|なぞる|こする|書く|照らす/.test(verb)){tags.push('rune');visual='rune';consequence=cleared?'下の印は「取っ手を左へ」。仕掛けが動き、門が静かに開いた。':'下の印は「取っ手を左へ」。つるを切らずに、門を開けられそうだ。';}
        if(ok&&action.target==='vines'){if(cutting){tags.push('cut');visual='cut';consequence='サクッ。つるが落ち、門の奥の小さな声が聞こえた。';}else{tags.push('shift');visual='shift';}}
    }
    if(stage===1&&ok){
        if(action.target==='monster'&&/渡す|見せる|楽しませる/.test(verb)){tags.push('friend');visual='offer';consequence='スライムが警戒を解いた。「灯を守ってくれて、ありがとう」';}
        if(action.target==='glow'){const shelter=/包む|結ぶ|支える|直す|ふさ|塞|防ぐ|覆/.test(verb);visual=shelter?'shelter':'light';if(shelter)tags.push('friend');if(cleared&&shelter){tags.push('rescued');consequence='風が止まり、小さな精霊が顔を上げた。「いっしょに、出口へ」';}}
        if(action.target==='darkness'){visual='light';if(cleared){tags.push('bypass');consequence='岩のすき間に、足跡のない横道を見つけた。';}}
    }
    if(stage===2&&ok)visual=/照らす/.test(verb)?'light':/包む|結ぶ/.test(verb)?'shelter':'mend';
    return {storyTags:[...new Set(tags)],visual,consequence};
}
export function storyFacts(state){
    const tags=new Set(state.log.flatMap(l=>l.storyTags||[]));
    // Older exhibition saves remain usable and can carry their real discoveries forward.
    for(const l of state.log){
        if(l.worldChange!==undefined)continue;
        if(l.stage===0&&['石の門','石碑'].includes(l.target)&&l.verb==='たたく')tags.add('noise');
        if(l.outcome==='failure'||l.outcome==='assist')continue;
        if(l.stage===0&&l.target==='石碑'&&/調べる|なぞる|こする|書く|照らす/.test(l.verb))tags.add('rune');
        if(l.stage===0&&l.target==='つる'&&l.verb==='切る')tags.add('cut');
        if(l.stage===1&&['魔物','スライム'].includes(l.target)&&/渡す|見せる|楽しませる/.test(l.verb))tags.add('friend');
        if(l.stage===1&&l.target==='暗い道')tags.add('bypass');
    }
    return {noisy:tags.has('noise'),rune:tags.has('rune'),friend:tags.has('friend'),rescued:tags.has('rescued'),bypass:tags.has('bypass'),cut:tags.has('cut'),shift:tags.has('shift'),discovered:(state.discoveries||[]).includes('lantern'),...episodeFacts(state)};
}
export function storyScene(state,base,stage=state.stage){
    if(!base)return base;const f=storyFacts(state),scene={...base,targets:base.targets.map(t=>({...t}))},goal=episodeGoal(state,stage);
    scene.goalLabel=goal.label;scene.goal=goal.label;scene.nextGoal=goal.next;scene.hint=goal.next;
    if(stage===0&&f.rune){scene.arrival='石碑の下には「取っ手を左へ」。門を開ける方法がわかった。';scene.targets.find(t=>t.id==='tablet').detail='下の印は「取っ手を左へ」。もう読めた。この手順で門を開けられる。';scene.targets.find(t=>t.id==='gate').detail='取っ手を左へ回せば開く。道具でつるをどかして進む方法もある。';}
    if(stage===0&&f.gateReady){if(!f.rune)scene.targets.find(t=>t.id==='gate').detail='取っ手に手が届く。このまま門を開けて進める。';scene.obstacle='取っ手に手が届く。門を開けて進めそうだ。';if(f.cut)scene.targets.find(t=>t.id==='vines').detail='切ったつるは地面に落ちている。取っ手は使える。';}
    if(stage===1){
        scene.arrival=f.noisy?'大きな音にスライムが振り向いた。後ろに、守っている小さな灯が見える。':'スライムが、小さな灯をかばって道をふさいでいる。';
        scene.lead='洞窟を抜ければ、森の奥へ進める。スライムのそばには小さな灯、横には暗い道がある。';
        scene.targets.find(t=>t.id==='monster').detail='「灯を置いていけないんだ」。道具で安心させたり、気を引いたりすれば、通れそうだ。';
        if(f.sheltered)scene.targets.find(t=>t.id==='glow').detail='灯は守れた。スライムの案内で、このまま先へ進める。';
        if(f.path)scene.targets.find(t=>t.id==='darkness').detail='横道は見つかった。この道を通って、洞窟の先へ進める。';
        if(f.calm)scene.targets.find(t=>t.id==='monster').detail='スライムは安心したようだ。「向こうへ行くなら、こっちだよ」';
    }
    if(stage===2){
        scene.arrival=f.rescued?'守った小さな精霊も、きみのそばにいる。祭壇の向こうが、森の出口だ。':'精霊が、消えかけた祭壇の灯を見つめている。この先に帰り道があるらしい。';
        scene.targets.find(t=>t.id==='memory').detail=f.rune?'石碑で覚えた左向きの印が、この輪にもある。同じ手順が使えそうだ。':'ここまで使った写真の道具を見せて、精霊に旅のことを伝えられそうだ。';
        if(f.windBlocked)scene.targets.find(t=>t.id==='altar').detail='風よけは直った。残った火種を灯につなげれば、帰り道がひらく。';
        else if(f.markFound)scene.targets.find(t=>t.id==='altar').detail='出口の印は左向き。輪を合わせれば、風よけを直さずに道がひらく。';
    }
    return scene;
}
export function storyOptions(state){
    if(state.phase!=='play'||state.cleared[state.stage])return [];
    const f=storyFacts(state),options=[];
    if(state.stage===0&&f.gateReady){
        options.push({id:f.rune?'ruin-mechanism':'turn-handle',label:f.rune?'石碑の通りに、取っ手を左へ回す':'取っ手を回し、そっと開ける',detail:'わかった手順で、門の向こうへ。',word:f.rune?'石碑で覚えた印':'空いた取っ手',verb:'門をそっと開ける',worldChange:'enter-quiet',visual:'open',toolUse:'きみは取っ手を左へ回し、石の門を静かに開けた。',narrative:'ギイ……。門の向こうに道が続いている。きみの工夫で、森の奥へ進める。'});
        options.push({id:'force-gate',label:'門を一気に押し開ける',detail:'音は響くが、通り道はひらく。',word:'空いた取っ手',verb:'門を一気に開ける',worldChange:'enter-force',visual:'knock',toolUse:'きみは取っ手をつかみ、石の門を一気に押し開けた。',narrative:'ゴン！ 音が森に響いた。それでも、門の向こうへ続く道はひらいた。'});return options;
    }
    if(state.stage===1){
        if(f.sheltered)options.push({id:'ask-guardian',label:'守った灯と一緒に進む',detail:'スライムが、出口まで案内してくれる。',word:'守った灯',verb:'灯を守って洞窟を抜ける',worldChange:'escort-light',visual:'shelter',toolUse:'きみは守った灯を囲み、スライムの案内で洞窟を抜けた。',narrative:'小さな精霊が顔を上げた。「助けてくれて、ありがとう」'});
        else if(f.calm)options.push({id:'ask-guardian',label:'教えてもらった道を進む',detail:'安心したスライムが、道をあけてくれる。',word:'スライムの道案内',verb:'教わった道を進む',worldChange:'leave-guardian',visual:'offer',toolUse:'きみは安心したスライムに道をあけてもらい、洞窟を抜けた。',narrative:'「祭壇は向こうだよ」。スライムは灯のそばから、きみを見送った。'});
        if(f.path)options.push({id:'take-sidepath',label:'見つけた横道を進む',detail:'灯と守り手は、洞窟に残る。',word:'見つけた横道',verb:'横道を進む',worldChange:'leave-guardian',visual:'light',toolUse:'きみは道具で見つけた横道を通り、洞窟を抜けた。',narrative:'道の先に、森の光。自分で見つけた道が、きみを先へ運んだ。'});return options;
    }
    if(state.stage!==2)return options;
    if(f.rescued)options.push({id:'shared-light',label:'守った友だちの灯を、祭壇へ',detail:'洞窟での工夫が、帰り道をひらく。',word:'友だちの灯',verb:'灯を分けてもらう',worldChange:'light-connected',visual:'light',toolUse:'きみは洞窟で守った友だちに、祭壇の灯をつけてもらった。',narrative:'ぽっ。あのとき守った灯が、帰り道を照らした。精霊が森のしるしを手渡す。'});
    if(f.windBlocked)options.push({id:'connect-ember',label:'守った火種を、灯につなぐ',detail:'輪の仕掛けを直さなくても、帰り道がひらく。',word:'守った火種',verb:'火種をつなぐ',worldChange:'light-connected',visual:'light',toolUse:'きみは風の止まった祭壇で、残った火種を灯につないだ。',narrative:'ぽっ。灯が戻り、森の出口へ光が伸びた。精霊が森のしるしを手渡す。'});
    if(f.markFound||f.rune)options.push({id:f.markFound?'align-exit':'remembered-rune',label:f.markFound?'出口の印に、輪を合わせる':'石碑で覚えた向きに、輪を回す',detail:'火をつける方法とは、別の帰り道。',word:f.markFound?'見つけた出口の印':'石碑で覚えた印',verb:'印の向きに輪を回す',worldChange:'exit-aligned',visual:'rune',toolUse:'きみは左向きの印に輪を合わせ、出口の仕掛けを動かした。',narrative:'カチリ。輪が光り、帰り道が現れた。精霊が森のしるしを手渡す。'});
    return options;
}
export function storyEnding(state){
    const f=storyFacts(state);
    const usedRune=state.log.some(l=>l.stage===2&&l.source==='story'&&l.verb==='印の向きを確かめる');
    return f.rescued?'肩の小さな精霊と、出口へ。助けた灯が、きみの帰り道を照らした。':f.friend?'スライムが手を振っている。きみは森に、小さな友だちを残して帰った。':usedRune?'覚えていた印が、帰り道をひらいた。きみは森の秘密をひとつ持ち帰った。':f.rune?'身近な道具で帰り道をひらき、石碑で知った森の秘密も持ち帰った。':'身近な道具で、きみは自分の帰り道をひらいた。森のしるしが、手の中で光っている。';
}

export function storyReward(state){
    const f=storyFacts(state);
    return {name:'森のしるし',title:f.rescued?'灯を守る冒険者':f.bypass?'道を見つける冒険者':f.rune?'ひらめきの冒険者':'道をひらく冒険者',
        tools:[...new Set(state.log.filter(l=>l.source!=='story'&&!['failure','assist'].includes(l.outcome)).map(l=>l.word))].slice(0,4)};
}
