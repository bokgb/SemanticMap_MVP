// Short, local reactions: no full-scene filters and no interaction lock.
export function createActionFeedback(root,reducedMotion){
    let active=null;
    function cancel(){if(!active)return;clearTimeout(active.timer);for(const effect of active.effects)try{effect.cancel();}catch{}active.layer.remove();active.art.classList.remove('feedback-active');active=null;}
    function play(entry,item,onDone=()=>{}){
        cancel();const art=root.querySelector('.scene-art');if(!art)return;
        const effect=entry.visual||'mend',failed=entry.outcome==='failure';
        const points={cut:[28,44],shift:[28,44],rune:[78,60],knock:[49,46],offer:[50,61],light:[64,47],shelter:[71,48],mend:[51,65],open:[49,45],fail:[49,48]};
        const point=failed?entry.target==='つる'?[28,44]:entry.target==='小さな灯'?[71,48]:[49,48]:effect==='knock'&&entry.target==='魔物'?[50,61]:points[effect]||points.mend;
        const words={cut:'サクッ！',shift:'ギシ…',rune:'キラッ',knock:'ゴン！',offer:'ぷるん♪',light:'パッ',shelter:'ほっ…',mend:'カチリ',open:'ギイ…',fail:'コツ…'};
        const layer=document.createElement('div');layer.className='scene-feedback effect-'+effect;layer.setAttribute('aria-hidden','true');layer.style.setProperty('--fx-x',point[0]+'%');layer.style.setProperty('--fx-y',point[1]+'%');
        const sfx=document.createElement('span');sfx.className='action-sfx';sfx.textContent=effect==='knock'&&entry.verb==='戦う'&&/電気|電撃|雷|放電/.test((item?.traits||[]).join(' '))?'バチッ！':words[effect]||'キラッ';layer.append(sfx);
        if(item?.photo){const card=document.createElement('figure');card.className='feedback-photo';const photo=document.createElement('img');photo.src=item.photo;photo.alt='';const label=document.createElement('figcaption');label.textContent=item.word;card.append(photo,label);layer.append(card);}
        if(effect==='cut'){for(let i=0;i<3;i++){const leaf=document.createElement('i');leaf.className='cut-leaf';leaf.style.setProperty('--leaf',i);layer.append(leaf);}const slash=document.createElement('b');slash.className='cut-slash';layer.append(slash);}
        art.append(layer);art.classList.add('feedback-active');const group={art,layer,effects:[]};active=group;
        const animate=(selector,frames,duration=850)=>{const node=art.querySelector(selector);if(!node||reducedMotion.matches)return;try{const effect=node.animate(frames,{duration,easing:'cubic-bezier(.2,.6,.3,1)'});effect.finished?.catch(()=>{});group.effects.push(effect);if(Number.isFinite(document.timeline.currentTime)){group.startTime??=document.timeline.currentTime;effect.startTime=group.startTime;}}catch{}};
        if(failed)animate(({'つる':'.ruin-vines','魔物':'.cave-monster','小さな灯':'.lost-lantern','祭壇':'.altar-lamp','精霊':'.forest-spirit','暗い道':'.cave-light'})[entry.target]||'.ruin-tablet',[{translate:'0 0'},{translate:'-4px 0',offset:.25},{translate:'4px 0',offset:.5},{translate:'0 0'}],350);
        else if(effect==='cut'){
            animate('.vine-tail',[{transform:'translate(0,0) rotate(0deg)',opacity:1},{offset:.28,transform:'translate(0,0) rotate(-5deg)',opacity:1},{transform:'translate(-26px,185px) rotate(28deg)',opacity:.12}],1000);
            if(art.classList.contains('cleared'))animate('.portal-light',[{opacity:0},{opacity:0,offset:.65},{opacity:1}],1100);
        }else if(effect==='open')animate('.portal-light',[{opacity:0},{opacity:1}],1000);
        else if(effect==='shift')animate('.ruin-vines',[{transform:'translate(0,0) rotate(0deg)'},{transform:'translate(-35px,30px) rotate(12deg)'}]);
        else if(effect==='rune')animate('.tablet-runes',[{opacity:.25},{opacity:1,offset:.4},{opacity:.5,offset:.65},{opacity:1}]);
        else if(effect==='knock')animate(entry.target==='魔物'?'.cave-monster':'.ruins-door',[{translate:'0 0'},{translate:'4px 0',offset:.2},{translate:'-3px 0',offset:.45},{translate:'0 0'}],500);
        else if(effect==='offer')animate('.cave-monster',[{scale:'1 1'},{scale:'1.08 .88',offset:.3},{scale:'.96 1.06',offset:.6},{scale:'1 1'}]);
        else if(effect==='shelter'){animate('.lantern-flame',[{opacity:.2,scale:'.55'},{opacity:1,scale:'1'}]);animate('.altar-flame',[{opacity:.2,scale:'.55'},{opacity:1,scale:'1'}]);}
        else if(effect==='light'){animate('.cave-light',[{opacity:.12},{opacity:.8}]);animate('.altar-flame',[{opacity:.15},{opacity:1}]);}
        else animate('.altar-flame',[{opacity:.1,scale:'.5'},{opacity:1,scale:'1'}]);
        if(!failed&&art.classList.contains('scene-1')&&art.classList.contains('cleared')&&!art.classList.contains('route-bypass'))animate('.cave-monster',[{translate:'140px -10px'},{translate:'0 0'}]);
        group.timer=setTimeout(()=>{if(active===group){cancel();onDone();}},reducedMotion.matches?650:1250);
    }
    return {play,cancel};
}
