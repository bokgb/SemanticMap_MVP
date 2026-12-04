// Story consequences come from committed actions, never from generated prose alone.
import {episodeFacts,episodeGoal} from './exhibition-episodes.js?v=glimpse30';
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
        if(change==='gate-ready'&&action.target==='vines')tags.push(cutting?'cut':'shift');
        if(change==='escort-light')tags.push('friend','rescued');
        if(change==='leave-guardian')tags.push('bypass');
        const visual=change==='rune-read'?'rune':change==='gate-ready'&&action.target==='vines'?(cutting?'cut':'shift'):change.startsWith('enter-')?'open':change==='guardian-calm'?'offer':change==='lantern-sheltered'?'shelter':change==='path-found'?'light':change==='wind-blocked'?'mend':change==='exit-mark-found'?'rune':ok?'mend':'fail';
        return {storyTags:tags,visual,consequence:change==='rune-read'?'下の印は「取っ手を左へ」。門のすき間に、灯をかばうスライムが見える。':''};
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
    if(!base)return base;const facts=storyFacts(state),scene={...base,targets:base.targets.map(t=>({...t}))};
    if(stage===0&&facts.rune){
        scene.arrival='石碑の下の印は「取っ手を左へ」。覚えた手順で、門を静かに開けられる。';
        scene.obstacle='押すと動かない門も、取っ手を左へ回せば留め具が外れる。つるを切らなくても通れそうだ。';
        scene.clue='上の警告は「大きな音に注意」。下の印は「取っ手を左へ」。門にも同じ印がある。';
        scene.hint='石碑で読んだ通り、取っ手を左へ回してみよう。';
        scene.targets.find(t=>t.id==='tablet').detail='下の印は「取っ手を左へ」。もう読めた。門を開ける手順と、この印を覚えた。';
        scene.targets.find(t=>t.id==='gate').detail='石碑と同じ印がある。取っ手を左へ回せば、留め具を外せる。';
    }
    if(stage===1){
        scene.arrival=facts.noisy?'ゴン！ 岩の音に、スライムが身を固くした。背中に小さな灯が見える。':'「しーっ」。スライムが、背中の小さな灯をかばっている。';
        scene.lead=facts.noisy?'遺跡で鳴った音が、洞窟まで響いていた。スライムが身を固くして入口を守っている。':'足音をひそめて洞窟へ入る。スライムはきみに気づかず、小さな灯を見つめている。';
        scene.targets.find(t=>t.id==='monster').detail=facts.noisy?'「びっくりした……大きな音はやめて。あの子の灯が消えちゃう」':'「あの子のランタンが割れちゃった。風が入ると、灯が消えるんだ」';
        if(facts.discovered)scene.arrival='割れたランタンの中で、小さな精霊が震えている。風を防げそうなものは？';
    }
    if(stage===2){
        scene.arrival=facts.rescued?'助けた小さな精霊が、きみの肩に止まる。祭壇の灯は、まだ消えたままだ。':facts.friend?'後ろから、ぺたぺた。スライムが、小さな灯を運んできた。':'祭壇の灯が消えている。出口の印も、暗くて見えない。';
        scene.clue=facts.friend?'洞窟の友だちが灯を運んできた。風よけを直すか、その灯を分けてもらえそうだ。':facts.rune?'祭壇の輪に、遺跡の石碑と同じ印がある。覚えた形が役立ちそうだ。':base.clue;
        scene.targets.find(t=>t.id==='memory').detail=facts.rune?'石碑で見つけた印と、祭壇の輪の形が同じだ。':facts.friend?'洞窟で手を貸した相手が、今はきみのそばにいる。':'ここまで、道具をどう使ってきただろう。祭壇にも生かせる工夫は？';
    }
    const objective=episodeGoal(state,stage);scene.goalLabel=objective.label;scene.goal=objective.label;scene.nextGoal=objective.next;
    if(stage===0&&facts.gateReady){
        scene.arrival=objective.next;scene.obstacle='取っ手に手が届く。門のすき間でスライムが灯をかばっている。風を入れずに進めるだろうか。';scene.hint=objective.next;
        scene.targets.find(t=>t.id==='gate').detail='門のすき間にスライムと小さな灯。勢いよく開けると、灯に風が当たりそうだ。';
        if(facts.cut)scene.targets.find(t=>t.id==='vines').detail='切ったつるは地面に落ちている。門の取っ手は、もう使える。';
    }
    if(stage===1){
        scene.goal=objective.label;scene.hint=objective.next;
        if(facts.calm){scene.arrival=objective.next;scene.targets.find(t=>t.id==='monster').detail='「一緒なら、風をよけて運べるかも」。スライムが灯のそばをあけた。';}
        if(facts.sheltered){scene.arrival=objective.next;scene.targets.find(t=>t.id==='glow').detail='割れ目はふさがり、灯が落ち着いている。先へ運ぶ方法を選ぼう。';}
        if(facts.path)scene.targets.find(t=>t.id==='darkness').detail='横道の足場は、もう見つけた。ここを進めば、灯を守る相手とは別れる。';
        scene.obstacle=facts.force&&!facts.calm?'大きな音にスライムが警戒している。近づくには安心させる必要がある。横道なら避けられるかもしれない。':facts.sheltered?'灯は守れたが、出口まで風が吹いている。一緒に運ぶか、別の道を選ぼう。':facts.calm?'近づけるようになった。割れ目をふさぐか、スライムと灯を囲んで運べそうだ。':base.obstacle;
    }
    if(stage===2){
        scene.hint=objective.next;
        if(facts.windBlocked&&!facts.markFound){scene.arrival=objective.next;scene.obstacle='風よけは直った。赤い火種を、祭壇の灯につなごう。';scene.targets.find(t=>t.id==='altar').detail='留め具はしっかり留まっている。くぼみには赤い火種。灯につなげられそうだ。';}
        else if(facts.markFound){scene.arrival=objective.next;scene.obstacle='出口の印は見つかった。祭壇の輪を、その形に合わせよう。';scene.targets.find(t=>t.id==='altar').detail='輪の内側に、出口の印が見えている。もう光を当て直す必要はない。';}
    }
    return scene;
}
export function storyOptions(state){
    if(state.phase!=='play'||state.cleared[state.stage])return [];
    const f=storyFacts(state),options=[];
    if(state.stage===0&&f.gateReady){
        options.push({id:f.rune?'ruin-mechanism':'turn-handle',label:'灯に風を当てず、そっと開ける',detail:'声の主を驚かせないように進む。',word:f.rune?'石碑で覚えた印':'空いた取っ手',verb:'門をそっと開ける',worldChange:'enter-quiet',visual:'open',toolUse:f.rune?'きみは石碑の印の通りに取っ手を回し、門を細く開けた。':'きみは空いた取っ手を回し、体で風をよけながら門を開けた。',narrative:'すう……。風をさえぎって門を抜ける。スライムがほっとして、小さな灯を抱え直した。'});
        options.push({id:'force-gate',label:'一気に開ける（音と風）',detail:'急げるけれど、大きな音と風が出そうだ。',word:'空いた取っ手',verb:'門を一気に開ける',worldChange:'enter-force',visual:'knock',toolUse:'きみは取っ手をつかみ、石の門を一気に押し開けた。',narrative:'ゴン！ 風が吹き込み、スライムが「灯が！」と叫んだ。入口に立ちはだかり、こちらを警戒している。'});
        return options;
    }
    if(state.stage===1){
        if(f.sheltered||f.calm)options.push({id:'ask-guardian',label:'スライムと灯を守って進む',detail:f.sheltered?'守った灯を、今度は先へ運ぼう。':'ふたりで風をよけ、壁ぎわを進む。',word:'スライムの協力',verb:'灯を守って洞窟を抜ける',worldChange:'escort-light',visual:'shelter',toolUse:'きみはスライムと灯を囲み、風の弱い壁ぎわを選んで進んだ。',narrative:'灯は消えずに洞窟を抜けた。小さな精霊が顔を上げる。「帰り道は、祭壇の先だよ」'});
        if((f.sheltered||f.calm)&&!f.path)options.push({id:'leave-with-directions',label:'道だけ聞き、ひとりで進む',detail:'灯と守り手は、洞窟に残る。',word:'スライムが教えた道',verb:'教わった道をひとりで進む',worldChange:'leave-guardian',visual:'offer',toolUse:'きみはスライムに安全な足場を教わり、ひとりで洞窟を抜けた。',narrative:'「次は祭壇だよ」。声を背に、きみは森へ。灯とその守り手は洞窟に残った。'});
        if(f.path)options.push({id:'take-sidepath',label:'横道を選び、ひとりで進む',detail:'守衛と灯は、この洞窟に残る。',word:'見つけた横道',verb:'足場を選んで進む',worldChange:'leave-guardian',visual:'light',toolUse:'きみは見つけた足場を一歩ずつ確かめ、横道を通った。',narrative:'足音の先に森の光。スライムは灯のそばに残った。ここから先は、自分の工夫が頼りだ。'});
        return options;
    }
    if(state.stage!==2)return options;
    if(f.windBlocked&&!f.markFound){
        if(f.friend)options.push({id:'shared-light',label:'助けた友だちと、灯をつなぐ',detail:'洞窟で守った灯が、帰り道をひらく。',word:'友だちの灯',verb:'灯を分けてもらう',worldChange:'light-connected',visual:'light',toolUse:'きみは洞窟で守った友だちの灯を、風の止まった祭壇に移した。',narrative:'ぽっ。あのとき守った灯が、森の出口を照らした。精霊がきみに森のしるしを渡す。'});
        options.push({id:'connect-ember',label:'残った火種を、灯につなぐ',detail:'直した風よけが、火を守ってくれる。',word:'守った火種',verb:'火種をつなぐ',worldChange:'light-connected',visual:'light',toolUse:'きみは直した風よけの中で、赤い火種を祭壇の灯につないだ。',narrative:'ふわっ。火がつながり、森に帰り道が伸びた。精霊がきみに森のしるしを手渡す。'});
    }else if(f.markFound)options.push({id:'align-exit',label:'見えた出口の印に、輪を合わせる',detail:'写真で見つけた形を、今こそ使おう。',word:'見つけた出口の印',verb:'出口の印を合わせる',worldChange:'exit-aligned',visual:'rune',toolUse:'きみは写真で見つけた出口の印に、祭壇の輪をゆっくり合わせた。',narrative:'カチリ。輪が光り、帰り道が現れた。精霊がきみに森のしるしをのせる。'});
    else if(f.rune)options.push({id:'remembered-rune',label:'石碑で覚えた印で、風よけを閉じる',detail:'遺跡の発見が、ここでも役立つ。',word:'石碑で覚えた印',verb:'印を合わせる',worldChange:'wind-blocked',visual:'mend',toolUse:'きみは遺跡で覚えた印に輪を合わせ、祭壇の風よけを閉じた。',narrative:'カチリ。風が止まり、火種が赤くなった。あとは、この火を灯につなげばいい。'});
    return options;
}
export function storyEnding(state){
    const f=storyFacts(state);
    const usedRune=state.log.some(l=>l.stage===2&&l.source==='story'&&l.verb==='印を合わせる');
    return f.rescued?'肩の小さな精霊と、出口へ。助けた灯が、きみの帰り道を照らした。':f.friend?'スライムが手を振っている。きみは森に、小さな友だちを残して帰った。':usedRune?'覚えていた印が、帰り道をひらいた。きみは森の秘密をひとつ持ち帰った。':f.rune?'身近な道具で帰り道をひらき、石碑で知った森の秘密も持ち帰った。':'身近な道具で、きみは自分の帰り道をひらいた。森のしるしが、手の中で光っている。';
}
