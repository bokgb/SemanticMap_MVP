// AI chooses a small set of actions; these physical limits also apply when offline.
export const ACTION_VERBS=['調べる','動かす','切る','結ぶ','照らす','飾る','渡す','楽しませる','伝える','書く','開ける','直す','守る','戦う','押す','たたく','なぞる','こする','支える','重りにする','見せる'];
export const ACTION_CACHE_KEY='semantic-map-adventure-exhibition-actions-v1';
export const ACTION_GUIDANCE='For each item and target choose up to 3 distinct, natural useful Japanese verbs in order of suitability. Use only allowed verbs and the actual physical properties of this item. Return [] if nothing fits; never fill slots with unrelated actions or generic investigation that does not use the item. Plain scissors cannot illuminate a tablet or cut stone. Bread cannot cut or meaningfully investigate vines. A dumbbell can move vines or act as a weight, never emit light. A pen can trace tablet grooves. Flowers can be offered to a creature or decorate an altar. No arbitrary magic or invented abilities. An action can offer a clue without solving the whole scene.';
export const actionCacheKey=(stage,targetId,item)=>JSON.stringify([stage,targetId,item.id,item.word,item.traits]);
export function sceneActionSchema(scene){return {type:'OBJECT',properties:Object.fromEntries(scene.targets.map(target=>[target.id,{type:'ARRAY',items:{type:'STRING',enum:ACTION_VERBS}}])),required:scene.targets.map(target=>target.id)};}
function abilities(item){
    const word=item?.word||'',traits=(item?.traits||[]).join(' '),all=word+' '+traits;
    return {
        light:/ライト|懐中電灯|ランタン|ろうそく|スマホ|スマートフォン|flashlight|lantern/i.test(word)||/光を出|発光|光源|点灯|照明|emits light|light source/i.test(traits),
        cut:/はさみ|ハサミ|鋏|ナイフ|カッター|剪刀|scissors/i.test(word)||/刃が|刃物|切れる|切断でき/.test(traits),
        write:/ペン|鉛筆|筆|pen|pencil/i.test(word)||/書ける|文字を書|インク/.test(traits),
        tie:/ひも|紐|ロープ|リボン|rope|string/i.test(word)||/結べる|結ぶこと/.test(traits),
        heavy:/ダンベル|おもり|重り|哑铃|dumbbell/i.test(word)||/重い|重量|heavy/i.test(traits),
        rigid:/硬い|固い|金属|木製|プラスチック|hard|rigid/i.test(all)||/ダンベル|ハサミ|はさみ|ペン|鉛筆/.test(word),
        pretty:/花|葉|リボン|flower|leaf/i.test(word)||/きれい|飾れる|美しい|色鮮やか/.test(traits)
    };
}
export function candidateVerbs(item,target){
    if(!item||!target)return [];
    const a=abilities(item),id=target.id,living=['monster','spirit','poco'].includes(id),physical=!living&&!['darkness','memory'].includes(id);
    return ACTION_VERBS.filter(verb=>({
        '調べる':id!=='memory', '動かす':physical, '切る':a.cut&&id==='vines',
        '結ぶ':a.tie&&['vines','gate','altar'].includes(id), '照らす':a.light&&['tablet','gate','darkness','altar'].includes(id),
        '飾る':a.pretty&&(physical||id==='spirit'), '渡す':living, '楽しませる':living,
        '伝える':id==='memory'||id==='spirit'||id==='poco', '書く':a.write&&['tablet','memory'].includes(id),
        '開ける':a.rigid&&id==='gate', '直す':a.rigid&&['gate','altar'].includes(id),
        '守る':id==='poco', '戦う':a.rigid&&id==='monster', '押す':a.rigid&&physical,
        'たたく':a.rigid&&physical, 'なぞる':a.rigid&&['tablet','memory'].includes(id),
        'こする':physical, '支える':a.rigid&&['gate','vines','altar'].includes(id),
        '重りにする':a.heavy&&['gate','vines','altar'].includes(id), '見せる':living
    })[verb]);
}
export function validateActions(result,item,target){
    const allowed=candidateVerbs(item,target),verbs=result?.verbs;
    if(!Array.isArray(verbs)||verbs.length>3||new Set(verbs).size!==verbs.length||verbs.some(v=>!allowed.includes(v)))throw Error('Invalid item-target actions');
    return [...verbs];
}
export function fallbackActions(item,target){
    const a=abilities(item),id=target.id,preferred=[];
    if(a.cut&&id==='vines')preferred.push('切る');
    if(a.light&&['darkness','tablet','gate','altar'].includes(id))preferred.push('照らす');
    if(a.write&&id==='memory')preferred.push('書く','伝える');
    if(a.write&&id==='tablet')preferred.push('なぞる','調べる');
    if(a.cut&&id==='tablet')preferred.push('なぞる','こする');
    if(a.heavy&&id==='vines')preferred.push('重りにする','動かす');
    if(a.heavy&&id==='gate')preferred.push('押す','開ける');
    if(a.pretty&&['altar','tablet','spirit'].includes(id))preferred.push('飾る');
    if(['monster','spirit','poco'].includes(id))preferred.push('渡す','見せる');
    return [...new Set(preferred)].filter(v=>candidateVerbs(item,target).includes(v)).slice(0,3);
}
