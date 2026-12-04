// Short camera moves use compositor transforms; scene rules stay in exhibition.js.
export function createSceneCamera(root,reducedMotion){
    let flight=null,focus=null,serial=0;
    const art=()=>root.querySelector('.world-svg');
    function animate(group,node,frames,options){
        const effect=node.animate(frames,{fill:'both',...options});group.effects.push(effect);effect.finished.catch(()=>{});return effect;
    }
    function stopFocus(){if(!focus)return;focus.effect.cancel();focus.node.style.removeProperty('will-change');focus=null;}
    function clean(group){
        if(flight!==group)return;
        clearTimeout(group.timer);for(const effect of group.effects)effect.cancel();for(const node of group.styled)node.style.removeProperty('will-change');
        group.overlay?.remove();root.inert=group.wasInert;delete root.dataset.camera;document.body.classList.remove('is-travelling');flight=null;
        if(group.committed&&!group.wasInert&&!document.hidden)root.focus({preventScroll:true});
    }
    function cancel(){stopFocus();if(flight)clean(flight);}
    function finish(){stopFocus();if(!flight)return;const group=flight;if(!group.committed){group.committed=true;group.commit();}clean(group);}
    function snapshot(source,near=false){
        const svg=source.cloneNode(true),prefix='camera-'+(++serial)+'-';
        svg.style.removeProperty('will-change');svg.style.removeProperty('transform');
        if(near){for(const child of [...svg.children])if(child.tagName.toLowerCase()!=='defs'&&!child.classList.contains('world-foreground'))child.remove();}
        else{svg.querySelector('.world-foreground')?.remove();for(const node of svg.querySelectorAll('[filter]'))if(node.getAttribute('filter').includes('grain'))node.remove();}
        const ids=new Map([...svg.querySelectorAll('[id]')].map(node=>[node.id,prefix+node.id]));
        for(const node of [svg,...svg.querySelectorAll('*')])for(const attribute of [...node.attributes]){
            let value=attribute.value;if(attribute.name==='id')value=ids.get(value)||value;
            else for(const [before,after] of ids){if(value==='#'+before)value='#'+after;value=value.replaceAll('url(#'+before+')','url(#'+after+')');}
            if(value!==attribute.value)node.setAttribute(attribute.name,value);
        }
        return svg;
    }
    function wake(){
        stopFocus();const node=art();if(reducedMotion.matches||!node?.animate)return;
        node.style.willChange='transform';const effect=node.animate([{transform:'scale(1.055)'},{transform:'scale(1)'}],{duration:1050,easing:'cubic-bezier(.18,.65,.25,1)'});
        effect.finished.catch(()=>{});focus={node,effect};effect.onfinish=()=>{if(focus?.effect===effect){node.style.removeProperty('will-change');focus=null;}};
    }
    function travel(commit,{origin='50% 44%'}={}){
        if(flight)return false;
        stopFocus();const source=art();if(reducedMotion.matches||!source?.animate){commit();return true;}
        const bounds=source.getBoundingClientRect(),container=source.parentElement,overlay=document.createElement('div');overlay.className='camera-transition';overlay.setAttribute('aria-hidden','true');
        const group={effects:[],styled:[],overlay,commit,committed:false,wasInert:root.inert};flight=group;root.inert=true;root.dataset.camera='leaving';document.body.classList.add('is-travelling');
        const planes=[false,true].map(near=>{const plane=document.createElement('div');plane.className='camera-plane '+container.className+(near?' camera-near':' camera-distance');Object.assign(plane.style,{left:bounds.left+'px',top:bounds.top+'px',width:bounds.width+'px',height:bounds.height+'px',transformOrigin:origin});plane.append(snapshot(source,near));overlay.append(plane);return plane;});
        const moon=container.querySelector('.world-moon');if(moon&&getComputedStyle(moon).display!=='none')planes[0].append(moon.cloneNode(true));
        const veil=document.createElement('div');veil.className='camera-veil';veil.style.background=`radial-gradient(ellipse at ${origin},#142d28f5,#102621ff)`;overlay.append(veil);document.body.append(overlay);
        animate(group,planes[0],[{transform:'translate3d(0,0,0) scale(1)',opacity:1},{offset:.42,transform:'translate3d(0,-3px,0) scale(1.18)',opacity:.95},{transform:'translate3d(0,-7px,0) scale(1.6)',opacity:0}],{duration:690,easing:'cubic-bezier(.3,.05,.5,1)'});
        animate(group,planes[1],[{transform:'translate3d(0,0,0) scale(1)',opacity:1},{offset:.42,transform:'translate3d(0,2px,0) scale(1.3)',opacity:.9},{transform:'translate3d(0,-12px,0) scale(1.95)',opacity:0}],{duration:650,easing:'cubic-bezier(.3,.05,.5,1)'});
        animate(group,veil,[{opacity:0},{offset:.35,opacity:.95},{offset:.58,opacity:.6},{opacity:0}],{duration:850,easing:'ease-in-out'});
        group.timer=setTimeout(()=>{
            if(flight!==group)return;group.committed=true;commit();root.dataset.camera='arriving';
            const incoming=art();if(incoming){incoming.style.willChange='transform,opacity';group.styled.push(incoming);animate(group,incoming,[{transform:'translate3d(0,9px,0) scale(.985)',opacity:.5},{transform:'translate3d(0,0,0) scale(1)',opacity:1}],{duration:520,easing:'cubic-bezier(.2,.7,.25,1)'});}
            group.timer=setTimeout(()=>clean(group),570);
        },280);
        return true;
    }
    function reframe(commit){
        if(flight)return false;stopFocus();const before=art()?.getBoundingClientRect();commit();const node=art();
        if(reducedMotion.matches||!before||!node?.animate)return true;
        const after=node.getBoundingClientRect();if(Math.abs(before.height-after.height)<1)return true;
        const group={effects:[],styled:[node],committed:true,wasInert:root.inert};flight=group;root.inert=true;root.dataset.camera='settling';node.style.willChange='transform';
        animate(group,node,[{transformOrigin:'0 0',transform:`translate(${before.left-after.left}px,${before.top-after.top}px) scale(${before.width/after.width},${before.height/after.height})`},{transformOrigin:'0 0',transform:'translate(0,0) scale(1,1)'}],{duration:300,easing:'cubic-bezier(.2,.7,.25,1)'});group.timer=setTimeout(()=>clean(group),320);return true;
    }
    reducedMotion.addEventListener?.('change',()=>{if(reducedMotion.matches)finish();});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)finish();});window.addEventListener('pagehide',finish);window.addEventListener('resize',finish);
    return {travel,wake,reframe,cancel,get busy(){return !!flight;}};
}
