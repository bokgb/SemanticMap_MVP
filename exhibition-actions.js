// AI chooses a small set of actions; these physical limits also apply when offline.
export const ACTION_VERBS=['調べる','動かす','切る','結ぶ','照らす','飾る','渡す','楽しませる','伝える','書く','開ける','直す','戦う','押す','たたく','なぞる','こする','支える','重りにする','見せる','包む'];
export const MAX_ACTIONS=5;
export const ACTION_CACHE_KEY='semantic-map-adventure-exhibition-actions-v1';
export const CUSTOM_VERB='工夫する';
export const isCompanion=item=>item?.kind==='companion';
export const validCustomIdea=idea=>typeof idea==='string'&&idea.trim().length>0&&idea.trim().length<=60;
export const ACTION_GUIDANCE='For each item and target choose up to 5 distinct, physically coherent Japanese actions in order of suitability. The count is flexible: offer fewer when fewer actions fit, and never pad the list to five. These are ATTEMPTS, not guaranteed solutions: allow probing, making sounds, wiping, supporting, tying and social uses when the real item supports them, even if they may fail or only reveal a clue. Use only allowed verbs and actual physical properties. Return [] only if no coherent shortcut fits; never fill slots with unrelated actions or generic investigation that ignores the item. Plain scissors cannot illuminate a tablet or cut stone, but can trace or tap it. Bread cannot cut vines. A dumbbell can shift vines, support something, knock on stone or act as a weight, never emit light. Cloth can wipe dust, tie, decorate or be shown to an NPC. Any item can help tell a memory about the journey. For kind:companion, the photo summons a one-use helper, not a handheld object: actions mean asking that helper to act. Use its listed assistance or one modest listed fictional power; ordinary people can move/support things, investigate and talk. Never give the companion itself away, use a person as a weight, or invent an omnipotent power. For kind:item, no arbitrary magic or invented abilities. When kind:companion faces monster, include 戦う as a valid attempt using its listed assistance or signature ability; a friendly guardian does not remove the player’s choice to fight. Offer different approaches rather than synonyms for one correct answer.';
export const actionCacheKey=(stage,targetId,item)=>JSON.stringify([stage,targetId,item.id,item.word,item.traits,item.kind||'item','goals-1']);
export function sceneActionSchema(scene){return {type:'OBJECT',properties:Object.fromEntries(scene.targets.map(target=>[target.id,{type:'ARRAY',items:{type:'STRING',enum:ACTION_VERBS}}])),required:scene.targets.map(target=>target.id)};}
function abilities(item){
    const word=item?.word||'',traits=(item?.traits||[]).join(' '),all=word+' '+traits;
    return {
        light:/ライト|懐中電灯|ランタン|ろうそく|スマホ|スマートフォン|flashlight|lantern/i.test(word)||/光を出|発光|光源|点灯|照明|emits light|light source/i.test(traits),
        cut:/はさみ|ハサミ|鋏|ナイフ|カッター|剪刀|scissors/i.test(word)||/刃が|刃物|切れる|切断でき/.test(traits),
        write:/ペン|鉛筆|筆|pen|pencil/i.test(word)||/書ける|文字を書|インク/.test(traits),
        tie:/ひも|紐|ロープ|リボン|ハンカチ|タオル|rope|string/i.test(word)||/結べる|結ぶこと/.test(traits),
        cloth:/ハンカチ|タオル|布|handkerchief|cloth|towel/i.test(all)||/拭ける|吸水|布製/.test(traits),
        heavy:/ダンベル|おもり|重り|哑铃|dumbbell/i.test(word)||/重い|重量|heavy/i.test(traits),
        rigid:/硬い|固い|金属|木製|プラスチック|hard|rigid/i.test(all)||/ダンベル|ハサミ|はさみ|ペン|鉛筆/.test(word),
        pretty:/花|葉|リボン|flower|leaf/i.test(word)||/きれい|飾れる|美しい|色鮮やか/.test(traits)
    };
}
export function candidateVerbs(item,target){
    if(!item||!target)return [];
    const a=abilities(item),id=target.id,living=['monster','spirit'].includes(id),physical=!living&&!['darkness','memory'].includes(id);
    if(isCompanion(item))return ACTION_VERBS.filter(verb=>({
        '調べる':id!=='memory','動かす':physical,'切る':a.cut&&id==='vines',
        '照らす':a.light&&['tablet','gate','darkness','altar','glow','monster'].includes(id),
        '楽しませる':living,'伝える':living||id==='memory','開ける':id==='gate',
        '押す':physical,'たたく':physical,'なぞる':id==='tablet','こする':physical,
        '支える':['gate','vines','altar','glow'].includes(id),'戦う':id==='monster',
        '書く':a.write&&['tablet','memory'].includes(id),'結ぶ':a.tie&&['vines','gate','altar','glow'].includes(id),
        '包む':a.cloth&&['glow','altar'].includes(id)
    })[verb]);
    return ACTION_VERBS.filter(verb=>({
        '調べる':id!=='memory', '動かす':physical, '切る':a.cut&&id==='vines',
        '結ぶ':a.tie&&['vines','gate','altar','glow'].includes(id), '照らす':a.light&&['tablet','gate','darkness','altar','glow','monster'].includes(id),
        '飾る':(a.pretty||a.tie||a.cloth)&&(physical||id==='spirit'), '渡す':living, '楽しませる':living,
        '伝える':id==='memory'||id==='spirit', '書く':a.write&&['tablet','memory'].includes(id),
        '開ける':a.rigid&&id==='gate', '直す':(a.rigid||a.tie||a.cloth)&&['gate','altar','glow'].includes(id),
        '戦う':a.rigid&&id==='monster', '押す':a.rigid&&physical,
        'たたく':a.rigid&&physical, 'なぞる':(a.rigid||a.tie)&&['tablet','memory'].includes(id),
        'こする':physical, '支える':(a.rigid||a.cloth||a.tie)&&['gate','vines','altar','glow'].includes(id),
        '重りにする':a.heavy&&['gate','vines','altar'].includes(id), '見せる':living, '包む':a.cloth&&['glow','altar'].includes(id)
    })[verb]);
}
export function validateActions(result,item,target){
    const allowed=candidateVerbs(item,target),verbs=result?.verbs;
    if(!Array.isArray(verbs)||verbs.length>MAX_ACTIONS||new Set(verbs).size!==verbs.length||verbs.some(v=>!allowed.includes(v)))throw Error('Invalid item-target actions');
    return [...verbs];
}
export function fallbackActions(item,target){
    const a=abilities(item),id=target.id,preferred=[];
    if(isCompanion(item)){
        if(id==='monster')preferred.push('戦う');
        if(a.cut&&id==='vines')preferred.push('切る');
        if(a.light)preferred.push('照らす');
        if(['gate','glow','altar'].includes(id))preferred.push('支える');
        if(id==='vines')preferred.push('動かす');
        if(['monster','spirit','memory'].includes(id))preferred.push('伝える','楽しませる');
        preferred.push('調べる');
        return preferred.filter(v=>candidateVerbs(item,target).includes(v)).slice(0,MAX_ACTIONS);
    }
    if(a.cut&&id==='vines')preferred.push('切る');
    if(a.light&&['darkness','tablet','gate','altar','glow','monster'].includes(id))preferred.push('照らす');
    if(a.cloth&&['glow','altar'].includes(id))preferred.push('包む');
    if(a.tie&&id==='glow')preferred.push('結ぶ','支える');
    if(a.write&&id==='memory')preferred.push('書く','伝える');
    if(a.write&&id==='tablet')preferred.push('なぞる','調べる');
    if(a.cut&&id==='tablet')preferred.push('なぞる','こする');
    if(a.heavy&&id==='vines')preferred.push('重りにする','動かす');
    if(a.heavy&&id==='gate')preferred.push('押す','開ける');
    if(a.tie&&['vines','gate','altar'].includes(id))preferred.push('結ぶ');
    if(a.cloth&&['tablet','gate','altar'].includes(id))preferred.push('こする');
    if(a.pretty&&['altar','tablet','spirit'].includes(id))preferred.push('飾る');
    if(a.rigid&&id==='vines')preferred.push('支える','動かす');
    if(a.rigid&&['gate','altar','glow'].includes(id))preferred.push('支える');
    if(a.rigid&&['tablet','gate','altar'].includes(id))preferred.push('たたく','こする');
    if(a.tie&&id==='tablet')preferred.push('なぞる','こする');
    if((a.cloth||a.tie)&&id==='altar')preferred.push('飾る');
    if(id==='memory')preferred.push('伝える');
    if(['monster','spirit'].includes(id))preferred.push('渡す','見せる','楽しませる');
    return [...new Set(preferred)].filter(v=>candidateVerbs(item,target).includes(v)).slice(0,MAX_ACTIONS);
}
export function availableActions(prepared,item,target){
    const proposed=prepared?.verbs||[];
    // Keep this player choice even when an older AI cache has three social actions.
    const required=isCompanion(item)&&target?.id==='monster'?['戦う']:[];
    return {verbs:[...new Set([...required,...proposed,...fallbackActions(item,target)])].slice(0,MAX_ACTIONS),source:proposed.length?'ai':'fallback'};
}
