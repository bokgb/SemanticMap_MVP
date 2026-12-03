// Exhibition rules are independent of the experiment and research stores.
export const SAVE_KEY = 'semantic-map-adventure-exhibition-v01';
export const SCENES = [
    {id:'ruins',title:'古びた遺跡',lead:'森の奥に、閉ざされた石の門。すき間から、小さな光がもれている。',goal:'遺跡に入る道を見つけよう。',hint:'石碑の文字を見つけたり、門の仕掛けを動かしたりしてみよう。',partial:'門のすき間が光り、石碑の文字が見えてきた。',done:'石の門がゆっくり開く。奥へ続く道が現れた！',targets:[{id:'gate',name:'石の門',verbs:['開ける','調べる','直す']},{id:'tablet',name:'石碑',verbs:['調べる','照らす','飾る']},{id:'vines',name:'つる',verbs:['動かす','切る','調べる','結ぶ']}]},
    {id:'cave',title:'魔物の洞窟',lead:'暗い洞窟で、魔物が道をふさいでいる。でも、なんだかさびしそう。',goal:'魔物のいる洞窟を通り抜けよう。',hint:'戦うだけが答えじゃない。食べものを渡す、光で道を探す方法もあるよ。',partial:'洞窟に光が差し、魔物がこちらを気にしはじめた。',done:'魔物が手をふり、明るくなった道をあけてくれた！',targets:[{id:'monster',name:'魔物',verbs:['渡す','戦う','楽しませる']},{id:'darkness',name:'暗い道',verbs:['照らす','調べる']},{id:'poco',name:'ポコ',verbs:['守る','渡す']}]},
    {id:'altar',title:'精霊の祭壇',lead:'森の精霊が待っていた。「きみの世界のものを、見せてくれる？」',goal:'精霊に気持ちを伝えて、森のしるしをもらおう。',hint:'花で飾る、ペンで気持ちを書く。あなたらしい使い方を考えてみよう。',partial:'祭壇の光が増え、精霊がほほえんだ。',done:'精霊がうなずき、森のしるしをくれた。冒険は大成功！',targets:[{id:'spirit',name:'精霊',verbs:['渡す','楽しませる','伝える']},{id:'altar',name:'祭壇',verbs:['飾る','照らす','直す']},{id:'memory',name:'冒険の思い出',verbs:['書く','伝える']}]}
];
export const SAMPLES = [
    {word:'ペン',kana:'ぺん',traits:['細い','書ける','硬い'],photo:'assets/sample-photos/pen.jpg'},
    {word:'パン',kana:'ぱん',traits:['食べられる','やわらかい'],photo:'assets/sample-photos/bread.jpg'},
    {word:'花',kana:'はな',traits:['きれい','飾れる'],photo:'assets/sample-photos/flower.jpg'},
    {word:'葉っぱ',kana:'はっぱ',traits:['軽い','緑','飾れる'],photo:'assets/sample-photos/leaf.jpg'},
    {word:'コーラ',kana:'こーら',traits:['飲める','液体','容器'],photo:'assets/sample-photos/cola.png'}
];
export const freshState = () => ({version:1,phase:'intro',openingStep:null,stage:-1,shots:3,prepared:0,bag:[],log:[],attempts:[0,0,0],progress:[0,0,0],cleared:[false,false,false],letter:'',reply:'',replySource:'',startedAt:Date.now()});
export function validItem(item) {
    return item && typeof item.id==='string' && typeof item.word==='string' && item.word.trim().length>0 && item.word.length<=30 && typeof item.kana==='string' && item.kana.length<=40 && Array.isArray(item.traits) && item.traits.length<=6 && item.traits.every(t=>typeof t==='string'&&t.length<=40) && typeof item.photo==='string' && item.photo.length<500000 && (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(item.photo)||SAMPLES.some(s=>s.photo===item.photo));
}
export function restoreState(raw) {
    try {
        const s=JSON.parse(raw);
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
    if(!r||!['success','partial','failure'].includes(r.outcome)||!['keep','consume','transform','damage'].includes(r.itemEffect)||typeof r.narrative!=='string'||!r.narrative.trim()||r.narrative.length>240||typeof r.poco!=='string'||!r.poco.trim()||r.poco.length>120||typeof r.newName!=='string'||r.newName.length>30)throw Error('Invalid judgment');
    if(['transform','damage'].includes(r.itemEffect)&&!r.newName.trim())throw Error('Missing transformed name');
    if(context&&(typeof r.toolUse!=='string'||!r.toolUse.trim()||r.toolUse.length>120||!r.toolUse.includes(context.word)||!r.toolUse.includes(context.target)))throw Error('Missing tool or target in action');
    if(context&&/ダンベル|哑铃/.test(context.word)&&!/(光|反射)/.test((context.traits||[]).join(' '))&&/照ら|発光|光を出/.test(r.toolUse+' '+r.narrative))throw Error('The photographed weight is not a light source');
    return r;
}
export function applyJudgment(s,{target,verb,itemId},r,source) {
    const scene=SCENES[s.stage],object=scene?.targets.find(t=>t.id===target),item=s.bag.find(i=>i.id===itemId);
    if(s.phase!=='play'||s.cleared[s.stage]||s.attempts[s.stage]>=50||!object?.verbs.includes(verb)||!item)return false;
    validateJudgment(r);s.attempts[s.stage]++;
    s.progress[s.stage]=Math.min(2,s.progress[s.stage]+(r.outcome==='success'?2:r.outcome==='partial'?1:0));
    s.cleared[s.stage]=s.progress[s.stage]>=2;
    const sentence=`${item.word}で、${object.name}に「${verb}」を試した。`;
    s.log.push({stage:s.stage,word:item.word,target:object.name,verb,sentence,toolUse:typeof r.toolUse==='string'?r.toolUse.slice(0,120):'',outcome:r.outcome,narrative:r.narrative,source,effect:r.outcome==='failure'?'keep':r.itemEffect});
    if(r.outcome!=='failure'){
        if(r.itemEffect==='consume')s.bag=s.bag.filter(i=>i.id!==itemId);
        if(['transform','damage'].includes(r.itemEffect)){item.word=r.newName;item.kana='';item.traits=r.itemEffect==='damage'?['壊れている']:['変化した'];}
    }
    return true;
}
export function assist(s) {
    if(s.phase!=='play'||s.cleared[s.stage]||s.attempts[s.stage]<2)return false;
    s.cleared[s.stage]=true;s.progress[s.stage]=2;
    s.log.push({stage:s.stage,word:'ポコの協力',target:SCENES[s.stage].title,verb:'協力する',sentence:'ポコと一緒に、別の道を見つけた。',outcome:'assist',narrative:SCENES[s.stage].done,source:'assist',effect:'keep'});return true;
}
// The fallback is deliberately small and visible; arbitrary objects still go to AI.
export function fallbackJudgment(s,action) {
    const item=s.bag.find(i=>i.id===action.itemId),word=item?.word||'',v=action.verb;
    const target=SCENES[s.stage]?.targets.find(t=>t.id===action.target)?.name||'';
    const result=(outcome,toolUse,narrative,itemEffect='keep')=>({outcome,toolUse,narrative,itemEffect,newName:'',poco:outcome==='success'?`${word}の使い方、ぴったりだったね！`:outcome==='partial'?`${word}が役に立ったね。あと少し！`:`${word}の別の使い方も考えてみよう。`});
    if(action.target==='vines'&&v==='切る'&&/はさみ|ハサミ|鋏|ナイフ|カッター|剪刀/.test(word))return result('success',`${word}の刃で${target}を切り、門の取っ手から取りのぞいた。`,'取っ手が動かせるようになり、門を開けられた。');
    if(action.target==='vines'&&v==='動かす'&&/ダンベル|おもり|重り|哑铃/.test(word))return result('partial',`${word}を重りにして${target}を引っぱり、石碑にかかる部分をずらした。`,'隠れていた石碑の文字が見えた。');
    if(action.target==='gate'&&v==='開ける'&&/ダンベル|おもり|重り|哑铃/.test(word))return result('partial',`${word}を${target}に押し当て、重さをかけて動かそうとした。`,'門が少し動き、小さなすき間ができた。');
    if(action.target==='tablet'&&v==='調べる'&&/ペン|鉛筆|筆/.test(word))return result('partial',`${word}の先で${target}の溝をたどり、かすれた文字を確かめた。`,'門の仕掛けを動かす手がかりが見つかった。');
    if(/書く|伝える/.test(v)&&/ペン|鉛筆|筆/.test(word))return result('success',`${word}で${target}についての気持ちを文字にして伝えた。`,'精霊が文字を読み、うれしそうにうなずいた。');
    if(v==='照らす'&&/ライト|懐中電灯|スマホ|スマートフォン/.test(word))return result(action.target==='darkness'?'success':'partial',`${word}の光を${target}に向け、見えなかったところを照らした。`,action.target==='darkness'?'足元の道が見え、安全に洞窟を通れるようになった。':'隠れていた細かな形が見えた。');
    if(v==='渡す'&&/パン|コーラ|水|お茶|花|菓子/.test(word))return result(action.target==='poco'?'partial':'success',`${word}を${target}に差し出し、受け取ってもらった。`,action.target==='monster'?'魔物がよろこんで、道をあけてくれた。':action.target==='spirit'?'気持ちが伝わり、精霊が森のしるしをくれた。':'ポコが元気になった。通り道はまだ探す必要がある。','consume');
    if(/飾る|楽しませる/.test(v)&&/花|葉/.test(word))return result(action.target==='altar'||action.target==='spirit'?'success':'partial',`${word}の色や形を生かして${target}を飾り、目を楽しませた。`,action.target==='altar'||action.target==='spirit'?'精霊が飾りを気に入り、森のしるしをくれた。':'まわりが明るい雰囲気になった。');
    return result('failure',`${word}で${target}に「${v}」を試したが、有効な使い方は見つからなかった。`,'道具はそのまま。別の組み合わせを試してみよう。');
}
export function fallbackReply(s) {
    const words=[...new Set(s.log.filter(l=>l.outcome!=='assist').map(l=>l.word))].slice(0,4).join('、')||'いろいろなもの';
    const memory=s.log.filter(l=>l.outcome!=='assist').at(-1);
    return `冒険の友だちへ\n\n${words}をぼくの世界に届けてくれて、ありがとう。${memory?`${SCENES[memory.stage].title}で、${memory.word}を使って「${memory.verb}」を試したこと、忘れないよ。`:''}\n${s.letter.trim()?`「${s.letter.trim().slice(0,100)}」という手紙も、うれしかった。`:''}\nうまくいったことも、工夫したことも、全部ぼくらの冒険だね。また一緒に、まだ知らない道を探そう！\n\nポコより`;
}
