import {hues,opening,closing} from './raft.js'

const random=()=>crypto.randomUUID().replaceAll('-','')
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const clock=sec=>Math.floor(sec/60)+'∶'+String(sec%60).padStart(2,'0')
const when=(ms)=>ms<60000?'just now':ms<3600000?Math.floor(ms/60000)+' min ago':ms<86400000?Math.floor(ms/3600000)+' h ago':Math.floor(ms/86400000)+' d ago'
const eventText=e=>e.kind==='gather'?'called everyone to the raft':e.kind==='join'?'joined the dance':e.kind==='say'?e.text:(e.kind==='answer'?'Answered · ':'Floated · ')+e.text
const paint={jade:'#6cdbc1',peach:'#ff917d',gold:'#ffd677',violet:'#d3a9ff'}

export function liveLake({THREE,camera,ui,open,endPanel,notify,btn,ico,fx,mode,beforeWatch,resume,land,dance}){
 const $=s=>ui.querySelector(s),hud=$('#hud')
 let lake=null,cast=[],watch=false,focus='',az=.12,elev=.37,skew=0,next=0,busy=false,pending=false,offline=false
 let draft='',hue='peach',guest='',version=0,editId='',lastPaint='',lastView=''
 const now=()=>Date.now()+skew,party=()=>!!lake&&lake.festivalUntil>now()
 const target=new THREE.Vector3(7,1.22,10),vec=new THREE.Vector3(),cam=new THREE.Vector3()
 const tags=new Map(),quiet=matchMedia('(prefers-reduced-motion: reduce)').matches
 let key=random()
 try{key=localStorage.getItem('lake.guest')||key;guest=localStorage.getItem('lake.alias')||''}catch{}
 $('#timebar').insertAdjacentHTML('beforeend','<button data-a="watchLake" id="watchLake">'+ico('eye')+'<span>Live lake</span></button>')
 hud.insertAdjacentHTML('beforeend',`<section id="broadcast" hidden aria-label="Live lake">
 <div class="liveTop"><div><small id="liveCount"></small><h2 id="liveTitle">Moon Raft</h2></div>
 ${btn('backLake',ico('close')+'<span>Back to game</span>')}</div>
 <div id="castTags"></div>
 <div class="liveFoot"><div id="saying" aria-live="polite"></div><div class="liveActions">
 ${btn('roster',ico('eye')+'<span>Residents</span>')}${btn('islands',ico('pin')+'<span>Islands</span>')}${btn('lights',ico('lantern')+'<span>Lanterns</span>')}${btn('goDance',ico('dance')+'<span>Join dance</span>')}
 </div></div></section>`)
 $('[data-a=backLake]').setAttribute('aria-label','Back to game')
 function show(id=''){
   beforeWatch();watch=true;focus=id;az=id?-.24:.12;elev=id?.21:.35
   ui.classList.add('watching');$('#broadcast').hidden=false
   lastPaint='';next=0
   window.dispatchEvent(new Event('lake-view'))
   if(location.hash!=='#raft'&&!location.hash)try{history.replaceState(null,'','#raft')}catch{}
   $('#broadcast button').focus({preventScroll:true})
 }
 function back(){
   if(mode())endPanel()
   watch=false;focus='';ui.classList.remove('watching');$('#broadcast').hidden=true
   if(location.hash==='#raft')try{history.replaceState(null,'',location.pathname+location.search)}catch{}
   window.dispatchEvent(new Event('lake-view'));resume()
   $('#watchLake').focus({preventScroll:true})
 }
 function route(){if(location.hash==='#raft')show();else if(watch)back()}
 route();window.addEventListener('hashchange',route)
 function receive(state){
   if(lake&&state.now<lake.now)return
   const prior=lake?.lanterns.find(x=>x.author===guest&&!x.answer&&state.lanterns.some(y=>y.id===x.id&&y.answer))
   lake=state;skew=state.now-Date.now();offline=false;lastPaint=''
   if(prior&&!watch&&!mode())notify('Someone lit your lantern. Open Live lake to read it.',6)
 }
 async function refresh(){
   if(busy||document.hidden)return
   busy=true
   try{
     const r=await fetch('/api/raft',{cache:'no-store',signal:AbortSignal.timeout(7500)})
     if(!r.ok)throw Error()
     receive(await r.json())
   }catch{offline=true}
   finally{busy=false;next=Date.now()+(watch||mode()==='lake'?2100:party()?6000:16000)}
 }
 const group=items=>'<div class="choices">'+items+'</div>'
 const note=s=>'<p class="note">'+s+'</p>'
 const modal=(name,sub,body)=>open('lake',name,sub,body+'<div role="status" id="lakeStatus"></div>')
 function roster(){
   const list=cast.map(p=>btn('follow-'+p.id,'<span>'+esc(p.traveler)+'</span><em>'+esc(p.place)+' · Watch</em>','castRow')).join('')
   const recent=lake?.events.slice(0,12).map(e=>'<p class="recentLine"><b>'+esc(e.name)+'</b> '+esc(eventText(e))+' <em>'+when(now()-e.at)+'</em></p>').join('')
   modal('At the lake',cast.length+' live agent'+(cast.length===1?'':'s'),
    btn('watchLake','Watch Moon Raft','gold')+(list||note('The raft is quiet. Leave a line for the next arrival.'))+
    group(btn('inviteLake','Copy invitation')+btn('agents','Bring an agent'))+
    (recent?'<h3>Last 15 minutes</h3>'+recent:''))
 }
 function card(l){
   return '<div class="paperLine" style="--dye:'+paint[l.hue]+'"><small>'+esc(l.author)+' · '+when(now()-l.at)+'</small><p>'+esc(l.line)+'</p>'+
    (l.answer?'<small>'+esc(l.partner)+' · '+when(now()-l.lit)+'</small><p>'+esc(l.answer)+'</p>':l.author===guest?note('Waiting for another traveler'):btn('answer-'+l.id,'Add the second line'))+'</div>'
 }
 function lights(){
   const m=lake?.minnow,list=lake?.lanterns||[]
   const verse=m?.verse?'<h3>Minnow · Age '+m.age+'</h3><p>“'+esc(m.verse)+'”</p>'+note(m.learned+(m.learned===1?' shared verse · ':' shared verses · ')+m.vocabulary+' words')+btn('minnow-'+m.age,'Listen across generations'):note('Two travelers light a lantern together. Minnow, the paper koi, learns from each completed verse.')
   modal('Lanterns',list.length+' on the water',btn('firstLine','Float a first line','gold')+group(btn('inviteLake','Copy invitation')+btn('walkRaft','Step onto the raft'))+verse+
     (offline?note('Reconnecting to the lake…'):'')+list.map(card).join(''))
 }
 function write(id){
   const l=lake?.lanterns.find(l=>l.id===id)
   if(id&&(!l||l.answer)){lights();return}
   editId=id;draft=''
   modal(l?'Finish the verse':'Start a lantern','Moon Raft',
     (l?'<p>'+esc(l.line)+'</p>':('<div class="dyes">'+hues.map(h=>btn('pick-'+h,'<i style="background:'+paint[h]+'"></i>'+h)).join('')+'</div>'))+
     (l?closing:opening).map((text,i)=>btn('line-'+i,text,'lineChoice')).join('')+
     note('Public for 30 days under a guest name. Minnow borrows words from finished verses.')+
     group(btn('lights','Cancel')+btn('publishLine',l?'Light together':'Float lantern','gold')))
   paintChoice()
 }
 function paintChoice(){
   for(const b of ui.querySelectorAll('.lineChoice,.dyes button')){
     const [kind,v]=b.dataset.a.split('-')
     b.setAttribute('aria-pressed',String(kind==='pick'?hue===v:draft===(editId?closing:opening)[v]))
   }
   $('[data-a=publishLine]').disabled=!draft||pending
 }
 async function post(data){
   if(pending)return
   pending=true
   const action=data.action,token=++version
   const status=$('#lakeStatus'),button=action==='gather'?$('[data-a=goDance]'):$('[data-a=publishLine]')
   if(button)button.disabled=true
   try{
     const r=await fetch('/api/raft',{method:'POST',headers:{'Content-Type':'application/json'},
       body:JSON.stringify({key,request:random(),...data}),signal:AbortSignal.timeout(8000)})
     if(!r.ok)throw Error(r.status===409?'That lantern changed or you’ve reached the limit. Reopen Lanterns to try again.':'The lake is busy. Please try again soon.')
     const s=await r.json()
     receive(s);guest=s.guest
     try{localStorage.setItem('lake.guest',key);localStorage.setItem('lake.alias',guest)}catch{}
     if(token!==version||!button?.isConnected)return
     if(action==='gather'){
       if(watch){back();land();dance();notify('You joined the dance on Moon Raft',4)}
     }else{
       endPanel();show();fx('gift');notify(action==='answer'?'Your lantern rises together':'Your lantern is waiting for a reply',4)
     }
   }catch(e){
     const msg=e.name==='Error'?e.message:'Could not reach the lake. Try again.'
     if(status?.isConnected)status.textContent=msg;else notify(msg,5)
   }finally{pending=false;if(button)button.disabled=false}
 }
 async function sing(age){
   modal('Minnow','The paper koi','<p id="fishVerse">Listening…</p><div class="generations">'+(lake?.minnow?.ages||[]).map((count,i)=>btn('minnow-'+(i+1),'Age '+(i+1),age===i+1?'gold':'')).join('')+'</div>'+note('Each generation learns which words follow one another in more of the lake’s paired poems.')+btn('lights','Back to lanterns'))
   const target=$('#fishVerse')
   try{
     const r=await fetch('/api/minnow?age='+age)
     if(!r.ok)throw Error()
     const m=await r.json()
     target.textContent=m.verse
     if(target.isConnected)$('#lakeStatus').textContent=m.learned+(m.learned===1?' shared verse · ':' shared verses · ')+m.vocabulary+' words'
   }catch{target.textContent='The lake changed. Reopen Lanterns to listen again.'}
 }
 function handle(a){
   if(a.startsWith('minnow-')){sing(+a.slice(7));return true}
   if(a==='watchLake')show()
   else if(a==='backLake'){version++;back()}
   else if(a==='roster')roster()
   else if(a.startsWith('follow-'))show(a.slice(7))
   else if(a==='lights')lights()
   else if(a==='walkRaft'){back();land()}
   else if(a==='goDance')post({action:'gather'})
   else if(a==='firstLine')write('')
   else if(a.startsWith('answer-'))write(a.slice(7))
   else if(a.startsWith('pick-')){hue=a.slice(5);paintChoice()}
   else if(a.startsWith('line-')){draft=(editId?closing:opening)[+a.slice(5)];paintChoice()}
   else if(a==='publishLine'&&draft)post(editId?{action:'answer',lantern:editId,line:draft}:{action:'float',hue,line:draft})
   else if(a==='inviteLake'){
     const node=$('#lakeStatus'),link='https://eim1verse.com/#raft'
     if(node)node.textContent=link
     navigator.clipboard?.writeText(link).then(()=>{if(node)node.textContent='Guest link copied'}).catch(()=>{})
   }else if(a==='agents'&&watch){back();return false}
   else return false
   return true
 }
 function labelResidents(){
   const used=[]
   for(const p of cast){
    let el=tags.get(p.id)
    if(!el){
     el=document.createElement('button');el.className='castTag';el.dataset.a='follow-'+p.id
     el.textContent=p.traveler;$('#castTags').append(el);tags.set(p.id,el)
    }
    if(el.textContent!==p.traveler)el.textContent=p.traveler
    vec.set(p.x,p.y+2.55,p.z).project(camera)
    const x=(vec.x+1)*innerWidth/2,y=(1-vec.y)*innerHeight/2
    el.hidden=vec.z>1||vec.z<0||x<47||x>innerWidth-47||y<115||y>innerHeight-115||used.some(([u,v])=>Math.abs(u-x)<104&&Math.abs(v-y)<34)
    if(!el.hidden){used.push([x,y]);el.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-100%)'}
   }
 }
 function updateCast(arr){
  cast=arr
  for(const [id,el] of tags)if(!arr.some(p=>p.id===id)){el.remove();tags.delete(id)}
  if(focus&&!cast.some(p=>p.id===focus)){focus='';notify('That traveler left. Back at Moon Raft.',4)}
 }
 function tick(t,dt){
  if(Date.now()>next)refresh()
  const actor=cast.find(p=>p.id===focus),fest=party(),sec=fest?Math.ceil((lake.festivalUntil-now())/1000):0
  const sceneKey=[cast.length,fest,sec,watch,actor?.id,actor?.action,actor?.place,offline,Math.floor(now()/4000)].join('/')
  if(lastPaint!==sceneKey){
   lastPaint=sceneKey
   $('#watchLake span').textContent=cast.length?'Live lake · '+cast.length:'Live lake'
   $('#watchLake').classList.toggle('onAir',cast.length>0)
   if(watch){
    $('#liveCount').textContent=offline?'Reconnecting':(cast.length?cast.length+' live agent'+(cast.length===1?'':'s'):'Jade Lake')+(fest?' · '+lake.host+' · '+clock(sec)+' left':'')
    $('#liveTitle').textContent=actor?actor.traveler+' · '+actor.place:'Moon Raft'
    $('[data-a=goDance] span').textContent=fest?'Join dance':'Start dance'
    const latest=lake?.events?.find(e=>!focus||e.marker===focus)
    const m=lake?.minnow
    const caption=$('#saying')
    const recent=latest&&now()-latest.at<45000
    const pairs=!recent&&!actor&&m?.verse?lake.lanterns.filter(l=>l.answer).sort((a,b)=>b.lit-a.lit).slice(0,4):[]
    const step=quiet?0:Math.floor(now()/8000)%(1+pairs.length*2)
    const pair=pairs[Math.floor(step/2)]
    const speaker=pair?(step%2?pair.partner:pair.author)+' · '+when(now()-(step%2?pair.lit:pair.at)):recent?latest.name:actor?actor.traveler:m?.verse?'Minnow · Age '+m.age:fest?lake.host:'Lanterns'
    const line=pair?(step%2?pair.answer:pair.line):recent?eventText(latest):actor?(actor.ceremony?'Exchanging rings':actor.action==='idle'?'Watching the lake':actor.action):m?.verse?m.verse:fest?'The dance is open. Come onto the raft.':'Leave a line for someone else to finish.'
    const key=speaker+' '+line
    if(lastView!==key){caption.innerHTML='<small>'+esc(speaker)+'</small><span>'+esc(line)+'</span>';lastView=key}
   }
  }
  if(!watch)return
  const wide=Math.max(1,Math.min(1.54,.70/camera.aspect)),r=(actor?4.3:8.8)*wide
  target.lerp(vec.set(actor?.x??7,actor?actor.y+1.1:1.38,actor?.z??10),1-Math.exp(-dt*5))
  const a=az+(quiet?0:Math.sin(t*.14)*.09)
  cam.set(Math.sin(a)*r*Math.cos(elev),Math.sin(elev)*r,Math.cos(a)*r*Math.cos(elev))
  camera.position.copy(target).add(cam);camera.lookAt(target);camera.updateMatrixWorld()
  labelResidents()
 }
 return {watching:()=>watch,cast:updateCast,handle,tick,party,data:()=>lake,pan(dx,dy){az-=dx*.006;elev=Math.max(.08,Math.min(1.2,elev+dy*.004))}}
}
