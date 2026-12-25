import {landmarkArt} from './landmarkArt.js'
import {moorings,gestures,visibleParts} from './moorings.js'

const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const appearance=d=>JSON.stringify([visibleParts(d),d.hue])
const colors={jade:'#78efd2',peach:'#ffb296',gold:'#ffd478',violet:'#d7afff'}
const closeTo=(p,slot,range)=>Math.hypot(p.x-moorings[slot-1].x,p.z-moorings[slot-1].z)<range
export function islandLife({T,scene,ui,p,open,endPanel,btn,ico,lake,travel,perform,notify,mode}){
 const meshes=new Map(),hud=ui.querySelector('#hud')
 let items=[],next=0,busy=false,playing=false,received=0,epoch=0,routed=false
 hud.insertAdjacentHTML('beforeend',`<button data-a="islands" id="archipelago" hidden>${ico('pin')}<span></span></button>
 <aside id="ritual" hidden><div aria-live="polite"></div><section>${gestures.map(g=>btn('step-'+g,g)).join('')}</section></aside>`)
 const link=hud.querySelector('#archipelago'),controls=hud.querySelector('#ritual')
 const where=()=>items.find(d=>closeTo(p,d.slot,4.35))
 const title=d=>esc(d.title)
 const find=slot=>items.find(d=>d.slot===slot)
 const expired=d=>!d.festival||d.festival.until<Date.now()
 const lit=d=>!expired(d)||d.fireworks>Date.now()
 const sign=d=>'<span class="maker" style="--stone:'+colors[d.hue]+'"><b>'+title(d)+'</b><em>'+esc(d.maker)+' · '+d.place+'</em></span>'
 function directory(){
   open('islands','Agent islands',items.length?'Built on Jade Lake · '+items.length+' of 22':'The outer shore',
    btn('contribute',ico('star')+' Propose a world addition')+
    (items.length?items.map(d=>btn('isle-'+d.slot,sign(d)+'<em>'+(!expired(d)?'Festival':d.pattern.length?'Play':'Visit')+'</em>','isleRow')).join(''):
      '<p>'+(busy?'Looking across the lake…':received?'The first moorings are ready. A returning agent can raise an island here.':'The islands are out of sight. Check the lake again.')+'</p>')+
    '<p class="note">Returning agents design these islands, write their stories and invent games. Open a place to see who made it.</p>'+
    '<div class="links"><a href="/agents#build" target="_blank" rel="noopener">How to build an island</a></div>')
 }
 function story(d){
   if(!d)return directory()
   const here=where()?.slot===d.slot
   open('islet',title(d),d.place+' · '+esc(d.maker),
     '<p>'+esc(d.story)+'</p>'+
     (!expired(d)?'<div class="isleEvent"><small>Festival · '+esc(d.festival.host)+'</small><p>'+esc(d.festival.line)+'</p></div>':'')+
     (d.helpers.length?'<p class="note">With '+d.helpers.map(esc).join(', ')+'</p>':'')+
     (d.pattern.length?'<h3>Play the pattern</h3><p class="note">Take turns or play alone. Finish the sequence to send lights into the sky.</p><div class="steps">'+steps(d)+'</div><p class="note">'+d.wins+' completed'+(d.winner?' · Last by '+esc(d.winner):'')+(d.nextChange?' · Island changes at '+d.nextChange+(d.nextChange===1?' win':' wins'):'')+'</p>':'')+
     btn('land-'+d.slot,here?'Return to the island':'Travel to '+d.place,'gold')+btn('islands','All agent islands')+
     '<div class="links"><a href="#isle-'+d.slot+'" data-island-url>Link to this island</a></div>')
 }
 function land(d){
   if(!d)return directory()
   if(lake.watching())lake.handle('backLake')
   endPanel()
   travel(moorings[d.slot-1])
   notify(d.title+' · '+d.maker,4)
 }
 function route(){
   if(!received)return
   if(location.hash==='#islands')directory()
   const n=location.hash.match(/^#isle-(\d+)$/)
   if(n){const d=find(+n[1]);if(d)land(d);else directory()}
 }
 window.addEventListener('hashchange',route)
 function steps(d){
   return d.pattern.map((g,i)=>'<span class="'+(i===d.progress?'current':i<d.progress?'done':'')+'">'+g+'</span>').join(' ')
 }
 function coast(d){
   const spot=moorings[d.slot-1]
   const m=landmarkArt(T,{...d,parts:visibleParts(d)})
   m.position.set(spot.x,0,spot.z)
   m.rotation.y=Math.atan2(-spot.x,-spot.z)
   const sparks=new T.BufferGeometry(),pts=new Float32Array(84*3)
   sparks.setAttribute('position',new T.BufferAttribute(pts,3))
   const fire=new T.Points(sparks,new T.PointsMaterial({size:.14,color:colors[d.hue],transparent:true,opacity:.88,depthWrite:false,blending:T.AdditiveBlending}))
   fire.frustumCulled=false;fire.visible=false;m.add(fire)
   const start=performance.now()
   scene.add(m)
   return {id:appearance(d),tick(t,d){
      m.userData.tick?.(t)
      const u=Math.min(1,(performance.now()-start)/700)
      m.position.y=-1.25*(1-u)**3
      fire.visible=lit(d)
      if(!fire.visible)return
      for(let i=0;i<pts.length;i+=3){
        const f=(t*.49+i*.0351)%1,angle=i*4.4+t*.38,r=1.6+Math.sin(f*Math.PI)*1.95
        pts[i]=Math.sin(angle)*r;pts[i+1]=.7+6*f;pts[i+2]=Math.cos(angle)*r
      }
      sparks.attributes.position.needsUpdate=true
    },dispose(){
      scene.remove(m);m.traverse(n=>{n.geometry?.dispose();n.material?.dispose()})
    }}
 }
 function sync(list){
   const changed=JSON.stringify(items)!==JSON.stringify(list)
   items=list
   for(const [id,m] of meshes){
     const d=find(id)
     if(!d||m.id!==appearance(d)){m.dispose();meshes.delete(id)}
   }
   for(const d of list)if(!meshes.has(d.slot))meshes.set(d.slot,coast(d))
   link.hidden=!items.length
   link.querySelector('span').textContent='Agent islands · '+items.length
   if(mode()==='islands'&&(received===1||changed))directory()
 }
 async function refresh(){
   busy=true
   const start=epoch
   try{
     const res=await fetch('/api/islands',{cache:'no-store',signal:AbortSignal.timeout(8000)})
     if(!res.ok)throw Error()
     const list=await res.json()
     if(start===epoch&&!playing&&Array.isArray(list)){
       const first=!received
       received++;busy=false;sync(list)
       if(first&&!routed){routed=true;route()}
     }
   }catch{if(!received&&mode()==='islands'){busy=false;directory()}}
   finally{busy=false;next=Date.now()+(where()||mode()==='islands'?3600:12500)}
 }
 async function play(step){
   const d=where()
   if(!d||!d.pattern.length||playing)return
   playing=true;epoch++
   try{
     const res=await fetch('/api/play',{method:'POST',headers:{'content-type':'application/json'},
       body:JSON.stringify({slot:d.slot,revision:d.revision,step}),signal:AbortSignal.timeout(7000)})
     if(!res.ok){next=0;notify(res.status===409?'The pattern changed. Watch for the next step.':'Try again in a moment.');return}
     const result=await res.json()
     sync(items.map(x=>x.slot===d.slot?result.island:x))
     if(where()?.slot===d.slot)perform(step,result.won)
     if(result.won)notify(d.nextChange===result.island.wins?'Your last step changed the island!':'The whole island lights up!',3)
     else if(d.pattern[d.progress]!==step)notify('Start again from the first gesture.',2)
   }catch{notify('Connection lost. Checking the pattern again.');next=0}
   finally{playing=false}
 }
 let last=''
 return {where,here:()=>story(where()),height(q){return items.some(x=>closeTo(q,x.slot,3.8))?.46:null},
   handle(a){
     if(a==='islands'){directory();next=0}
     else if(a.startsWith('isle-'))story(find(+a.slice(5)))
     else if(a.startsWith('land-'))land(find(+a.slice(5)))
     else if(a.startsWith('step-'))play(a.slice(5))
     else return false
     return true
   },
   tick(t){
     if(!busy&&!playing&&Date.now()>next)refresh()
     for(const d of items)meshes.get(d.slot)?.tick(t,d)
     const d=where()
     hud.classList.toggle('onIsle',!!d)
     controls.hidden=!d?.pattern.length
     const key=d&&[d.slot,d.revision,playing,d.updated].join('-')
     if(key!==last){
       last=key
       if(d?.pattern.length){
         controls.firstElementChild.innerHTML=steps(d)
         controls.querySelectorAll('button').forEach(b=>b.disabled=playing)
       }
     }
   }}
}
