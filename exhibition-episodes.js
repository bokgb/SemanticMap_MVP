// Small, durable world changes. AI describes the action; these facts govern progress.
export const WORLD_CHANGES=['none','gate-ready','rune-read','gate-unlatched','enter-quiet','enter-force','guardian-calm','lantern-sheltered','path-found','path-secured','escort-light','leave-guardian','wind-blocked','exit-mark-found','light-connected','exit-aligned'];
export const CHANGE_HINTS={
    none:'No durable change. Describe the observed response, keep the current obstacle unresolved.',
    'gate-ready':'The handle is accessible. Through the EXISTING NARROW GAP a slime shields a flickering lamp. A stone is now visible jammed in the bottom hinge, preventing opening. The player remains OUTSIDE. Next solve the jam with a photographed tool, without extinguishing the visible lamp.',
    'rune-read':'Dust is cleared: the lower instruction says 取っ手を左へ. This is ALSO the direction to align the altar ring later. Through an existing gap a slime shields a lamp. The handle is accessible, but a stone jammed in the bottom hinge still prevents opening. Reading is not physically removing that stone.',
    'gate-unlatched':'AFTER the handle was revealed, this photographed tool removes the stone jammed in the bottom hinge (leverage, pulling, shifting, durable support). The gate can now move but is not open. Choose quiet or forceful entry next. Never solve both revealing and unjamming in one action.',
    'enter-quiet':'After an earlier discovery, the player opens the gate slowly, shielding the draft. The cave guardian will not be alerted.',
    'enter-force':'After an earlier discovery, the player pushes the gate wide. A noisy gust alerts the cave guardian.',
    'guardian-calm':'The guardian trusts the player enough to approach. The cracked lantern is NOT repaired. Merely talking or giving a gift cannot repair the lamp or cross the cave.',
    'lantern-sheltered':'The crack is durably sheltered AFTER this action, including after a one-use companion leaves. The lamp is steady. A dark path and a slippery ledge still separate everyone from the exit; discover and secure the path before carrying the lamp.',
    'path-found':'The route is illuminated or probed. A SLIPPERY NARROW LEDGE beside the cave wall is now visible. The player has NOT crossed it. Use a photographed tool to secure handholds/footing before crossing; do not invent a bridge, chest, or another room.',
    'path-secured':'AFTER discovering the ledge, a tool secures footing/handholds along the cave wall (rope fastened as a handline, durable support, drying/gripping the slippery surface). This must remain safe after a one-use companion leaves. The player can now choose to leave alone, or escort the guardian ONLY if the lantern has also been sheltered.',
    'escort-light':'The player and guardian shelter and carry the lamp along the cave wall. The small spirit is rescued and may help at the altar.',
    'leave-guardian':'The player crosses the located side path alone. The guardian stays with the lamp; it cannot later appear as a travelling helper.',
    'wind-blocked':'The altar wind shield is durably secured. Its ember remains. The OTHER requirement is to reveal which direction the altar ring must turn: LEFT. If not yet discovered, do that next. Do not light the altar or finish the adventure.',
    'exit-mark-found':'The arrow pointing LEFT on the altar ring is now visible. The OTHER requirement is to repair the broken wind shield, if not already done. Only when BOTH are done can the player align the ring and connect the flame. Finding the arrow alone never clears the scene.',
    'light-connected':'The protected altar flame is connected. The forest spirit gives the player the forest token and a return path opens.',
    'exit-aligned':'The previously revealed mark is aligned. The forest spirit gives the player the forest token and a return path opens.'
};
export function episodeFacts(state){
    const changes=new Set(state.log.map(l=>l.worldChange).filter(Boolean));
    // Saves from before episodes keep the discoveries they actually made.
    for(const l of state.log){
        if(l.worldChange!==undefined||['failure','assist'].includes(l.outcome))continue;
        if(l.storyTags?.includes('rune'))changes.add('rune-read');
        if(l.storyTags?.includes('cut')||l.stage===0&&l.target==='つる'&&l.verb==='切る')changes.add('gate-ready');
        if(l.stage===1&&l.storyTags?.includes('friend'))changes.add('guardian-calm');
        if(l.storyTags?.includes('rescued'))changes.add('escort-light');
    }
    return {gateReady:changes.has('gate-ready')||changes.has('rune-read'),gateUnlatched:changes.has('gate-unlatched'),rune:changes.has('rune-read'),
        force:changes.has('enter-force')||state.log.some(l=>l.stage===0&&l.storyTags?.includes('noise')),quiet:changes.has('enter-quiet'),calm:changes.has('guardian-calm'),
        sheltered:changes.has('lantern-sheltered'),path:changes.has('path-found'),pathSecured:changes.has('path-secured'),rescued:changes.has('escort-light'),
        bypass:changes.has('leave-guardian'),windBlocked:changes.has('wind-blocked'),markFound:changes.has('exit-mark-found')};
}
export function episodeGoal(state,stage=state.stage){
    const f=episodeFacts(state);
    if(stage===0)return f.gateUnlatched?{label:'灯を見ながら、どう入ろう？',next:'門が動くようになった。灯に風を当てずに入れるだろうか？',step:1}:f.gateReady?{label:'門の下に挟まった石をどかす',next:'取っ手は動くのに、門が開かない。下のすき間に石が挟まっている。写真の道具でどかせる？',step:1}:{label:'門を開ける手がかりを探す',next:'つるの下の取っ手か、石碑の下の印を調べよう。',step:0};
    if(stage===1){
        if(f.pathSecured)return {label:f.sheltered?'灯も連れていこう':'ひとりで進む？ 灯も助ける？',next:f.sheltered?'足場と灯の準備ができた。スライムたちと洞窟の先へ進もう。':'足場は安全になった。ひとりで進むか、割れたランタンも直して連れていこう。',step:1};
        if(f.path)return {label:'すべる足場を、安全にする',next:'道は見えたが、足場がすべる。道具で手すりを作るか、足元を安定させられそうだ。',step:1};
        if(f.sheltered)return {label:'灯を運ぶ道を探す',next:'灯は守れた。でも出口までの道が暗い。まず足元を確かめよう。',step:1};
        if(f.calm)return {label:'灯と、暗い道を調べる',next:'近づけるようになった。割れたランタンを守り、先へ続く道も確かめよう。',step:1};
        return {label:f.force?'まず警戒を解こう':'灯の危機を、どう切り抜ける？',next:f.force?'大きな音でスライムが警戒中。安心させるか、別の道を探そう。':'割れた灯を守る、相手を安心させる、横道を探す。どうしよう？',step:0};
    }
    if(f.windBlocked&&f.markFound)return {label:'印の向きに、輪を回す',next:'風よけは直った。見えた矢印は左向き。輪を合わせて、火をつなごう。',step:1};
    if(f.markFound)return {label:'火をつなぐ前に、風を止める',next:'左向きの印はわかった。でも風よけが壊れている。写真の道具で固定しよう。',step:1};
    if(f.windBlocked)return {label:'輪を回す向きを調べる',next:f.rune?'風は止まった。輪には遺跡と同じ印。石碑で覚えた向きが使えそうだ。':'風は止まった。暗い輪の内側に印がある。光を当てるか、形を確かめよう。',step:1};
    return {label:'風よけと、輪の印を調べる',next:'風よけが壊れ、輪の印も暗い。道具で風を止め、回す向きを調べよう。',step:0};
}
export function episodeTasks(state){
    const f=episodeFacts(state);
    return state.stage===0?[{label:'取っ手',done:f.gateReady},{label:'挟まった石',done:f.gateUnlatched}]:state.stage===1?[{label:'道を見つける',done:f.path},{label:'足場',done:f.pathSecured},{label:'灯を守る',done:f.sheltered}]:[{label:'風よけ',done:f.windBlocked},{label:'輪の印',done:f.markFound}];
}
export function allowedWorldChanges(state,action){
    const f=episodeFacts(state),target=action.target,v=action.verb,allowed=['none'];
    if(state.stage===0){
        if(target==='tablet'&&!f.rune&&/調べる|なぞる|こする|書く|照らす|工夫する/.test(v))allowed.push('rune-read');
        if(!f.gateReady&&['gate','vines'].includes(target)&&v!=='調べる')allowed.push('gate-ready');
        if(f.gateReady&&!f.gateUnlatched&&target==='gate'&&/支える|重りにする|結ぶ|直す|開ける|押す|動かす|工夫する/.test(v))allowed.push('gate-unlatched');
        if(f.gateUnlatched&&target==='gate'&&/開ける|押す|動かす|工夫する/.test(v))allowed.push('enter-quiet','enter-force');
    }else if(state.stage===1){
        const alert=f.force&&!f.calm;
        if(!f.calm&&['monster','glow'].includes(target)&&!/戦う|たたく/.test(v))allowed.push('guardian-calm');
        if(target==='glow'&&!alert&&!f.sheltered&&!['調べる','照らす'].includes(v))allowed.push('lantern-sheltered');
        if(target==='darkness'&&!f.path)allowed.push('path-found');
        if(target==='darkness'&&f.path&&!f.pathSecured&&/支える|結ぶ|こする|直す|動かす|工夫する/.test(v))allowed.push('path-secured');
        if(target==='glow'&&f.sheltered&&f.pathSecured&&v==='工夫する')allowed.push('escort-light');
        if(target==='darkness'&&f.pathSecured&&v==='工夫する')allowed.push('leave-guardian');
    }else if(state.stage===2){
        if(target==='altar'&&!f.windBlocked&&/支える|結ぶ|包む|直す|工夫する/.test(v))allowed.push('wind-blocked');
        if(['altar','memory'].includes(target)&&!f.markFound&&/照らす|調べる|なぞる|工夫する/.test(v))allowed.push('exit-mark-found');
        if(target==='altar'&&f.windBlocked&&f.markFound&&/照らす|工夫する/.test(v))allowed.push('light-connected');
        if(['altar','memory'].includes(target)&&f.windBlocked&&f.markFound&&/動かす|なぞる|工夫する/.test(v))allowed.push('exit-aligned');
    }
    return allowed;
}
export const isSceneExit=(stage,change)=>[['enter-quiet','enter-force'],['escort-light','leave-guardian'],['light-connected','exit-aligned']][stage]?.includes(change)||false;
export function inferWorldChange(state,action,result){
    if(result.outcome==='failure')return 'none';
    const allowed=allowedWorldChanges(state,action);
    if(typeof result.worldChange==='string')return allowed.includes(result.worldChange)?result.worldChange:'none';
    // Offline and older responses use the same concrete milestones, never a points total.
    const v=action.verb;
    if(state.stage===0){
        if(allowed.includes('rune-read'))return 'rune-read';
        if(allowed.includes('gate-unlatched'))return 'gate-unlatched';
        if(allowed.includes('enter-quiet'))return v==='押す'?'enter-force':'enter-quiet';
        if(allowed.includes('gate-ready'))return 'gate-ready';
    }else if(state.stage===1){
        if(action.target==='darkness'&&allowed.includes('path-found'))return 'path-found';
        if(allowed.includes('path-secured'))return 'path-secured';
        if(action.target==='glow'&&/包む|支える|結ぶ|直す/.test(v))return allowed.includes('lantern-sheltered')?'lantern-sheltered':allowed.includes('guardian-calm')?'guardian-calm':'none';
        if(action.target==='monster'&&/渡す|見せる|楽しませる|伝える/.test(v)&&allowed.includes('guardian-calm'))return 'guardian-calm';
    }else if(state.stage===2){
        if(allowed.includes('wind-blocked'))return 'wind-blocked';
        if(v==='照らす'&&allowed.includes('exit-mark-found'))return 'exit-mark-found';
    }
    return 'none';
}
const FALLBACK_BEATS={
    'gate-ready':'取っ手が見えた。でも門の下に石が挟まっている。すき間の奥で、スライムが灯をかばっていた。',
    'rune-read':'ほこりの下に「取っ手を左へ」。門の下には、挟まった石も見えた。',
    'gate-unlatched':'ごとん。挟まった石が外れ、門が動いた。すき間の奥で、小さな灯が揺れている。',
    'enter-quiet':'きみは風をさえぎりながら門を開けた。奥で、小さな灯が揺れている。',
    'enter-force':'ゴン！ 開いた門から風が吹き込み、洞窟の奥で何かが身を固くした。',
    'guardian-calm':'スライムが身を引いた。「ランタンに風が入るんだ」。割れ目が見える。',
    'lantern-sheltered':'割れ目からの風が止まり、灯が落ち着いた。スライムがこちらを見る。',
    'path-found':'壁ぎわに細い道が見えた。でも足場はぬれてすべりそうだ。',
    'path-secured':'足場を確かめても、もうすべらない。スライムが灯を抱え、こちらを見た。',
    'wind-blocked':'風よけが留まり、火種が赤くなった。まだ、灯にはつながっていない。',
    'exit-mark-found':'輪の影に出口の印が現れた。印に合わせれば、仕掛けが動きそうだ。'
};
export function episodeResult(state,action,result){
    const worldChange=inferWorldChange(state,action,result),terminal=isSceneExit(state.stage,worldChange);
    const after={...state,log:[...state.log,{stage:state.stage,worldChange}]};
    const hook=typeof result.nextHook==='string'?result.nextHook.trim():'';
    const focus={'gate-ready':/石|挟/,'rune-read':/石|挟/,'gate-unlatched':/門|風|灯/,'lantern-sheltered':/道|足場|足元/,'path-found':/すべ|滑|足場|手すり/,'path-secured':/灯|進|運/,'wind-blocked':/印|輪|向き/,'exit-mark-found':/風よけ|固定|風を/};
    // Keep generated invitations only when they point at the step actually available.
    const prerequisites=state.stage===2&&['wind-blocked','exit-mark-found'].includes(worldChange);
    const coherentHook=hook&&!prerequisites&&(!focus[worldChange]||focus[worldChange].test(hook));
    return {...result,worldChange,outcome:result.outcome==='failure'?'failure':worldChange==='none'?'partial':result.outcome,
        narrative:result.worldChange===undefined&&FALLBACK_BEATS[worldChange]?FALLBACK_BEATS[worldChange]:result.narrative,
        nextHook:terminal?'':coherentHook?hook:episodeGoal(after).next};
}
