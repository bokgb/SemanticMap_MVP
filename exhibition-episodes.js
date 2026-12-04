// Small, durable world changes. AI describes the action; these facts govern progress.
export const WORLD_CHANGES=['none','gate-ready','rune-read','enter-quiet','enter-force','guardian-calm','lantern-sheltered','path-found','escort-light','leave-guardian','wind-blocked','exit-mark-found','light-connected','exit-aligned'];
export const CHANGE_HINTS={
    none:'No durable change. Describe the observed response, keep the current obstacle unresolved.',
    'gate-ready':'The handle/latch is accessible. The player can now SEE THROUGH AN EXISTING NARROW GAP: a slime shielding a flickering lamp. Wind through the doorway could extinguish it. The gate is NOT fully open and the player remains outside. Ground the reaction and next choice in this visible guardian and lamp; do not use an unexplained anonymous voice.',
    'rune-read':'Dust is cleared: the lower instruction says 取っ手を左へ. The player notices a narrow gap in the still-closed gate: a slime shielding a flickering lamp can be seen inside. Choose how to enter without blowing out the visible lamp.',
    'enter-quiet':'After an earlier discovery, the player opens the gate slowly, shielding the draft. The cave guardian will not be alerted.',
    'enter-force':'After an earlier discovery, the player pushes the gate wide. A noisy gust alerts the cave guardian.',
    'guardian-calm':'The guardian trusts the player enough to approach. The cracked lantern is NOT repaired. The player may protect it or ask the guardian to guide a sheltered crossing.',
    'lantern-sheltered':'The crack is durably sheltered AFTER this action, including after a one-use companion leaves. The lamp is steady; choose how to carry it through the cave next.',
    'path-found':'A safe side path is located or illuminated. The player has NOT walked it yet. Choose whether to leave the guardian and follow it.',
    'escort-light':'The player and guardian shelter and carry the lamp along the cave wall. The small spirit is rescued and may help at the altar.',
    'leave-guardian':'The player crosses the located side path alone. The guardian stays with the lamp; it cannot later appear as a travelling helper.',
    'wind-blocked':'The altar wind shield is durably secured. Its ember remains. The player must now connect the ember or a previously earned flame.',
    'exit-mark-found':'The exit mark on the altar ring is now visible. The player must still align the ring using that mark.',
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
    return {gateReady:changes.has('gate-ready')||changes.has('rune-read'),rune:changes.has('rune-read'),
        force:changes.has('enter-force')||state.log.some(l=>l.stage===0&&l.storyTags?.includes('noise')),quiet:changes.has('enter-quiet'),calm:changes.has('guardian-calm'),
        sheltered:changes.has('lantern-sheltered'),path:changes.has('path-found'),rescued:changes.has('escort-light'),
        bypass:changes.has('leave-guardian'),windBlocked:changes.has('wind-blocked'),markFound:changes.has('exit-mark-found')};
}
export function episodeGoal(state,stage=state.stage){
    const f=episodeFacts(state);
    if(stage===0)return f.gateReady?{label:'灯を見ながら、どう入ろう？',next:'門のすき間に、灯をかばうスライム。風を当てずに入れるだろうか？',step:1}:{label:'門を開ける手がかりを探す',next:'つるの下の取っ手か、石碑の下の印を調べよう。',step:0};
    if(stage===1){
        if(f.sheltered)return {label:'灯を守って、洞窟の先へ',next:'灯が落ち着いた。スライムと風をよけながら運べそうだ。',step:1};
        if(f.path)return {label:'灯を助ける？ 横道を進む？',next:'足場が見えた。灯を助けてから進むか、この横道を選ぼう。',step:1};
        if(f.calm)return {label:'灯を守る方法を選ぶ',next:'近づけるようになった。割れ目をふさぐか、スライムと風をよけて進もう。',step:1};
        return {label:f.force?'まず警戒を解こう':'灯の危機を、どう切り抜ける？',next:f.force?'大きな音でスライムが警戒中。安心させるか、別の道を探そう。':'割れた灯を守る、相手を安心させる、横道を探す。どうしよう？',step:0};
    }
    if(f.markFound)return {label:'見つけた印に、輪を合わせる',next:'出口の印が見えた。この形に祭壇の輪を合わせよう。',step:1};
    if(f.windBlocked)return {label:'残った火種を、灯につなぐ',next:'風が止まった。祭壇の火種を灯につなごう。',step:1};
    return {label:'帰り道の仕掛けを動かす',next:f.rescued?'助けた精霊が火を守っている。まず祭壇の風よけを直そう。':f.rune?'輪に、石碑で覚えた印がある。風よけを閉じる手がかりになりそうだ。':'風よけを直すか、光で出口の印を探そう。',step:0};
}
export function allowedWorldChanges(state,action){
    const f=episodeFacts(state),target=action.target,v=action.verb,allowed=['none'];
    if(state.stage===0){
        if(target==='tablet'&&!f.rune&&/調べる|なぞる|こする|書く|照らす|工夫する/.test(v))allowed.push('rune-read');
        if(!f.gateReady&&['gate','vines'].includes(target)&&v!=='調べる')allowed.push('gate-ready');
        if(f.gateReady&&target==='gate'&&/開ける|押す|動かす|工夫する/.test(v))allowed.push('enter-quiet','enter-force');
    }else if(state.stage===1){
        const alert=f.force&&!f.calm;
        if(!f.calm&&['monster','glow'].includes(target)&&!/戦う|たたく/.test(v))allowed.push('guardian-calm');
        if(target==='glow'&&!alert&&!f.sheltered&&!['調べる','照らす'].includes(v))allowed.push('lantern-sheltered');
        if(target==='darkness'&&!f.path)allowed.push('path-found');
        if(target==='glow'&&(f.sheltered||f.calm)&&v==='工夫する')allowed.push('escort-light');
        if(target==='darkness'&&f.path&&v==='工夫する')allowed.push('leave-guardian');
    }else if(state.stage===2){
        if(target==='altar'&&!f.windBlocked&&/支える|結ぶ|包む|直す|工夫する/.test(v))allowed.push('wind-blocked');
        if(['altar','memory'].includes(target)&&!f.markFound&&/照らす|調べる|なぞる|工夫する/.test(v))allowed.push('exit-mark-found');
        if(target==='altar'&&f.windBlocked&&/照らす|工夫する/.test(v))allowed.push('light-connected');
        if(['altar','memory'].includes(target)&&f.markFound&&/動かす|なぞる|工夫する/.test(v))allowed.push('exit-aligned');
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
        if(allowed.includes('enter-quiet'))return v==='押す'?'enter-force':'enter-quiet';
        if(allowed.includes('gate-ready'))return 'gate-ready';
    }else if(state.stage===1){
        if(action.target==='darkness'&&v==='照らす'&&allowed.includes('path-found'))return 'path-found';
        if(action.target==='glow'&&/包む|支える|結ぶ|直す/.test(v))return allowed.includes('lantern-sheltered')?'lantern-sheltered':allowed.includes('guardian-calm')?'guardian-calm':'none';
        if(action.target==='monster'&&/渡す|見せる|楽しませる|伝える/.test(v)&&allowed.includes('guardian-calm'))return 'guardian-calm';
    }else if(state.stage===2){
        if(allowed.includes('wind-blocked'))return 'wind-blocked';
        if(v==='照らす'&&allowed.includes('exit-mark-found'))return 'exit-mark-found';
    }
    return 'none';
}
const FALLBACK_BEATS={
    'gate-ready':'取っ手が見えた。門のすき間で、スライムが消えそうな灯をかばっている。',
    'rune-read':'ほこりの下に「取っ手を左へ」。門のすき間に、灯を守るスライムが見える。',
    'enter-quiet':'きみは風をさえぎりながら門を開けた。奥で、小さな灯が揺れている。',
    'enter-force':'ゴン！ 開いた門から風が吹き込み、洞窟の奥で何かが身を固くした。',
    'guardian-calm':'スライムが身を引いた。「ランタンに風が入るんだ」。割れ目が見える。',
    'lantern-sheltered':'割れ目からの風が止まり、灯が落ち着いた。スライムがこちらを見る。',
    'path-found':'細い横道に、踏めそうな足場が見えた。灯を守る相手は、まだそこにいる。',
    'wind-blocked':'風よけが留まり、火種が赤くなった。まだ、灯にはつながっていない。',
    'exit-mark-found':'輪の影に出口の印が現れた。印に合わせれば、仕掛けが動きそうだ。'
};
export function episodeResult(state,action,result){
    const worldChange=inferWorldChange(state,action,result),terminal=isSceneExit(state.stage,worldChange);
    const after={...state,log:[...state.log,{stage:state.stage,worldChange}]};
    const hook=typeof result.nextHook==='string'?result.nextHook.trim():'';
    const focus={'gate-ready':/門|取っ手|開け/,'rune-read':/門|取っ手|開け/,'lantern-sheltered':/運|進|一緒|いっしょ/,'path-found':/進|横道|灯を助/,'wind-blocked':/火種|つな|灯/,'exit-mark-found':/輪|合わせ/};
    // Keep generated invitations only when they point at the step actually available.
    const coherentHook=hook&&(!focus[worldChange]||focus[worldChange].test(hook))&&!(worldChange==='exit-mark-found'&&/風よけ|火種|灯を/.test(hook));
    return {...result,worldChange,outcome:result.outcome==='failure'?'failure':worldChange==='none'?'partial':result.outcome,
        narrative:result.worldChange===undefined&&FALLBACK_BEATS[worldChange]?FALLBACK_BEATS[worldChange]:result.narrative,
        nextHook:terminal?'':coherentHook?hook:episodeGoal(after).next};
}
