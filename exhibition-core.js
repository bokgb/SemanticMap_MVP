// Exhibition rules are independent of the experiment and research stores.
import {candidateVerbs,CUSTOM_VERB,validCustomIdea} from './exhibition-actions.js?v=freedom22';
export const SAVE_KEY = 'semantic-map-adventure-exhibition-v01';
export const SCENES = [
    {id:'ruins',title:'古びた遺跡',arrival:'つるにおおわれた門。奥から、風の音がする。',lead:'きみが森を抜けると、つるにおおわれた石の門が現れた。向こうから、かすかな風の音が聞こえる。',
        obstacle:'門は押しても動かない。取っ手にはつるがからみ、横の石碑も半分ほど隠れている。',
        clue:'石碑には、浅い文字の溝が見える。つるをどかすか、門の仕掛けの手がかりを読めれば、先へ進めそうだ。',
        question:'写真の道具を、どう使おう？',next:'きみが開いた門の向こうに、洞窟へ続く小道が見える。',
        goal:'遺跡に入る道を見つけよう。',hint:'石碑の文字を見つけたり、門の仕掛けを動かしたりしてみよう。',partial:'門のすき間が光り、石碑の文字が見えてきた。',done:'石の門がゆっくり開く。奥へ続く道が現れた！',targets:[{id:'gate',name:'石の門',detail:'押しても動かない。取っ手には、つるがからんでいる。'},{id:'tablet',name:'石碑',detail:'葉のすき間に、浅い文字の溝が見える。'},{id:'vines',name:'つる',detail:'つるが、門の取っ手と石碑にからみついている。'}]},
    {id:'cave',title:'魔物の洞窟',arrival:'洞窟の入口に、大きな魔物が座っている。',lead:'きみの前に、岩山のすき間にある洞窟の入口が見えてきた。ひんやりした風が、足元をすり抜けていく。',
        obstacle:'大きな魔物が入口に座り、奥へ続く道をふさいでいる。近づくと、ぐう、とお腹の音がした。',
        clue:'横には細い道もあるけれど、暗くて足元が見えない。魔物に近づくか、別の通り道を探す必要がありそうだ。',
        question:'どうすれば、ここを通れるだろう？',next:'洞窟の先に、木々の間から差し込む光が見える。',
        goal:'魔物をどかすか、暗い横道を安全に通って洞窟を抜けよう。',hint:'戦うだけが答えじゃない。お腹の音や、暗い横道にも目を向けてみよう。',partial:'魔物の様子や、通り道の手がかりが少し見えてきた。',done:'きみの選んだ方法で、洞窟の先へ進める道がひらいた。',targets:[{id:'monster',name:'魔物',detail:'ぐう……。道をふさぐ魔物のお腹が鳴った。'},{id:'darkness',name:'暗い道',detail:'魔物の横に細い道がある。暗くて足元が見えない。'}]},
    {id:'altar',title:'精霊の祭壇',arrival:'静かな森。祭壇の光の中に、精霊が浮かんでいる。',lead:'きみが洞窟を抜けると、静かな森に小さな祭壇があった。淡い光の中で、精霊がきみを見つめている。',
        obstacle:'精霊は森のしるしを持っているが、まだ渡してくれない。「きみは、何を大切にしているの？」',
        clue:'祭壇には何も飾られていない。写真の道具や、ここまでにきみが選んだことが、気持ちを伝える手がかりになりそうだ。',
        question:'きみの世界のものに、どんな気持ちをのせよう？',next:'森のしるしを手に、きみ自身の冒険を振り返ろう。',
        goal:'精霊に気持ちを伝えて、森のしるしをもらおう。',hint:'贈りもの、飾り、思い出の言葉。あなたらしい伝え方を考えてみよう。',partial:'祭壇の光が増え、精霊がほほえんだ。',done:'精霊はきみに森のしるしを手渡した。きみの冒険は、ここでひと区切り。',targets:[{id:'spirit',name:'精霊',detail:'「きみは、何を大切にしているの？」精霊がたずねた。'},{id:'altar',name:'祭壇',detail:'光る祭壇には、まだ何も飾られていない。'},{id:'memory',name:'冒険の思い出',detail:'持ってきた道具を見ると、ここまでの旅を思い出す。'}]}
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
export const freshState = () => ({version:1,phase:'intro',openingStep:null,openingLine:0,stage:-1,shots:3,prepared:0,bag:[],log:[],attempts:[0,0,0],progress:[0,0,0],cleared:[false,false,false],letter:'',reply:'',replySource:'',replyAuthor:'spirit',startedAt:Date.now()});
export function validItem(item) {
    return item && typeof item.id==='string' && typeof item.word==='string' && item.word.trim().length>0 && item.word.length<=30 && typeof item.kana==='string' && item.kana.length<=40 && Array.isArray(item.traits) && item.traits.length<=6 && item.traits.every(t=>typeof t==='string'&&t.length<=40) && typeof item.photo==='string' && item.photo.length<500000 && (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(item.photo)||[...SAMPLES,...LEGACY_SAMPLES].some(s=>s.photo===item.photo));
}
export function restoreState(raw) {
    try {
        const s=JSON.parse(raw);
        if(s?.replyAuthor!==undefined&&s.replyAuthor!=='spirit')return null;
        if(s?.openingLine!==undefined&&(!Number.isInteger(s.openingLine)||s.openingLine<0||s.openingLine>2))return null;
        if(s?.openingStep!=null&&(!Number.isInteger(s.openingStep)||s.openingStep<0||s.openingStep>3))return null;
        if(!s||s.version!==1||!['intro','prep','play','journal','letter','sent','reply'].includes(s.phase)||!Number.isInteger(s.stage)||s.stage< -1||s.stage>2||!Number.isInteger(s.shots)||s.shots<0||s.shots>6||!Number.isInteger(s.prepared)||s.prepared<0||s.prepared>3||!Array.isArray(s.bag)||s.bag.length>5||!s.bag.every(validItem)||new Set(s.bag.map(i=>i.id)).size!==s.bag.length)return null;
        for(const key of ['attempts','progress','cleared'])if(!Array.isArray(s[key])||s[key].length!==3)return null;
        if(!s.attempts.every(n=>Number.isInteger(n)&&n>=0&&n<=50)||!s.progress.every(n=>Number.isInteger(n)&&n>=0&&n<=2)||!s.cleared.every(b=>typeof b==='boolean'))return null;
        if(!Array.isArray(s.log)||s.log.length>153||s.log.some(l=>!l||!Number.isInteger(l.stage)||l.stage<0||l.stage>2||!['success','partial','failure','assist'].includes(l.outcome)||['sentence','narrative','word','target','verb','source','effect'].some(k=>typeof l[k]!=='string'||l[k].length>500)))return null;
        if(s.log.some(l=>l.toolUse!==undefined&&(typeof l.toolUse!=='string'||l.toolUse.length>120)))return null;
        if(['letter','reply','replySource'].some(k=>typeof s[k]!=='string'||s[k].length>2000)||!Number.isFinite(s.startedAt))return null;
        if(s.phase==='intro'&&(s.stage!==-1||s.prepared!==0)||s.phase==='prep'&&(s.stage!==-1||s.prepared!==s.bag.length)||s.phase==='play'&&(s.stage<0||s.prepared!==3)||['journal','letter','sent','reply'].includes(s.phase)&&!s.cleared.every(Boolean))return null;
        return s;
    }catch{return null;}
}
export function addItem(s,item,replaceId) {
    if(!['prep','play'].includes(s.phase)||s.phase==='prep'&&s.prepared>=3||s.shots<1||!validItem(item))return false;
    if(s.bag.length===5){const index=s.bag.findIndex(i=>i.id===replaceId);if(index<0)return false;s.bag[index]=item;}
    else s.bag.push(item);
    s.shots--;if(s.phase==='prep')s.prepared++;return true;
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
    if(context&&/ダンベル|哑铃/.test(context.word)&&!/(光|反射)/.test((context.traits||[]).join(' '))&&/照ら|発光|光を出/.test(r.toolUse+' '+r.narrative))throw Error('The photographed weight is not a light source');
    return r;
}
export function applyJudgment(s,{target,verb,itemId,idea},r,source) {
    const scene=SCENES[s.stage],object=scene?.targets.find(t=>t.id===target),item=s.bag.find(i=>i.id===itemId);
    if(s.phase!=='play'||!item||!object||s.cleared[s.stage]||s.attempts[s.stage]>=50||!(candidateVerbs(item,object).includes(verb)||verb===CUSTOM_VERB&&validCustomIdea(idea)))return false;
    validateJudgment(r);s.attempts[s.stage]++;
    s.progress[s.stage]=Math.min(2,s.progress[s.stage]+(r.outcome==='success'?2:r.outcome==='partial'?1:0));
    s.cleared[s.stage]=s.progress[s.stage]>=2;
    const actionText=verb===CUSTOM_VERB?idea.trim():verb,sentence=`きみは${item.word}で、${object.name}に「${actionText}」を試した。`;
    s.log.push({stage:s.stage,word:item.word,target:object.name,verb:actionText,sentence,toolUse:typeof r.toolUse==='string'?r.toolUse.slice(0,120):'',outcome:r.outcome,narrative:r.narrative,source,effect:r.outcome==='failure'?'keep':r.itemEffect});
    if(r.outcome!=='failure'){
        if(r.itemEffect==='consume')s.bag=s.bag.filter(i=>i.id!==itemId);
        if(['transform','damage'].includes(r.itemEffect)){item.word=r.newName;item.kana='';item.traits=r.itemEffect==='damage'?['壊れている']:['変化した'];}
    }
    return true;
}
export function assist(s,unmatched=false) {
    if(s.phase!=='play'||s.cleared[s.stage]||s.attempts[s.stage]<2&&!(unmatched===true&&s.shots===0))return false;
    s.cleared[s.stage]=true;s.progress[s.stage]=2;
    s.log.push({stage:s.stage,word:'別の道',target:SCENES[s.stage].title,verb:'探す',sentence:'きみは足を止めて周囲を調べ、別の進み方を選んだ。',outcome:'assist',narrative:'周囲の小さな手がかりがつながり、きみは別の進み方を見つけた。'+SCENES[s.stage].done,source:'assist',effect:'keep'});return true;
}
// The fallback is deliberately small and visible; arbitrary objects still go to AI.
export function fallbackJudgment(s,action) {
    const item=s.bag.find(i=>i.id===action.itemId),word=item?.word||'',v=action.verb;
    const target=SCENES[s.stage]?.targets.find(t=>t.id===action.target)?.name||'';
    const result=(outcome,toolUse,narrative,itemEffect='keep')=>{
        const clears=outcome==='success'||outcome==='partial'&&s.progress[s.stage]>=1;
        if(outcome==='partial'&&clears)narrative=['重ねた工夫で仕掛けが動き、石の門がゆっくり開いた。','確かめた手がかりがつながり、洞窟を通れる道筋が見えた。','きみの気持ちが伝わり、精霊が森のしるしをきみの手にのせた。'][s.stage];
        return {outcome,toolUse:'きみは'+toolUse,narrative,itemEffect,newName:''};
    };
    if(v===CUSTOM_VERB)return result('failure',`${word}で${target}に「${String(action.idea||'').trim()}」を試した。`,'使い方を確かめきれず、道はまだ開かない。道具は手元に残った。');
    if(action.target==='vines'&&v==='切る'&&/はさみ|ハサミ|鋏|ナイフ|カッター|剪刀/.test(word))return result('success',`${word}の刃で${target}を一本ずつ切り、門の取っ手から取りのぞいた。`,'ぱちん。つるが落ち、きみが取っ手を回すと石の門が開いた。');
    if(action.target==='vines'&&['動かす','重りにする'].includes(v)&&/ダンベル|おもり|重り|哑铃/.test(word))return result('partial',`${word}を重りにして${target}を引っぱり、石碑にかかる部分をずらした。`,'ぎしり。つるがずれ、石碑の文字が現れた。門はまだ動かない。');
    if(action.target==='gate'&&['開ける','押す'].includes(v)&&/ダンベル|おもり|重り|哑铃/.test(word))return result('partial',`${word}を${target}に押し当て、重さをかけて動かそうとした。`,'石がこすれ、門のすき間から風が吹いた。通るにはまだ狭い。');
    if(action.target==='tablet'&&['調べる','なぞる'].includes(v)&&/ペン|鉛筆|筆/.test(word))return result('partial',`${word}の先で${target}の溝をたどり、かすれた文字を確かめた。`,'ほこりが落ち、文字が現れた。門の取っ手にも、同じ印がある。');
    if(action.target==='tablet'&&v==='書く'&&/ペン|鉛筆|筆/.test(word))return result('partial',`${word}で${target}のかすれた文字をなぞって書き、形を確かめた。`,'線がつながり、門にも刻まれた古い印の形が見えてきた。');
    if(action.target==='tablet'&&v==='こする'&&/ハンカチ|タオル|布/.test(word))return result('partial',`${word}で${target}のほこりをぬぐい、かすれた溝を確かめた。`,'ほこりの下に古い印が現れた。門の取っ手にも、同じ形がある。');
    if(action.target==='tablet'&&v==='たたく'&&candidateVerbs(item,{id:'tablet'}).includes(v))return result('partial',`${word}を${target}に軽く当て、響きの違いを聞いた。`,'一角だけ、こん、と音が変わった。門と同じ印の下に、継ぎ目が見える。');
    if(action.target==='vines'&&v==='結ぶ'&&/ロープ|ひも|紐|ハンカチ/.test(word))return result('partial',`${word}を${target}に結び、石碑の前から引き寄せた。`,'つるが少しずれ、石碑の印が見えてきた。門の取っ手には、まだつるが残る。');
    if(action.target==='memory'&&v==='伝える')return result('success',`${word}を手に${target}を振り返り、旅で工夫したことを精霊に伝えた。`,'精霊はきみの話にうなずき、森のしるしを差し出した。');
    if(/書く|伝える/.test(v)&&/ペン|鉛筆|筆/.test(word))return result(s.stage===2?'success':'partial',`${word}で${target}についての気持ちを文字にして伝えた。`,s.stage===2?'精霊は言葉を読み、うなずくと、きみへ森のしるしを差し出した。':'書き留めた形が、仕掛けの印と重なった。門は、まだ動かない。');
    if(v==='照らす'&&/ライト|懐中電灯|スマホ|スマートフォン/.test(word))return result(action.target==='darkness'?'success':'partial',`${word}の光を${target}に向け、見えなかったところを照らした。`,action.target==='darkness'?'光が岩肌をすべり、魔物の横を通る安全な道が見えた。':'光の先に、今まで見えなかった細かな形が浮かんだ。');
    if(v==='渡す'&&['monster','spirit'].includes(action.target)&&/パン|コーラ|水|お茶|花|菓子/.test(word))return result('success',`${word}を${target}にそっと差し出し、受け取ってもらった。`,action.target==='monster'?'魔物は表情をゆるめ、大きな体をずらして道をあけた。':'精霊は贈りものにほほえみ、きみへ森のしるしを差し出した。','consume');
    if(/飾る|楽しませる/.test(v)&&/花|葉/.test(word))return result(action.target==='altar'||action.target==='spirit'?'success':'partial',`${word}の色や形を生かして${target}を飾り、目を楽しませた。`,action.target==='altar'||action.target==='spirit'?'精霊は飾りの色にほほえみ、きみへ森のしるしを差し出した。':'飾りの色に視線が向いた。注意は引けたが、通り道は変わらない。');
    return result('failure',`${word}で${target}に「${v}」を試したが、うまく作用しなかった。`,'目の前の状況は変わらない。使った道具は、無事に手元に残った。');
}
export function fallbackReply(s) {
    const records=s.log.filter(l=>l.outcome!=='assist'&&SCENES[l.stage].targets.some(t=>t.name===l.target));
    const words=[...new Set(records.map(l=>l.word))].slice(0,4).join('、')||'身近な道具';
    const memory=records.filter(l=>l.outcome!=='failure').at(-1);
    return `冒険者のきみへ\n\n手紙をありがとう。${words}を使った旅のことが、言葉から伝わってきました。${memory?`${SCENES[memory.stage].title}で${memory.word}を使い、${memory.target}に「${memory.verb}」を試した工夫も、森に小さな変化を残しています。`:''}\n${s.letter.trim()?`「${s.letter.trim().slice(0,100)}」という言葉も、大切に受け取りました。`:''}\n森のしるしが、きみの選んだ道を思い出させてくれますように。\n\n森の精霊より`;
}
