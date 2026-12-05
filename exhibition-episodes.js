// Each place has one goal. Different grounded actions may solve that goal directly.
// Old change names remain readable so existing adventure saves keep their discoveries.
export const WORLD_CHANGES=['none','gate-ready','rune-read','gate-unlatched','enter-quiet','enter-force','guardian-calm','lantern-sheltered','path-found','path-secured','escort-light','leave-guardian','wind-blocked','exit-mark-found','light-connected','exit-aligned','spirit-guidance'];
export const CHANGE_HINTS={
    none:'The main goal remains unresolved. Show the concrete response, without inventing a new obstacle.',
    'gate-ready':'A clue: the vines are loosened and the handle is reachable. No extra stone, lock, key or task exists. The player can open the gate next.',
    'rune-read':'A clue: the lower instruction is 取っ手を左へ. The player now knows how to open the gate without cutting vines. No additional prerequisite. This is a clue, so use outcome:partial.',
    'enter-quiet':'GOAL ACHIEVED. The selected tool clears the vines or operates the gate. The way through is open. Show that immediate consequence; no extra opening choice or obstacle is required.',
    'enter-force':'GOAL ACHIEVED. The selected tool forces the gate or vines aside with a loud sound. The way through is open. Noise is a story consequence, not another mandatory task.',
    'guardian-calm':'A clue: the slime is willing to help. If its help already allows passage, use leave-guardian instead and count the goal as achieved.',
    'lantern-sheltered':'A clue: the lamp is better protected. If the photographed tool actually protects it, use escort-light: carrying it out is the immediate consequence, not another puzzle.',
    'path-found':'A clue about an alternate passage. If the selected light/tool makes the route usable, use leave-guardian: walking it is the immediate consequence. No slippery ledge or required handrail exists.',
    'escort-light':'GOAL ACHIEVED. This photographed tool protects the cracked lantern, so the player can walk out with the small spirit and slime. No separate path search, guard-calming, footing or escort requirement.',
    'leave-guardian':'GOAL ACHIEVED. The tool makes a usable route through the cave: illuminate the side passage, reasonably persuade/distract the guardian, or use a suitable attack to make it retreat from the passage. A companion may use its listed characteristic power, such as electricity. The guardian and lamp stay behind. No separate repair or crossing step.',
    'wind-blocked':'A clue about protecting the altar ember. If the tool really fixes the windshield, use light-connected: the existing ember can light the altar immediately, with no ring requirement.',
    'exit-mark-found':'A clue: the ring arrow points LEFT. The player can turn it to open a return path. This is an alternative to lighting the altar, not a second required repair.',
    'light-connected':'GOAL ACHIEVED. The tool protects the existing ember or restores the altar lamp; the forest spirit opens the return path and gives the forest token. No separate arrow/ring requirement.',
    'exit-aligned':'GOAL ACHIEVED. The tool reveals or operates the exit mechanism; the ring turns as the immediate consequence and a return path opens. This alternative does not require fixing the windshield.',
    'spirit-guidance':'GOAL ACHIEVED. A concrete use of the photographed item to communicate, share a relevant memory, or make an appropriate gift earns guidance from the existing forest spirit. It gives the forest token and reveals the way home. No mandatory altar repairs. Mere unrelated talking or an arbitrary gift is not guaranteed success.'
};
export function episodeFacts(state){
    const changes=new Set(state.log.map(l=>l.worldChange).filter(Boolean));
    for(const l of state.log){
        if(l.worldChange!==undefined||['failure','assist'].includes(l.outcome))continue;
        if(l.storyTags?.includes('rune'))changes.add('rune-read');
        if(l.storyTags?.includes('cut')||l.stage===0&&l.target==='つる'&&l.verb==='切る')changes.add('gate-ready');
        if(l.stage===1&&l.storyTags?.includes('friend'))changes.add('guardian-calm');
        if(l.storyTags?.includes('rescued'))changes.add('escort-light');
    }
    return {gateReady:changes.has('gate-ready')||changes.has('rune-read')||changes.has('gate-unlatched'),gateUnlatched:changes.has('gate-unlatched'),rune:changes.has('rune-read'),
        force:changes.has('enter-force')||state.log.some(l=>l.stage===0&&l.storyTags?.includes('noise')),quiet:changes.has('enter-quiet'),calm:changes.has('guardian-calm')||state.log.some(l=>l.stage===1&&l.target==='魔物'&&l.outcome==='success'&&/渡す|見せる|楽しませる|伝える/.test(l.verb)),
        sheltered:changes.has('lantern-sheltered')||changes.has('escort-light'),path:changes.has('path-found')||changes.has('path-secured'),pathSecured:changes.has('path-secured'),rescued:changes.has('escort-light'),
        bypass:changes.has('leave-guardian'),windBlocked:changes.has('wind-blocked')||changes.has('light-connected'),markFound:changes.has('exit-mark-found')||changes.has('exit-aligned')};
}
export function episodeGoal(state,stage=state.stage){
    const f=episodeFacts(state),step=state.log.some(l=>l.stage===stage&&l.worldChange&&l.worldChange!=='none')?1:0;
    if(stage===0)return {label:'門の向こうへ進む',next:f.rune?'石碑には「取っ手を左へ」。この手順でも、道具でつるをどかしても進めそうだ。':f.gateReady?'つるがゆるみ、取っ手に手が届く。門を開けて進もう。':'つるをどかす、門を動かす、石碑で開け方を知る。きみの道具なら、どう進める？',step};
    if(stage===1)return {label:'洞窟の先へ進む',next:f.sheltered||f.calm||f.path?'進める方法が見えてきた。この手がかりを使って、洞窟の先へ進もう。':'スライムに道をあけてもらう、灯を守って案内してもらう、暗い横道を照らす。どの方法で進もう？',step};
    return {label:'森の帰り道をひらく',next:f.windBlocked?'風よけが火種を守っている。この火を灯につないで、帰り道をひらこう。':f.markFound?'出口の印は左向き。この向きに輪を回せば、帰り道がひらく。':'祭壇の火を守る、輪の仕掛けを動かす、精霊に道を教えてもらう。どの方法でも、帰り道をひらける。',step};
}
export function allowedWorldChanges(state,action){
    if(state.cleared[state.stage])return ['none'];
    if(state.stage===0)return action.target==='tablet'?['none','rune-read']:['none','gate-ready','enter-quiet','enter-force'];
    if(state.stage===1)return action.target==='monster'?['none','guardian-calm','leave-guardian','escort-light']:action.target==='glow'?['none','lantern-sheltered','escort-light','leave-guardian']:['none','path-found','leave-guardian'];
    return ['spirit','memory'].includes(action.target)?['none','spirit-guidance','exit-mark-found','exit-aligned']:['none','wind-blocked','exit-mark-found','light-connected','exit-aligned'];
}
export const isSceneExit=(stage,change)=>[['enter-quiet','enter-force'],['escort-light','leave-guardian'],['light-connected','exit-aligned','spirit-guidance']][stage]?.includes(change)||false;
export function inferWorldChange(state,action,result){
    if(result.outcome==='failure')return 'none';
    const allowed=allowedWorldChanges(state,action),v=action.verb;
    if(typeof result.worldChange==='string')return allowed.includes(result.worldChange)?result.worldChange:'none';
    if(state.stage===0){if(action.target==='tablet')return 'rune-read';return result.outcome==='success'?/押す|たたく|戦う/.test(v)?'enter-force':'enter-quiet':v==='調べる'?'none':'gate-ready';}
    if(state.stage===1){if(result.outcome==='success')return action.target==='glow'?'escort-light':'leave-guardian';return action.target==='monster'?'guardian-calm':action.target==='darkness'?'path-found':'none';}
    if(result.outcome==='success')return ['spirit','memory'].includes(action.target)?'spirit-guidance':v==='照らす'?'exit-aligned':'light-connected';
    return action.target==='altar'?/支える|結ぶ|包む|直す/.test(v)?'wind-blocked':v==='照らす'?'exit-mark-found':'none':'none';
}
export function episodeResult(state,action,result){
    let worldChange=inferWorldChange(state,action,result);
    // A partial observation cannot silently finish a goal, even in an inconsistent AI response.
    if(result.outcome!=='success'&&isSceneExit(state.stage,worldChange))worldChange=({'enter-quiet':'gate-ready','enter-force':'gate-ready','escort-light':'lantern-sheltered','leave-guardian':action.target==='monster'?'guardian-calm':'path-found','light-connected':'wind-blocked','exit-aligned':'exit-mark-found'})[worldChange]||'none';
    const terminal=isSceneExit(state.stage,worldChange),outcome=terminal?'success':result.outcome==='failure'?'failure':'partial';
    const after={...state,log:[...state.log,{stage:state.stage,worldChange}]};
    return {...result,worldChange,outcome,nextHook:terminal?'':episodeGoal(after).next};
}
