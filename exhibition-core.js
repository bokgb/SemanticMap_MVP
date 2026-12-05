// Exhibition rules are independent of the experiment and research stores.
import {candidateVerbs,CUSTOM_VERB,validCustomIdea,isCompanion} from './exhibition-actions.js?v=actions37';
import {storyEvent,storyOptions,STORY_TAGS,STORY_VISUALS,DISCOVERIES} from './exhibition-story.js?v=combat36';
import {WORLD_CHANGES,allowedWorldChanges,episodeGoal,episodeResult,isSceneExit} from './exhibition-episodes.js?v=combat36';
export const SAVE_KEY = 'semantic-map-adventure-exhibition-v01';
export const SCENES = [
    {id:'ruins',title:'古びた遺跡',arrival:'門の奥から「だれか……」。石碑の上には「大きな音に注意」。',lead:'つるにおおわれた門の奥から、小さな声が聞こえる。風の音に混じって、「だれか」と。',
        obstacle:'門は押しても動かない。つるの下に取っ手と留め具があり、横の石碑の下半分はほこりで隠れている。',
        clue:'上の警告は読めるが、下の仕掛けの印だけはほこりで読めない。下の印を調べれば、つるを切らずに門を開ける方法がわかりそうだ。',
        question:'写真の道具を、どう使おう？',next:'きみが開いた門の向こうに、洞窟へ続く小道が見える。',
        goal:'遺跡に入る道を見つけよう。',hint:'石碑の下の印を調べると、つるを切らずに門を開ける方法がわかりそうだ。',partial:'門や石碑に、先へ進む手がかりが見えてきた。',done:'石の門がゆっくり開く。奥へ続く道が現れた！',targets:[{id:'gate',name:'石の門',detail:'押しても動かない。つるの下に、取っ手と小さな留め具がある。'},{id:'tablet',name:'石碑',detail:'上は「大きな音に注意」。下の仕掛けの印だけ、ほこりで読めない。'},{id:'vines',name:'つる',detail:'つるが、門の取っ手と石碑にからみついている。'}]},
    {id:'cave',title:'灯を守る洞窟',arrival:'スライムが、小さな灯をかばっている。',lead:'洞窟の入口で、スライムが割れたランタンをかばっている。中の小さな精霊は、風に震えていた。',
        obstacle:'スライムは敵ではなさそうだ。でも、灯が消えそうで、ここを離れられない。横道は暗く、足元が見えない。',
        clue:'灯を守って案内してもらう、スライムに道をあけてもらう、暗い横道を照らす。どれかひとつの方法で進める。',
        question:'どうすれば、ここを通れるだろう？',next:'洞窟の先に、木々の間から差し込む光が見える。',
        goal:'洞窟の先へ進む',hint:'スライム、小さな灯、暗い道。どれかに道具を使って、通れる方法を作ろう。全部を解決しなくていい。',partial:'灯とスライムの事情が、少しわかってきた。',done:'きみが選んだ道が、森の奥へ続いている。',targets:[{id:'monster',name:'魔物',detail:'「あの子の灯が消えちゃう」スライムは割れたランタンを守っている。'},{id:'darkness',name:'暗い道',detail:'スライムの横に細い道がある。暗くて足元が見えない。'},{id:'glow',name:'小さな灯',detail:'割れたランタンの中に、小さな精霊。風が入るたびに、灯が細くなる。'}]},
    {id:'altar',title:'精霊の祭壇',arrival:'祭壇の灯が消えている。出口の印も、暗くて見えない。',lead:'森の出口を示す祭壇に着いた。風よけは壊れ、灯は消えかけている。精霊が、最後の火種を守っていた。',
        obstacle:'「この灯がつながれば、帰り道が見える」。精霊は壊れた風よけと、動かなくなった印の輪を見つめている。',
        clue:'祭壇の火を守る、輪の印から仕掛けを動かす、精霊に道を教えてもらう。どれかひとつで帰り道をひらける。',
        question:'きみの世界のものに、どんな気持ちをのせよう？',next:'森のしるしを手に、きみ自身の冒険を振り返ろう。',
        goal:'森の帰り道をひらく',hint:'風よけを直すか、光で輪の仕掛けを見つけるか、道具を使って精霊と話そう。方法はひとつで大丈夫。',partial:'火種が少し明るくなり、出口の印が見えてきた。',done:'灯がつながり、森のしるしがきみの手に落ちた。光の道が、出口へ続いている。',targets:[{id:'spirit',name:'精霊',detail:'「最後の火種は、まだここにある」。精霊が両手で、小さな光を守っている。'},{id:'altar',name:'祭壇',detail:'風よけの留め具が壊れている。輪の内側も暗く、回す向きがわからない。くぼみには赤い火種。'},{id:'memory',name:'冒険の思い出',detail:'持ってきた道具を見ると、ここまでの旅を思い出す。'}]}
];
export const LEGACY_SAMPLES = [
    {word:'ペン',kana:'ぺん',traits:['細い','書ける','硬い'],photo:'assets/sample-photos/pen.jpg'},
    {word:'パン',kana:'ぱん',traits:['食べられる','やわらかい'],photo:'assets/sample-photos/bread.jpg'},
    {word:'花',kana:'はな',traits:['きれい','飾れる'],photo:'assets/sample-photos/flower.jpg'},
    {word:'葉っぱ',kana:'はっぱ',traits:['軽い','緑','飾れる'],photo:'assets/sample-photos/leaf.jpg'},
    {word:'コーラ',kana:'こーら',traits:['飲める','液体','容器'],photo:'assets/sample-photos/cola.png'}
];
export const SAMPLES = [
    {word:'ハサミ',kana:'はさみ',traits:['刃がある','硬い','握れる'],photo:'assets/exhibition-items/scissors.svg'},
    {word:'ロープ',kana:'ろーぷ',traits:['長い','しなやか','結べる'],photo:'assets/exhibition-items/rope.svg'},
    {word:'懐中電灯',kana:'かいちゅうでんとう',traits:['光を出す','硬い','持てる'],photo:'assets/exhibition-items/flashlight.svg'},
    LEGACY_SAMPLES[0],LEGACY_SAMPLES[1],
    {word:'ハンカチ',kana:'はんかち',traits:['布','柔らかい','拭ける','結べる'],photo:'assets/exhibition-items/cloth.svg'}
];
export const freshState = () => ({version:1,phase:'intro',openingStep:null,openingLine:0,stage:-1,shots:3,prepared:0,bag:[],log:[],discoveries:[],attempts:[0,0,0],progress:[0,0,0],cleared:[false,false,false],startedAt:Date.now()});
export function validItem(item) {
    return item && (item.kind===undefined||['item','companion'].includes(item.kind)) && typeof item.id==='string' && typeof item.word==='string' && item.word.trim().length>0 && item.word.length<=30 && typeof item.kana==='string' && item.kana.length<=40 && Array.isArray(item.traits) && item.traits.length<=6 && item.traits.every(t=>typeof t==='string'&&t.length<=40) && validPhotoSource(item.photo);
}
function validPhotoSource(photo){return typeof photo==='string'&&photo.length<500000&&(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo)||[...SAMPLES,...LEGACY_SAMPLES].some(s=>s.photo===photo));}
export function restoreState(raw) {
    try {
        const s=JSON.parse(raw);
        if(s?.replyAuthor!==undefined&&s.replyAuthor!=='spirit')return null;
        if(s?.openingLine!==undefined&&(!Number.isInteger(s.openingLine)||s.openingLine<0||s.openingLine>2))return null;
        if(s?.openingStep!=null&&(!Number.isInteger(s.openingStep)||s.openingStep<0||s.openingStep>3))return null;
        if(!s||s.version!==1||!['intro','prep','play','journal','letter','sent','reply'].includes(s.phase)||!Number.isInteger(s.stage)||s.stage< -1||s.stage>2||!Number.isInteger(s.shots)||s.shots<0||s.shots>6||!Number.isInteger(s.prepared)||s.prepared<0||s.prepared>3||!Array.isArray(s.bag)||s.bag.length>5||!s.bag.every(validItem)||new Set(s.bag.map(i=>i.id)).size!==s.bag.length)return null;
        for(const key of ['attempts','progress','cleared'])if(!Array.isArray(s[key])||s[key].length!==3)return null;
        if(!s.attempts.every(n=>Number.isInteger(n)&&n>=0&&n<=50)||!s.progress.every(n=>Number.isInteger(n)&&n>=0&&n<=2)||!s.cleared.every(b=>typeof b==='boolean'))return null;
        if(!Array.isArray(s.log)||s.log.length>165||s.log.some(l=>!l||!Number.isInteger(l.stage)||l.stage<0||l.stage>2||!['success','partial','failure','assist'].includes(l.outcome)||['sentence','narrative','word','target','verb','source','effect'].some(k=>typeof l[k]!=='string'||l[k].length>500)))return null;
        if(s.log.some(l=>l.toolUse!==undefined&&(typeof l.toolUse!=='string'||l.toolUse.length>120)))return null;
        if(s.log.some(l=>l.kind!==undefined&&!['item','companion'].includes(l.kind)||l.departure!==undefined&&(typeof l.departure!=='string'||l.departure.length>100)||l.photo!==undefined&&!validPhotoSource(l.photo)))return null;
        if(s.log.some(l=>l.worldChange!==undefined&&!WORLD_CHANGES.includes(l.worldChange)||l.nextHook!==undefined&&(typeof l.nextHook!=='string'||l.nextHook.length>100)))return null;
        if(s.discoveries!==undefined&&(!Array.isArray(s.discoveries)||s.discoveries.length>DISCOVERIES.length||s.discoveries.some(d=>!DISCOVERIES.includes(d))))return null;
        if(s.log.some(l=>l.storyTags!==undefined&&(!Array.isArray(l.storyTags)||l.storyTags.length>STORY_TAGS.length||l.storyTags.some(t=>!STORY_TAGS.includes(t)))||l.visual!==undefined&&!STORY_VISUALS.includes(l.visual)||l.consequence!==undefined&&(typeof l.consequence!=='string'||l.consequence.length>120)))return null;
        if(['letter','reply','replySource'].some(k=>s[k]!==undefined&&(typeof s[k]!=='string'||s[k].length>2000))||!Number.isFinite(s.startedAt))return null;
        if(s.phase==='intro'&&(s.stage!==-1||s.prepared!==0)||s.phase==='prep'&&(s.stage!==-1||s.prepared!==s.bag.length)||s.phase==='play'&&(s.stage<0||s.prepared!==3)||['journal','letter','sent','reply'].includes(s.phase)&&!s.cleared.every(Boolean))return null;
        // Completed saves from the former mail ending resume at the standalone finale.
        return ['letter','sent','reply'].includes(s.phase)?{...s,phase:'journal'}:s;
    }catch{return null;}
}
export function addItem(s,item,replaceId) {
    if(!['prep','play'].includes(s.phase)||s.phase==='prep'&&s.prepared>=3||s.shots<1||!validItem(item))return false;
    if(s.bag.length===5){const index=s.bag.findIndex(i=>i.id===replaceId);if(index<0)return false;s.bag[index]=item;}
    else s.bag.push(item);
    s.shots--;if(s.phase==='prep')s.prepared++;return true;
}
export function canDiscardItem(s,id){
    return ['prep','play'].includes(s.phase)&&s.bag.some(item=>item.id===id)&&(s.phase==='prep'||s.shots>0||s.bag.length>1||s.cleared[s.stage]);
}
export function discardItem(s,id){
    if(!canDiscardItem(s,id))return null;
    const index=s.bag.findIndex(i=>i.id===id),item=s.bag[index],uniqueWord=s.bag.filter(i=>i.word===item.word).length===1;
    s.bag.splice(index,1);
    // Preserve the latest earned receipt without duplicating a photo in every attempt.
    const receipt=s.log.filter(entry=>['partial','success'].includes(entry.outcome)&&(entry.itemId===id||entry.itemId===undefined&&uniqueWord&&entry.word===item.word)).at(-1);
    if(receipt&&!receipt.photo)receipt.photo=item.photo;
    if(s.phase==='prep'){s.prepared--;s.shots=Math.min(3,s.shots+1);}
    return item;
}
export function enterStage(s) {
    if(s.phase==='prep'&&s.prepared===3){s.stage=0;s.phase='play';s.shots++;return true;}
    if(s.phase==='play'&&s.cleared[s.stage]){if(s.stage===2)s.phase='journal';else{s.stage++;s.shots++;}return true;}
    return false;
}
export function validateJudgment(r,context) {
    if(!r||!['success','partial','failure'].includes(r.outcome)||!['keep','consume','transform','damage'].includes(r.itemEffect)||typeof r.narrative!=='string'||!r.narrative.trim()||r.narrative.length>240||typeof r.newName!=='string'||r.newName.length>30)throw Error('Invalid judgment');
    if(['transform','damage'].includes(r.itemEffect)&&!r.newName.trim())throw Error('Missing transformed name');
    if(context&&(typeof r.toolUse!=='string'||!r.toolUse.trim()||r.toolUse.length>120||!r.toolUse.includes(context.word)||!r.toolUse.includes(context.target)))throw Error('Missing tool or target in action');
    if(context?.actor==='player'&&!r.toolUse.startsWith('きみは'))throw Error('The player must perform the photographed tool action');
    if(context?.verb==='切る'&&!/切|斬|断|ちぎ/.test(r.toolUse))throw Error('The selected cutting action must not become pushing');
    if(context?.kind==='companion'&&(typeof r.departure!=='string'||!r.departure.trim()||r.departure.length>100))throw Error('Missing companion departure');
    if(context?.worldChanges&&(!context.worldChanges.includes(r.worldChange)||typeof r.nextHook!=='string'||r.nextHook.length>100||r.outcome==='failure'&&r.worldChange!=='none'))throw Error('Invalid world change or next beat');
    if(context&&/ダンベル|哑铃/.test(context.word)&&!/(光|反射)/.test((context.traits||[]).join(' '))&&/照ら|発光|光を出/.test(r.toolUse+' '+r.narrative))throw Error('The photographed weight is not a light source');
    return r;
}
export function applyJudgment(s,{target,verb,itemId,idea},r,source) {
    const scene=SCENES[s.stage],object=scene?.targets.find(t=>t.id===target),item=s.bag.find(i=>i.id===itemId);
    if(s.phase!=='play'||!item||!object||s.cleared[s.stage]||s.attempts[s.stage]>=50||!(candidateVerbs(item,object).includes(verb)||verb===CUSTOM_VERB&&validCustomIdea(idea)))return false;
    validateJudgment(r);
    if(r.worldChange!==undefined&&!allowedWorldChanges(s,{target,verb,idea}).includes(r.worldChange))return false;
    r=episodeResult(s,{target,verb,idea},r);s.attempts[s.stage]++;
    if(s.stage===1&&target==='glow'&&verb==='包む'&&r.outcome!=='failure'&&/ハンカチ|タオル|布|cloth|towel/i.test(item.word+' '+item.traits.join(' ')))r={...r,itemEffect:['lantern-sheltered','escort-light'].includes(r.worldChange)?'consume':'keep',newName:''};
    s.cleared[s.stage]=isSceneExit(s.stage,r.worldChange);
    const companion=isCompanion(item),actionText=verb===CUSTOM_VERB?idea.trim():verb,sentence=companion?`きみは${item.word}に、${object.name}を「${actionText}」と頼んだ。`:`きみは${item.word}で、${object.name}に「${actionText}」を試した。`;
    const effect=companion?'consume':r.outcome==='failure'?'keep':r.itemEffect;
    const departure=typeof r.departure==='string'&&r.departure.trim()?r.departure.slice(0,100):`${item.word}は一度の手助けを終え、光の粒になって消えた。`;
    s.log.push({ruleSet:'goals-1',stage:s.stage,itemId:item.id,word:item.word,target:object.name,verb:actionText,sentence,toolUse:typeof r.toolUse==='string'?r.toolUse.slice(0,120):'',outcome:r.outcome,narrative:r.narrative,source,effect,worldChange:r.worldChange,nextHook:r.nextHook,...(companion?{kind:'companion',departure,photo:item.photo}:r.outcome==='success'||effect!=='keep'?{photo:item.photo}:{}),...storyEvent(s.stage,{target,verb,idea},item,r,s.cleared[s.stage])});
    s.progress[s.stage]=s.cleared[s.stage]?2:episodeGoal(s).step;
    if(s.log.at(-1).storyTags.includes('rune'))s.log.at(-1).narrative=s.log.at(-1).consequence;
    if(effect==='consume')s.bag=s.bag.filter(i=>i.id!==itemId);
    if(r.outcome!=='failure'&&!companion){
        if(['transform','damage'].includes(effect)){item.word=r.newName;item.kana='';item.traits=effect==='damage'?['壊れている']:['変化した'];}
    }
    return true;
}
export function takeStoryChoice(s,id){
    const choice=storyOptions(s).find(c=>c.id===id);if(!choice)return null;
    const stage=s.stage;s.cleared[stage]=isSceneExit(stage,choice.worldChange);
    const evidence=s.log.filter(l=>l.stage===stage&&l.source!=='story'&&l.outcome!=='failure').at(-1),item=evidence&&s.bag.find(i=>evidence.itemId?i.id===evidence.itemId:i.word===evidence.word);if(evidence&&!evidence.photo&&item)evidence.photo=item.photo;
    const tags=choice.worldChange==='enter-force'?['noise']:choice.worldChange==='escort-light'?['friend','rescued']:choice.worldChange==='leave-guardian'?['bypass']:[];
    s.log.push({ruleSet:'goals-1',stage,word:choice.word,target:['石の門','魔物','祭壇'][stage],verb:choice.verb,sentence:choice.toolUse,toolUse:choice.toolUse,outcome:'success',narrative:choice.narrative,source:'story',effect:'keep',worldChange:choice.worldChange,nextHook:'',storyTags:tags,visual:choice.visual||'mend',consequence:''});
    s.progress[stage]=s.cleared[stage]?2:episodeGoal(s).step;
    return choice;
}
export function difficultyContext(s){
    let consecutiveFailures=0;
    if(s.phase==='play'&&!s.cleared[s.stage]){
        for(let i=s.log.length-1;i>=0;i--){
            const entry=s.log[i];if(entry.stage!==s.stage||!['failure','partial','success'].includes(entry.outcome))continue;
            if(entry.outcome!=='failure')break;consecutiveFailures++;
        }
    }
    return {consecutiveFailures,assistLevel:consecutiveFailures>=4?2:consecutiveFailures>=2?1:0};
}
function assistedFallback(s,action,item,result){
    const {assistLevel}=difficultyContext(s);
    const target=SCENES[s.stage]?.targets.find(t=>t.id===action.target),v=action.verb;
    if(!assistLevel||result.outcome!=='failure'||!item||isCompanion(item)||!target||!candidateVerbs(item,target).includes(v))return result;
    const can=candidateVerbs(item,target),name=item.word;
    let use='',clue='',resolved='',change='',exit='';
    if(s.stage===0&&action.target==='vines'&&['動かす','支える'].includes(v)&&can.includes('支える')){
        use=`${name}でつるを${v==='支える'?'支え、取っ手からずらした':'少しずつ動かした'}。`;clue='つるがゆるみ、取っ手に手が届くようになった。';resolved='ゆるんでいたつるが外れ、きみが取っ手を回すと門が開いた。';change='gate-ready';exit='enter-quiet';
    }else if(s.stage===0&&action.target==='gate'&&['押す','開ける'].includes(v)){
        use=`${name}を石の門の取っ手に当て、${v==='押す'?'押した':'門を開けようとした'}。`;clue='留め具が少し動いた。取っ手を回せそうだ。';resolved='ゆるんでいた留め具が外れ、門がゆっくり開いた。';change='gate-ready';exit='enter-quiet';
    }else if(s.stage===1&&action.target==='monster'&&['見せる','楽しませる'].includes(v)){
        use=`${name}を魔物に${v==='見せる'?'見せた':'見せて動かし、楽しませた'}。`;clue='魔物が道具に興味を示した。話を聞いてくれそうだ。';resolved='魔物は道具をよく見ようと脇へ移り、通り道がひらいた。';change='guardian-calm';exit='leave-guardian';
    }else if(s.stage===1&&action.target==='glow'&&['支える','結ぶ','包む','直す'].includes(v)){
        const uses={支える:'小さな灯の風よけを支えた',結ぶ:'小さな灯の風よけを結んだ',包む:'小さな灯のランタンを包んだ',直す:'小さな灯の風よけを直した'};
        use=`${name}で${uses[v]}。`;clue='割れ目から入る風が弱まり、灯が落ち着いた。';resolved='小さな割れ目がふさがり、灯を守ったきみをスライムが出口へ案内した。';change='lantern-sheltered';exit='escort-light';
    }else if(s.stage===2&&action.target==='altar'&&['包む','結ぶ','照らす'].includes(v)){
        use=`${name}で${{包む:'祭壇の風よけを包んで風を防いだ',結ぶ:'祭壇の風よけを結んで固定した',照らす:'祭壇を照らした'}[v]}。`;
        clue=v==='照らす'?'光の中に、左向きの印が浮かんだ。':'すき間風が弱まり、火種が明るくなった。';resolved=v==='照らす'?'左向きの印が見え、きみが輪を回すと帰り道がひらいた。':'風が止まり、残っていた火種から帰り道へ光がつながった。';change=v==='照らす'?'exit-mark-found':'wind-blocked';exit=v==='照らす'?'exit-aligned':'light-connected';
    }else if(s.stage===2&&action.target==='spirit'&&['見せる','楽しませる'].includes(v)){
        use=`${name}を精霊に${v==='見せる'?'見せた':'見せて動かし、楽しませた'}。`;clue='精霊がほほえみ、祭壇の左向きの印を指した。';resolved='精霊が道具に心をひらき、森のしるしと帰り道を教えてくれた。';change='exit-mark-found';exit='spirit-guidance';
    }
    if(!use)return result;
    const success=assistLevel===2,leftBehind=['glow','altar'].includes(action.target)&&['包む','結ぶ'].includes(v);
    return {...result,outcome:success?'success':'partial',toolUse:'きみは'+use,narrative:success?resolved:clue,worldChange:success?exit:change,nextHook:'',itemEffect:leftBehind?'consume':'keep'};
}
// The fallback is deliberately small and visible; arbitrary objects still go to AI.
export function fallbackJudgment(s,action) {
    const item=s.bag.find(i=>i.id===action.itemId),word=item?.word||'',v=action.verb;
    const target=SCENES[s.stage]?.targets.find(t=>t.id===action.target)?.name||'';
    const result=(outcome,toolUse,narrative,itemEffect='keep')=>{
        return assistedFallback(s,action,item,{outcome,toolUse:'きみは'+toolUse,narrative,itemEffect,newName:''});
    };
    if(isCompanion(item)){
        const act=v===CUSTOM_VERB?String(action.idea||'').trim():v;
        let outcome='failure',narrative='手を尽くしたが、目の前の仕掛けは動かなかった。';
        if(v==='戦う'&&action.target==='monster'){
            const traits=item.traits.join(' '),electric=/電気|電撃|雷|放電/.test(traits),armed=/剣|刃|武器|戦え|戦闘|攻撃|格闘|力持ち|力が強/.test(traits);
            if(electric||armed)return {...result('success',`${word}に${target}と戦うよう頼み、${electric?'小さな電撃':'一撃'}で道をあけてもらった。`,'びっくりしたスライムが横へ跳び、通り道がひらいた。','consume'),departure:`${word}は力を使い、光の粒になって消えた。`};
            outcome='partial';narrative='仲間が前に出ると、スライムが足を止めた。話を聞く余裕ができた。';
        }
        else if(v==='切る'&&action.target==='vines'){outcome='success';narrative='サクッ。つるが落ち、きみが取っ手を回すと門が開いた。';}
        else if(v==='照らす'){outcome=action.target==='darkness'||action.target==='altar'?'success':'partial';narrative=action.target==='darkness'?'光が岩肌を照らし、横道を通る足場が見えた。':'光が差し、隠れていた印やすき間が見えてきた。';}
        else if(['調べる','動かす','支える','押す','開ける','なぞる','こする','伝える','楽しませる','結ぶ','包む'].includes(v)){outcome='partial';narrative=action.target==='tablet'?'ほこりが落ち、門の取っ手と同じ印が現れた。':action.target==='monster'?'スライムが振り向き、警戒が少しゆるんだ。':action.target==='glow'?'風が弱まった。ランタンの割れ目は、まだふさぐ必要がある。':'手助けで少し状況が変わった。先へ進むための手がかりが見える。';}
        return {...result(outcome,`${word}に${target}を「${act}」と頼み、手助けしてもらった。`,narrative,'consume'),departure:`${word}は一度の手助けを終え、光の粒になって消えた。`};
    }
    if(v===CUSTOM_VERB)return result('failure',`${word}で${target}に「${String(action.idea||'').trim()}」を試した。`,'使い方を確かめきれず、道はまだ開かない。道具は手元に残った。');
    if(action.target==='glow'&&v==='包む'&&/ハンカチ|タオル|布/.test(word))return result('success',`${word}で${target}のランタンを包み、割れ目から入る風を防いだ。`,'灯がふくらみ、小さな精霊が顔を上げた。スライムが道をあける。','consume');
    if(action.target==='glow'&&['結ぶ','支える','直す'].includes(v)&&/ロープ|ひも|紐|ハンカチ|布|ペン/.test(word))return result('success',`${word}で${target}のランタンの割れた風よけを支えた。`,'すき間風が止まり、小さな精霊がほっと息をついた。道がひらく。');
    if(s.stage===2&&action.target==='altar'&&['包む','結ぶ'].includes(v)&&/ロープ|ひも|紐|ハンカチ|タオル|布/.test(word))return result('success',`${word}で${target}の風よけを固定し、残った火種を守った。`,'ぽっ。灯が戻り、祭壇の印から出口へ光が伸びた。');
    if(s.stage===2&&action.target==='altar'&&['支える','重りにする','直す'].includes(v))return result('success',`${word}で${target}の留め具を支え、風よけを固定した。`,'風が止まり、残っていた火種が灯になった。帰り道に光が伸びる。');
    if(action.target==='vines'&&v==='切る'&&/はさみ|ハサミ|鋏|ナイフ|カッター|剪刀/.test(word))return result('success',`${word}の刃で${target}を一本ずつ切り、門の取っ手から取りのぞいた。`,'ぱちん。つるが落ち、きみが取っ手を回すと石の門が開いた。');
    if(action.target==='vines'&&['動かす','重りにする'].includes(v)&&/ダンベル|おもり|重り|哑铃/.test(word))return result('success',`${word}を重りにして${target}を引っぱり、門の取っ手からずらした。`,'ぎしり。つるが外れ、門が開いた。重さを使う工夫で、先へ進める。');
    if(action.target==='gate'&&['開ける','押す'].includes(v)&&/ダンベル|おもり|重り|哑铃/.test(word))return result('success',`${word}を${target}に押し当て、重さをかけて押し開けた。`,'ゴン。門が動き、通れるすき間がひらいた。');
    if(action.target==='tablet'&&['調べる','なぞる'].includes(v)&&/ペン|鉛筆|筆|ハサミ|はさみ|硬い|固い|金属/.test(word+' '+item.traits.join(' ')))return result('partial',`${word}の先で${target}の溝をたどり、かすれた文字を確かめた。`,'ほこりが落ち、文字が現れた。門の取っ手にも、同じ印がある。');
    if(action.target==='tablet'&&v==='書く'&&/ペン|鉛筆|筆/.test(word))return result('partial',`${word}で${target}のかすれた文字をなぞって書き、形を確かめた。`,'線がつながり、門にも刻まれた古い印の形が見えてきた。');
    if(action.target==='tablet'&&v==='こする'&&/ハンカチ|タオル|布/.test(word))return result('partial',`${word}で${target}のほこりをぬぐい、かすれた溝を確かめた。`,'ほこりの下に古い印が現れた。門の取っ手にも、同じ形がある。');
    if(action.target==='tablet'&&v==='たたく'&&candidateVerbs(item,{id:'tablet'}).includes(v))return result('partial',`${word}を${target}に軽く当て、響きの違いを聞いた。`,'一角だけ、こん、と音が変わった。門と同じ印の下に、継ぎ目が見える。');
    if(action.target==='vines'&&v==='結ぶ'&&/ロープ|ひも|紐|ハンカチ/.test(word))return result('success',`${word}を${target}に結び、門の取っ手から引きよせた。`,'するり。つるが横にまとまり、門を開けられた。');
    if(action.target==='memory'&&v==='伝える')return result('success',`${word}を手に${target}を振り返り、旅で工夫したことを精霊に伝えた。`,'精霊はきみの話にうなずき、森のしるしを差し出した。');
    if(s.stage===2&&['spirit','memory'].includes(action.target)&&/書く|伝える/.test(v)&&/ペン|鉛筆|筆/.test(word))return result(s.stage===2?'success':'partial',`${word}で${target}についての気持ちを文字にして伝えた。`,s.stage===2?'精霊は言葉を読み、うなずくと、きみへ森のしるしを差し出した。':'書き留めた形が、仕掛けの印と重なった。門は、まだ動かない。');
    if(v==='照らす'&&/ライト|懐中電灯|スマホ|スマートフォン/.test(word))return result(['darkness','altar'].includes(action.target)?'success':'partial',`${word}の光を${target}に向け、見えなかったところを照らした。`,action.target==='darkness'?'光が横道を照らす。きみはその光を頼りに、洞窟を抜けた。':action.target==='glow'?'割れ目から風が入っている。小さな精霊が、震える手でそこを指した。':action.target==='altar'?'祭壇の影に出口の印が現れ、精霊が森のしるしをきみに渡した。':'光の先に、今まで見えなかった細かな形が浮かんだ。');
    if(v==='渡す'&&['monster','spirit'].includes(action.target)&&/パン|コーラ|水|お茶|花|菓子/.test(word))return result('success',`${word}を${target}にそっと差し出し、受け取ってもらった。`,action.target==='monster'?'魔物は表情をゆるめ、大きな体をずらして道をあけた。':'精霊は贈りものにほほえみ、きみへ森のしるしを差し出した。','consume');
    if(/飾る|楽しませる/.test(v)&&/花|葉/.test(word))return result(action.target==='altar'||action.target==='spirit'?'success':'partial',`${word}の色や形を生かして${target}を飾り、目を楽しませた。`,action.target==='altar'||action.target==='spirit'?'精霊は飾りの色にほほえみ、きみへ森のしるしを差し出した。':'飾りの色に視線が向いた。注意は引けたが、通り道は変わらない。');
    return result('failure',`${word}で${target}に「${v}」を試したが、うまく作用しなかった。`,'目の前の状況は変わらない。使った道具は、無事に手元に残った。');
}
