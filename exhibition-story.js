// Story consequences come from committed actions, never from generated prose alone.
export const STORY_TAGS=['noise','rune','friend','rescued','bypass','cut','shift'];
export const STORY_VISUALS=['cut','shift','rune','knock','offer','light','shelter','mend','open','fail'];
export const DISCOVERIES=['guardian','lantern'];
export function storyEvent(stage,action,item,result,cleared){
    const verb=action.verb==='工夫する'?action.idea||'':action.verb,traits=item.word+' '+item.traits.join(' '),ok=result.outcome!=='failure',tags=[];
    const cutting=/切る|切り|切断/.test(verb)&&/ハサミ|はさみ|鋏|剪刀|ナイフ|カッター|刃/.test(traits);
    const striking=/たたく|叩く|打つ|ぶつけ/.test(verb)&&/硬い|固い|金属|重い|ダンベル|ハサミ|ペン/.test(traits);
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
        if(l.stage===0&&['石の門','石碑'].includes(l.target)&&l.verb==='たたく')tags.add('noise');
        if(l.outcome==='failure'||l.outcome==='assist')continue;
        if(l.stage===0&&l.target==='石碑'&&/調べる|なぞる|こする|書く|照らす/.test(l.verb))tags.add('rune');
        if(l.stage===0&&l.target==='つる'&&l.verb==='切る')tags.add('cut');
        if(l.stage===1&&['魔物','スライム'].includes(l.target)&&/渡す|見せる|楽しませる/.test(l.verb))tags.add('friend');
        if(l.stage===1&&l.target==='暗い道')tags.add('bypass');
    }
    return {noisy:tags.has('noise'),rune:tags.has('rune'),friend:tags.has('friend'),rescued:tags.has('rescued'),bypass:tags.has('bypass'),cut:tags.has('cut'),shift:tags.has('shift'),discovered:(state.discoveries||[]).includes('lantern')};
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
    return scene;
}
export function storyOptions(state){
    if(state.phase!=='play'||state.cleared[state.stage])return [];
    const f=storyFacts(state),options=[];
    if(state.stage===0&&state.progress[0]>0){
        if(f.cut)options.push({id:'turn-handle',label:'空いた取っ手を回す',detail:'切ったつるの下に、取っ手が現れた。',word:'空いた取っ手',verb:'取っ手を回す',visual:'open',toolUse:'きみはつるのなくなった取っ手をつかみ、ゆっくりと回した。',narrative:'ギイ……。石の門が開く。さっきの声は、洞窟の方から聞こえてくる。'});
        else if(f.rune)options.push({id:'ruin-mechanism',label:'印の通り、取っ手を左に回す',detail:'つるを切らず、静かに開けられる。',word:'石碑で覚えた印',verb:'門の印を合わせる',visual:'open',toolUse:'きみは石碑で読んだ印の通りに、門の取っ手を左へ回した。',narrative:'カチリ。つるの下の留め具が外れ、門がゆっくり開いた。'});
        return options;
    }
    if(state.stage===1&&f.friend)return [{id:'ask-guardian',label:'スライムに、道をあけてもらう',detail:'警戒が解けた。話を聞いてくれそうだ。',word:'スライムの協力',verb:'道をたずねる',visual:'offer',toolUse:'きみは安心したスライムに、森の奥へ進みたいと伝えた。',narrative:'「ありがとう。こっちだよ」スライムが体をずらし、先へ続く道を教えた。'}];
    if(state.stage!==2)return [];
    if(f.friend)options.push({id:'shared-light',label:'友だちに灯を分けてもらう',detail:'洞窟での助けが、帰ってきた。',word:'友だちの灯',verb:'灯を分けてもらう',toolUse:'きみは洞窟で出会った友だちの灯を、祭壇のくぼみにそっと移した。',narrative:'ぽっ。小さな灯がつながり、森の出口に光の道が続いた。'});
    if(f.rune)options.push({id:'remembered-rune',label:'覚えた印に、輪を合わせる',detail:'遺跡で読んだ石碑が手がかりに。',word:'石碑で覚えた印',verb:'印を合わせる',toolUse:'きみは石碑で覚えた印を思い出し、祭壇の輪を同じ形に合わせた。',narrative:'カチリ。風よけが閉まり、残っていた火種がゆっくり燃え上がった。'});
    return options;
}
export function storyEnding(state){
    const f=storyFacts(state);
    const usedRune=state.log.some(l=>l.stage===2&&l.source==='story'&&l.verb==='印を合わせる');
    return f.rescued?'肩の小さな精霊と、出口へ。助けた灯が、きみの帰り道を照らした。':f.friend?'スライムが手を振っている。きみは森に、小さな友だちを残して帰った。':usedRune?'覚えていた印が、帰り道をひらいた。きみは森の秘密をひとつ持ち帰った。':f.rune?'身近な道具で帰り道をひらき、石碑で知った森の秘密も持ち帰った。':'身近な道具で、きみは自分の帰り道をひらいた。森のしるしが、手の中で光っている。';
}
