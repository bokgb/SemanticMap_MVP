// Quiet scene ambience, unlocked by a player gesture. The experiment uses its own engine.
export function createCampAmbience(){
    const AudioContext=window.AudioContext||window.webkitAudioContext;
    let context,noise,scene='',active=null,activated=false,timer;
    const enabled=()=>document.querySelector('[data-action="sound"]')?.getAttribute('aria-pressed')==='true';
    const allowed=()=>activated&&enabled()&&!document.hidden&&!!scene;
    function stop(){
        clearTimeout(timer);const group=active;active=null;if(!group)return;
        const now=context.currentTime;group.gain.gain.cancelScheduledValues(now);group.gain.gain.setTargetAtTime(0,now,.018);
        for(const source of group.sources){try{source.stop(now+.09);}catch{}}
    }
    function track(group,source,nodes=[]){
        group.sources.add(source);source.onended=()=>{group.sources.delete(source);source.disconnect();for(const node of nodes)node.disconnect();if(!group.sources.size)for(const node of group.nodes)node.disconnect();};
    }
    function crackle(group){
        if(active!==group||!allowed())return;
        const now=context.currentTime,source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain(),duration=.035+Math.random()*.035;
        source.buffer=noise;filter.type='highpass';filter.frequency.value=1300;
        gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.045+Math.random()*.045,now+.003);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
        source.connect(filter).connect(gain).connect(group.gain);track(group,source,[filter,gain]);source.start(now,Math.random());source.stop(now+duration+.015);
        timer=setTimeout(()=>crackle(group),group.scene==='cold'?2200+Math.random()*1000:1100+Math.random()*1100);
    }
    function chime(group){
        [1047,1568,2093].forEach((frequency,i)=>{
            const at=context.currentTime+.08+i*.11,voice=context.createOscillator(),gain=context.createGain();voice.type='sine';voice.frequency.value=frequency;
            gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(.035,at+.015);gain.gain.exponentialRampToValueAtTime(.0001,at+.55);
            voice.connect(gain).connect(group.gain);track(group,voice,[gain]);voice.start(at);voice.stop(at+.57);
        });
    }
    function sceneSound(group){
        if(active!==group||!allowed())return;
        if(group.scene==='cave'){
            const at=context.currentTime,voice=context.createOscillator(),gain=context.createGain();
            voice.type='sine';voice.frequency.setValueAtTime(1050+Math.random()*400,at);voice.frequency.exponentialRampToValueAtTime(540,at+.16);
            gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(.09,at+.012);gain.gain.exponentialRampToValueAtTime(.0001,at+.65);
            voice.connect(gain).connect(group.gain);track(group,voice,[gain]);voice.start(at);voice.stop(at+.7);
        }else if(group.scene.startsWith('altar'))chime(group);
        timer=setTimeout(()=>sceneSound(group),group.scene==='cave'?2300+Math.random()*1800:6500+Math.random()*2500);
    }
    function start(){
        if(!context||!allowed())return stop();
        if(context.state!=='running'){context.resume().then(()=>{if(context.state==='running')start();}).catch(()=>{});return;}
        if(active?.scene===scene)return;
        stop();
        try{
            const now=context.currentTime,gain=context.createGain(),wind=context.createBufferSource(),filter=context.createBiquadFilter(),windGain=context.createGain(),gust=context.createOscillator(),gustGain=context.createGain();
            const group={scene,gain,sources:new Set(),nodes:[gain,filter,windGain,gustGain]};active=group;
            gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.42,now+.3);gain.connect(context.destination);
            const outdoor=['cold','ruins'].includes(scene),cave=scene==='cave',altar=scene.startsWith('altar');
            wind.buffer=noise;wind.loop=true;filter.type='bandpass';filter.frequency.value=cave?230:outdoor?430:280;filter.Q.value=cave?1.3:.5;
            windGain.gain.value=outdoor?.14:cave?.11:scene==='altar-still'?.025:altar?.085:.035;gust.frequency.value=cave?.18:.13;gustGain.gain.value=outdoor?.065:cave?.035:altar?.018:.012;
            wind.connect(filter).connect(windGain).connect(gain);gust.connect(gustGain).connect(windGain.gain);track(group,wind);track(group,gust);wind.start();gust.start();
            if(cave||altar)timer=setTimeout(()=>sceneSound(group),cave?1000:900);
            else if(scene!=='ruins')timer=setTimeout(()=>crackle(group),scene==='cold'?1800:450);
            if(scene==='magic')chime(group);
        }catch{stop();}
    }
    function unlock(){
        if(!AudioContext||!enabled()||document.hidden)return;
        activated=true;
        try{
            if(!context){
                context=new AudioContext({latencyHint:'interactive'});noise=context.createBuffer(1,context.sampleRate*3,context.sampleRate);
                const data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
            }
            if(context.state!=='running'){
                context.resume().then(start).catch(()=>{});
                const silent=context.createBufferSource();silent.buffer=context.createBuffer(1,1,context.sampleRate);silent.connect(context.destination);silent.onended=()=>silent.disconnect();silent.start();
            }
            start();
        }catch{stop();}
    }
    function gesture(event){
        if(!event.isTrusted||event.type==='pointerdown'&&event.button!==0||event.type==='keydown'&&!['Enter',' '].includes(event.key))return;
        if(event.target.closest?.('[data-action="sound"]'))return;
        unlock();
    }
    document.addEventListener('pointerdown',gesture,{capture:true,passive:true});document.addEventListener('keydown',gesture,{capture:true});
    function suspend(){activated=false;stop();context?.suspend().catch(()=>{});}
    document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();});window.addEventListener('pagehide',suspend);
    return {sync(next){scene=next;if(enabled()&&activated)start();else stop();},toggle(){if(enabled())unlock();else stop();}};
}
