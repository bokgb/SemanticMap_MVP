// Bitmap-only camera motion. Recovery is armed before any optional rendering work.
export function createSceneCamera(root,reducedMotion){
    let flight=null,focus=null,cached=null,pending=null,prepareTimer;
    const art=()=>root.querySelector('.world-svg');
    function describe(){
        const node=art();if(!node)return null;const bounds=node.getBoundingClientRect();
        return {node,bounds,key:node.innerHTML+'|'+node.getAttribute('viewBox')+'|'+node.parentElement.className.replace(/\bwith-opening\b/g,'').trim()+'|'+Math.round(bounds.width)+'x'+Math.round(bounds.height)};
    }
    function image(svg,width,height){return new Promise(resolve=>{
        const picture=new Image();let done=false;
        const finish=value=>{if(done)return;done=true;clearTimeout(timer);resolve(value);};
        const timer=setTimeout(()=>finish(null),350);
        picture.onload=()=>{try{const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;canvas.getContext('2d').drawImage(picture,0,0,width,height);finish(canvas);}catch{finish(null);}};
        picture.onerror=()=>finish(null);picture.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));
    });}
    function freeze(source,near){
        const svg=source.cloneNode(true),original=[...source.querySelectorAll('*')],copies=[...svg.querySelectorAll('*')];
        svg.removeAttribute('style');svg.setAttribute('width','900');svg.setAttribute('height','1000');
        const properties=['opacity','transform','transform-origin','transform-box','translate','scale','fill','stroke','stroke-width','color'];
        for(let i=0;i<original.length;i++){
            const node=original[i],copy=copies[i];if(!node.matches('[class],circle[cx="655"]'))continue;
            const style=getComputedStyle(node);
            for(const property of properties){const value=style.getPropertyValue(property).replace(/url\(["']?[^)"']*#([^)"']+)["']?\)/g,'url(#$1)');if(value)copy.style.setProperty(property,value);}
            for(const effect of node.getAnimations())if(effect.transitionProperty||Number.isFinite(effect.effect?.getTiming().iterations)){const end=effect.effect?.getKeyframes().at(-1);for(const property of ['opacity','transform','translate','scale'])if(end?.[property]!==undefined)copy.style.setProperty(property,end[property]);}
            copy.style.filter='none';
        }
        for(const node of svg.querySelectorAll('[filter]'))node.remove();for(const node of svg.querySelectorAll('filter'))node.remove();
        if(near){for(const child of [...svg.children])if(child.tagName.toLowerCase()!=='defs'&&!child.classList.contains('world-foreground'))child.remove();}
        else svg.querySelector('.world-foreground')?.remove();
        return svg;
    }
    function picture(){
        const view=describe();if(!view)return Promise.resolve(null);if(cached?.key===view.key)return Promise.resolve(cached);if(pending?.key===view.key)return pending.promise;
        const job={key:view.key};pending=job;
        job.promise=(async()=>{try{
            const {node,bounds}=view,scale=Math.min(1.5,window.devicePixelRatio||1,1024/Math.max(bounds.width,bounds.height));
            if(bounds.width<=0||bounds.height<=0)return null;
            const width=Math.max(1,Math.ceil(bounds.width*scale)),height=Math.max(1,Math.ceil(bounds.height*scale));
            const [background,foreground]=await Promise.all([image(freeze(node,false),width,height),image(freeze(node,true),width,height)]);if(!background||!foreground)return null;
            const moon=node.parentElement.querySelector('.world-moon');
            if(moon&&getComputedStyle(moon).display!=='none'){
                const rect=moon.getBoundingClientRect(),ctx=background.getContext('2d'),x=(rect.left-bounds.left+rect.width/2)*scale,y=(rect.top-bounds.top+rect.height/2)*scale,r=rect.width*scale/2;
                const halo=ctx.createRadialGradient(x,y,r*.6,x,y,r*1.7);halo.addColorStop(0,'#f3d99a50');halo.addColorStop(1,'#f3d99a00');ctx.fillStyle=halo;ctx.fillRect(x-r*1.7,y-r*1.7,r*3.4,r*3.4);ctx.fillStyle='#f3d99a';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
            }
            const result={key:view.key,background,foreground};if(describe()?.key===view.key)cached=result;return result;
        }catch{return null;}finally{if(pending===job)pending=null;}})();return job.promise;
    }
    function prepare(refresh=false){if(refresh)cached=null;clearTimeout(prepareTimer);if(!reducedMotion.matches&&!document.hidden)prepareTimer=setTimeout(()=>picture(),60);}
    function animate(group,node,frames,options){
        const effect=node.animate(frames,{fill:'both',...options});group.effects.push(effect);effect.finished?.catch(()=>{});
        if(Number.isFinite(document.timeline.currentTime)){group.startTime??=document.timeline.currentTime;effect.startTime=group.startTime;}return effect;
    }
    function dispose(group){
        clearTimeout(group.timer);clearTimeout(group.watchdog);for(const effect of group.effects){try{effect.cancel();}catch{}}
        for(const canvas of group.bitmaps||[])canvas.remove();group.overlay?.remove();
    }
    function stopFocus(){if(focus){dispose(focus);focus=null;}}
    function clean(group){
        if(flight!==group)return;dispose(group);root.inert=group.wasInert;delete root.dataset.camera;document.body.classList.remove('is-travelling');flight=null;
        if(group.committed&&!group.wasInert&&!document.hidden)root.focus({preventScroll:true});prepare();
    }
    function commitOnce(group){if(!group.committed){group.committed=true;group.commit();}}
    function finish(){stopFocus();if(!flight)return;const group=flight;try{commitOnce(group);}finally{clean(group);}}
    function cancel(){stopFocus();if(flight)clean(flight);}
    function mount(group,snapshot,bounds,near){
        const plane=document.createElement('div');plane.className='camera-plane '+(near?'camera-near':'camera-distance');
        Object.assign(plane.style,{left:bounds.left+'px',top:bounds.top+'px',width:bounds.width+'px',height:bounds.height+'px'});
        const canvas=near?snapshot.foreground:snapshot.background;group.bitmaps.push(canvas);plane.append(canvas);group.overlay.append(plane);return plane;
    }
    function wake(){
        stopFocus();if(reducedMotion.matches||!art()?.animate)return;
        const group={effects:[],bitmaps:[]};focus=group;
        Promise.race([picture(),new Promise(resolve=>setTimeout(()=>resolve(null),180))]).then(snapshot=>{
            if(focus!==group)return;if(!snapshot){focus=null;return;}
            try{const holder=document.createElement('div');holder.className='camera-focus';holder.setAttribute('aria-hidden','true');group.overlay=holder;const source=art();if(!source){stopFocus();return;}source.parentElement.append(holder);
                group.bitmaps=[snapshot.background,snapshot.foreground];holder.append(...group.bitmaps);
                animate(group,holder,[{transform:'scale(1.12)',filter:'blur(3px)',opacity:1},{offset:.72,transform:'scale(1.025)',filter:'blur(0px)',opacity:1},{transform:'scale(1)',filter:'blur(0px)',opacity:0}],{duration:1250,easing:'cubic-bezier(.2,.5,.3,1)'});
                group.timer=setTimeout(()=>{if(focus===group)stopFocus();},1300);
            }catch{stopFocus();}
        });
    }
    function travel(commit,{origin='50% 44%'}={}){
        if(flight)return false;stopFocus();if(reducedMotion.matches||!art()?.animate){commit();prepare();return true;}
        const group={effects:[],bitmaps:[],commit,committed:false,wasInert:root.inert};flight=group;root.dataset.camera='preparing';
        group.watchdog=setTimeout(()=>{if(flight===group)finish();},1700);
        const begin=snapshot=>{
            if(flight!==group)return;
            if(!snapshot){finish();return;}
            try{
                const bounds=art().getBoundingClientRect(),overlay=document.createElement('div');overlay.className='camera-transition';overlay.setAttribute('aria-hidden','true');group.overlay=overlay;document.body.append(overlay);root.inert=true;root.dataset.camera='leaving';document.body.classList.add('is-travelling');
                if(snapshot){const distant=mount(group,snapshot,bounds,false),near=mount(group,snapshot,bounds,true);distant.style.transformOrigin=origin;near.style.transformOrigin=origin;
                    animate(group,distant,[{transform:'scale(1)',opacity:1},{offset:.63,transform:'translate3d(0,-8px,0) scale(1.38)',opacity:1},{transform:'translate3d(0,-14px,0) scale(1.75)',opacity:0}],{duration:850,easing:'cubic-bezier(.25,.1,.55,1)'});
                    animate(group,near,[{transform:'scale(1)',opacity:1},{offset:.63,transform:'translate3d(0,5px,0) scale(1.62)',opacity:.95},{transform:'translate3d(0,-10px,0) scale(2.1)',opacity:0}],{duration:800,easing:'cubic-bezier(.25,.1,.55,1)'});
                }
                const veil=document.createElement('div');veil.className='camera-veil';veil.style.background='radial-gradient(ellipse at '+origin+',#142d28f5,#102621ff)';overlay.append(veil);
                animate(group,veil,[{opacity:0},{offset:.48,opacity:.98},{offset:.65,opacity:.8},{opacity:0}],{duration:1050,easing:'ease-in-out'});
                group.timer=setTimeout(()=>{if(flight!==group)return;try{commitOnce(group);root.dataset.camera='arriving';group.timer=setTimeout(()=>clean(group),570);}catch{clean(group);}},480);
            }catch{finish();}
        };
        const view=describe();if(cached?.key===view?.key)begin(cached);
        else Promise.race([picture(),new Promise(resolve=>setTimeout(()=>resolve(null),100))]).then(begin,()=>begin(null));
        return true;
    }
    function reframe(commit){
        if(flight)return false;stopFocus();const view=describe(),snapshot=cached?.key===view?.key?cached:null;commit();const node=art();
        if(reducedMotion.matches||!view||!snapshot||!node?.animate){prepare();return true;}
        const after=node.getBoundingClientRect(),before=view.bounds;if(Math.abs(before.height-after.height)<1){prepare();return true;}
        const group={effects:[],bitmaps:[],committed:true,wasInert:root.inert};flight=group;root.inert=true;root.dataset.camera='settling';group.watchdog=setTimeout(()=>clean(group),700);
        try{group.overlay=document.createElement('div');group.overlay.className='camera-reframe';group.overlay.setAttribute('aria-hidden','true');const planes=[mount(group,snapshot,before,false),mount(group,snapshot,before,true)];document.body.append(group.overlay);
            for(const plane of planes){plane.style.transformOrigin='0 0';animate(group,plane,[{transform:'translate(0,0) scale(1,1)',opacity:1},{offset:.75,transform:'translate('+(after.left-before.left)+'px,'+(after.top-before.top)+'px) scale('+(after.width/before.width)+','+(after.height/before.height)+')',opacity:1},{transform:'translate('+(after.left-before.left)+'px,'+(after.top-before.top)+'px) scale('+(after.width/before.width)+','+(after.height/before.height)+')',opacity:0}],{duration:300,easing:'ease-out'});}
            group.timer=setTimeout(()=>clean(group),320);
        }catch{clean(group);}return true;
    }
    reducedMotion.addEventListener?.('change',()=>{if(reducedMotion.matches)finish();else prepare();});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)finish();else prepare();});window.addEventListener('pagehide',finish);window.addEventListener('resize',()=>{finish();cached=null;prepare();});
    return {travel,wake,reframe,cancel,prepare,get busy(){return !!flight;}};
}
