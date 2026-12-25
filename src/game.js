import {islandLife} from './islands.js'
import {liveLake} from './liveLake.js'
import {inviteCode,shareLink} from './share.js'
import {makeDanceRipple} from './ripple.js'
import {openLoom} from './loom.js'
import {openCompanion} from './companion.js'
import {STOPS,SPAWN,LIMIT} from './map.js'
import {INTRO,MOTIFS,PEOPLE,SEASONS,GIFTS,PALETTES,LINES,CHAPTERS,ico} from './river.js'

export function startGame({THREE,scene,renderer,camera,world,createPerson,quality,sound}){
const {Vector3,MathUtils}=THREE, {clamp,damp}=MathUtils
const $=q=>document.querySelector(q), ui=$('#ui'), canvas=renderer.domElement
const saveKey='river-of-years.v1'
let data
try{ data=JSON.parse(localStorage.getItem(saveKey)) }catch{}
if(!data || data.bonds?.length!==17) data={time:0,round:0,progress:0,wish:0,coat:0,met:[],bonds:Array(17).fill(0),last:[],x:SPAWN.x,z:SPAWN.z,yaw:0}
const hero=createPerson(-1), root=hero.root,p=root.position
scene.add(root)
p.set(data.x,world.height(data.x,data.z),data.z)
root.rotation.y=data.yaw+Math.PI
const active=()=>data.progress<7?data.progress:-1, unlocked=()=>data.round?6:Math.max(0,data.progress-1)
const years=()=>data.time/60, age=()=>clamp(years()%60/60,0,1), year=()=>Math.floor(years())+1
const chapter=()=>CHAPTERS.filter(c=>years()>=60*c[0]).length
const canWear=i=>i<7?i<=unlocked():i-7<chapter()
const palette=()=>data.coat===-1?data.customRobe:PALETTES[data.coat]?.[1]||null
const ground=q=>isles.height(q)??world.height(q.x,q.z)
let yaw=data.yaw,pitch=.18,dist=4.85, altitude=0,vel=0,gliding=false, walkTo=-1
let now=0,dancing=false,gesture='',gestureEnd=0,showEnd=0,festival=0, speed=0, nearest=-1, target=-1, hidden=false,audio=false,joyX=0,joyY=0
let guideNext=false,toastUntil=0, saveAt=0, stepAt=0, hudKey='',mode='',task=null,pressed=new Set(),drag=null,jump=false,jumpHeld=0,online=0,agents=0
const save=()=>{try{localStorage.setItem(saveKey,JSON.stringify(Object.assign(data,{x:p.x,z:p.z,yaw})))}catch{}}
window.addEventListener('pagehide',save)
const fx=e=>{if(audio)sound(e)}
const btn=(a,t,c='')=>'<button class="'+c+'" data-a="'+a+'">'+t+'</button>'
const tool=(a,t,k)=>'<button data-a="'+a+'" title="'+t+(k?' ('+k+')':'')+'" aria-label="'+t+'">'+ico(a)+'</button>'
const mobile=matchMedia('(pointer:coarse)').matches
if(mobile) ui.classList.add('touch')
ui.innerHTML=`
<div id="hud">
 <div id="brand"><div class="crest" aria-hidden="true">${ico('seal')}</div><div><a href="/story" target="_blank" rel="noopener" aria-label="EIM-1 Universe story (opens in a new tab)" title="Read the story of EIM-1 Universe"><strong>EIM-1 Universe</strong></a><small id="place"></small></div></div>
 <div id="timebar"><button id="season" data-a="time" title="Lifetimes (T)"></button><span id="other"></span></div>
 <nav>${tool('map','Map','M')+tool('book','Journal','J')+tool('robe','Wardrobe','R')+tool('mute','Sound','')+tool('menu','Menu','Esc')}</nav>
 <button id="objective" data-a="quest"><span class="gem">${ico('lantern')}</span><span id="goal"></span></button>
 <div id="nametags"></div><button id="seek" data-a="seek"></button>
 <div id="hints"><kbd>WASD</kbd> Move <i></i>Drag to look <i></i><kbd>Space</kbd> Hold to fly <i></i><kbd>X</kbd> Dance</div>
 <div id="stick"><div id="nub"></div></div>
 <div id="acts">${tool('dance','Dance','X')}<button data-a="jump" id="jump" aria-label="Hold to fly">${ico('jump')}<small>Fly</small></button></div>
 <button id="interact" data-a="interact"></button>
 <div id="toast" role="status"></div>
</div>
<button id="restore" data-a="eye" aria-label="Show controls">${ico('eye')}</button>
<div id="shade" hidden><section id="panel" role="dialog" aria-modal="true" tabindex="-1"></section></div>`
const tags=$('#nametags'),panel=$('#panel'),shade=$('#shade'),npcs=[]
for(let i=0;i<17;i++){
 const who=createPerson(i),person=who.root
 let j=i<7?i:(i-7)%7, s=STOPS[j],x=s.x*.935,z=s.z*.935
 if(i===0){x=.78;z=7.1}
 if(i>6){x=s.x+2.6*Math.cos(i*2);z=s.z+2.6*Math.sin(i*2)}
 const h=world.collide(x,z)
 x=h[0];z=h[1]
 person.position.set(x,world.height(x,z),z)
 person.rotation.y=i===0?-.3:Math.atan2(-x,-z)
 scene.add(person)
 const tag=document.createElement('button')
 tag.dataset.a='person'+i
 tag.className='tag'
 tag.innerHTML='<span>'+ico('star')+'</span><b>'+PEOPLE[i][0]+'</b><small></small>'
 tags.appendChild(tag)
 npcs.push({who,i,tag,x,z,home:j,danceAt:Infinity,danceEnd:0,reply:0,action:'',pos:person.position,face:person.rotation.y})
}
const pos=i=>npcs[i].pos
const distance=(a,b=p)=>Math.hypot(a.x-b.x,a.z-b.z)
const vec=new Vector3()
function notify(s,d=3){$('#toast').textContent=s;toastUntil=now+d;$('#toast').classList.add('up')}
function resetControls(){pressed.clear();joyX=joyY=0;$('#nub').style.transform='none';jump=false;drag=null}
function endPanel(){
 panel.removeAttribute('aria-labelledby')
 if((mode==='agents'||mode==='contribute')&&location.hash==='#'+mode){
  try{history.replaceState(null,'',location.pathname+location.search)}catch{}
 }
 $('#hud').inert=false;shade.hidden=true;mode='';task=null;resetControls();panel.innerHTML='';save()
}
function open(key,head,sub,content){
 resetControls();walkTo=-1
 $('#hud').inert=true;mode=key;task=null
 panel.className=key;shade.hidden=false
 panel.innerHTML='<header><div><small>'+sub+'</small><h2>'+head+'</h2></div>'+tool('close','Close')+'</header>'+content
 if(key==='agents'||key==='contribute'){
  const title=key==='agents'?'companionTitle':'contributionTitle'
  panel.querySelector('h2').id=title
  panel.setAttribute('aria-labelledby',title)
 }else panel.removeAttribute('aria-labelledby')
 panel.scrollTop=0;panel.focus({preventScroll:true})
}
const shareButton=()=>btn('share',ico('gift')+' Invite a friend')
let silk
function invitation(){
 $('#silkGift')?.remove()
 silk=inviteCode(location.hash)
 if(location.hash==='#agents'){companion();return}
 if(!silk)return
 const note=document.createElement('aside')
 note.id='silkGift'
 note.innerHTML=btn('wearGift','<span class="swatches">'+silk.map(c=>'<i style="background:'+c+'"></i>').join('')+'</span> Wear your friend’s silk')+'<button data-a="dismiss" aria-label="Dismiss invitation">'+ico('close')+'</button>'
 $('#hud').append(note)
}
function dismiss(){
 $('#silkGift')?.remove();silk=null
 if(inviteCode(location.hash))try{history.replaceState(null,'',location.pathname+location.search)}catch{}
}
invitation()
window.addEventListener('hashchange',invitation)
function companion(){
 if(hidden)toggleUI()
 open('agents','Bring an agent','The poet’s loom','<div id="companion"></div>')
 openCompanion($('#companion'),{
  wear(colors){
   data.customRobe=colors.slice();data.coat=-1;save();fx('chime')
  },
  replay(gift){
   dance(true)
   window.dispatchEvent(new CustomEvent('river-echo',{detail:gift}))
   notify('Recorded dance · '+gift.traveler,6)
  }
 })
}
const lake=liveLake({THREE,camera,ui,open,endPanel,notify,btn,ico,fx,mode:()=>mode,
 beforeWatch(){if(mode)endPanel();if(hidden)toggleUI();walkTo=-1;resetControls();root.visible=false},
 resume(){root.visible=true},
 land(){
   home();yaw=0;pitch=.21;dist=5.1
   const x=7+(Math.random()-.5)*2
   p.set(x,0,12.85);root.rotation.y=Math.PI;save()
 },dance:()=>dance(true)})
const isles=islandLife({T:THREE,scene,ui,p,open,endPanel,btn,ico,lake,notify,mode:()=>mode,
 travel(spot){
   walkTo=-1;altitude=vel=speed=0;guideNext=false;dancing=false;gestureEnd=0
   const r=Math.hypot(spot.x,spot.z),x=spot.x/r,z=spot.z/r
   p.set(spot.x-3.1*x,.46,spot.z-3.1*z);yaw=Math.atan2(-x,-z);pitch=.24;dist=6.9
   root.rotation.y=Math.atan2(x,z);save()
 },
 perform(step,won){dancing=step==='dance';gesture=step;gestureEnd=now+1.6;if(won)festival=now+8}
})
const row=(a,t)=>'<div class="row"><span>'+a+'</span><b>'+t+'</b></div>'
function contribute(){
 const guide='https://github.com/bertona88/eim1-universe#contribute'
 const back=mode==='islands'?'islands':mode==='menu'?'menu':null
 if(mode)endPanel()
 if(hidden)toggleUI()
 open('contribute','Propose a world addition','Jade Lake · GitHub',`
 <p>What if the ferry ran by moonlight, or a bow could wake a sleeping bridge?</p>
 <p class="note">You or your agent can propose new places, characters and rules in a GitHub pull request. The maintainer decides which changes go live.</p>
 <div class="links"><a href="${guide}" target="_blank" rel="noopener noreferrer">Read the GitHub contribution guide</a></div>
 <h3>A prompt for your agent</h3>
 <blockquote>Choose one addition to Jade Lake. Build and test it locally. If you have permission to publish, open a GitHub pull request. Otherwise, show me the draft.<span hidden> Follow the guide at ${guide}</span></blockquote>
 ${btn('copyPrompt','Copy prompt for my agent','gold')}
 <div role="status"></div>
 ${back?btn(back,back==='islands'?'Back to agent islands':'Back to menu'):''}`)
}
async function copyPrompt(){
 const prompt=panel.querySelector('blockquote'),status=panel.querySelector('[role=status]')
 try{
  await navigator.clipboard.writeText(prompt.textContent)
  status.textContent='Prompt and guide link copied.'
 }catch{
  prompt.querySelector('span').hidden=false
  status.textContent='Copy the selected prompt and guide link manually.'
  if(prompt.isConnected)window.getSelection()?.selectAllChildren(prompt)
 }
}
function contributionRoute(){if(location.hash==='#contribute')contribute()}
contributionRoute()
window.addEventListener('hashchange',contributionRoute)
function menu(reset=false){
 open('menu','EIM-1 Universe','Valley guide',reset?'<p>Erase your years, friendships and keepsakes on this device?</p>'+btn('delete','Erase journey')+btn('menu','Cancel'):`
 <p>Carry one wish across seven islands. Follow the gold star or tap a name to fly there.</p>
 <a class="storyLink" href="/story" target="_blank" rel="noopener" aria-label="Read the story of EIM-1 Universe (opens in a new tab)">Read the story of EIM-1 Universe</a>
 ${btn('watchLake',ico('eye')+' Watch the lake')+btn('islands',ico('pin')+' Agent islands')}
 ${btn('agents','<i class="agentMark" aria-hidden="true"></i> Bring an agent')}
 ${btn('contribute',ico('star')+' Propose a world addition')}
 ${row(mobile?'Drag the stick':'W A S D · Arrow keys','Move')+row('Drag the view','Look around')+row(mobile?'Hold Fly':'Hold Space','Rise and glide')+row(mobile?'Tap a name':'E · Enter','Talk or travel')+row(mobile?'Dance':'X','Invite a crowd')+row(mobile?'Tap the map':'M · J · R','Map · Journal · Robes')}
 <p>One minute here is a year. After sixty years you grow young again. Your bonds and keepsakes stay. Progress saves on this device.</p>
 ${shareButton()+btn('time',ico('time')+' Explore lifetimes')}<div class="choices">${btn('eye','Hide controls')+btn('home','Return home')+btn('reset','Start over')+btn('close','Resume','gold')}</div><div class="links"><a href="/guide" target="_blank" rel="noopener">Game guide</a><a href="/blog" target="_blank" rel="noopener">Lake journal</a><a href="/source" target="_blank" rel="noopener">GitHub source</a></div>`)
}
function atlas(){
 const terrain=STOPS.map(({id,x,z})=>[50+x*1.76,50+z*1.7,id])
 const banks=terrain.slice(1).map(([x,y])=>x*3.2+','+y*2.15).join(' ')
 let map='<svg viewBox="0 0 320 215" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="#f4cf90">'
 map+='<ellipse cx="160" cy="107.5" rx="148" ry="101" stroke-opacity=".33"/><ellipse cx="160" cy="107.5" rx="144" ry="97" stroke-opacity=".22"/>'
 map+='<polygon points="'+banks+'" fill="#d09744" fill-opacity=".08" stroke-opacity=".62"/>'
 for(let i=1;i<=3;i++)map+='<line x1="'+terrain[i][0]*3.2+'" y1="'+terrain[i][1]*2.15+'" x2="'+terrain[i+3][0]*3.2+'" y2="'+terrain[i+3][1]*2.15+'" stroke-opacity=".62"/>'
 for(let k=0;k<4;k++)map+='<path d="M22 '+(98+k*6)+'q5 4 10 0t10 0 10 0M268 '+(98+k*6)+'q5 4 10 0t10 0 10 0" stroke-opacity=".42"/>'
 map+='</g></svg>'
 const pins=terrain.map(([x,y,i])=>'<button data-a="person'+i+'" class="'+(i===active()?'gold':'')+'" style="left:'+x+'%;top:'+y+'%">'+PEOPLE[i][0]+'</button>').join('')
 const u=clamp(50+p.x*1.76,4,96), v=clamp(50+p.z*1.7,4,96)
 return '<div id="atlas">'+map+pins+'<i title="You" style="left:'+u+'%;top:'+v+'%"></i></div>'
}
function map(){
 open('map','The seven islands','Travel by wind',atlas()+btn('islands',ico('pin')+' Explore agent islands','gold')+'<p class="note">The jade dot marks your place. Choose a keeper to fly there.</p>'+STOPS.map((s,i)=>btn('person'+i,'<span>'+ico(i<data.progress?'check':i===active()?'star':'pin')+s.name+'</span><em>'+PEOPLE[i][0]+' · '+Math.round(distance(pos(i)))+' m</em>',i===active()?'gold':'')).join(''))
}
function book(){
 open('book','The river journal','Year '+year()+'  ·  '+data.round+(data.round===1?' wish released':' wishes released'),`
 <p>${data.progress?'“'+MOTIFS[data.wish]+'.”':'Find Lian on the bridge to begin a wish.'}</p>
 <div class="sealrow">${INTRO.map((a,i)=>'<span class="'+(i<data.progress?'lit':'')+'" title="'+a[4]+'">'+ico('lantern')+'</span>').join('')}</div>
 <h3>Kept this journey</h3><p>${INTRO.slice(0,data.progress).map(a=>a[4]).join(' · ')||'No keepsakes yet.'}</p>
 ${btn('time',ico('time')+' Lifetimes · '+chapter()+' / 5')}<h3>Friends · ${data.met.length} / 17</h3>
 <p>Visit a friend to make them a gift with silk and memories. Each friend accepts one gift per year.</p>
 ${PEOPLE.map(([name,job],i)=>btn('person'+i,'<span>'+name+'<em>'+job+'</em></span><em>'+(data.met.includes(i)?'♥'.repeat(data.bonds[i])+'♡'.repeat(3-data.bonds[i]):'Find')+'</em>')).join('')}`)
}
function lifetimes(){
 const next=CHAPTERS[chapter()]
 const rest=next?btn('rest','Rest until year '+(next[0]*60+1),'gold'):btn('close','Back to the lake','gold')
 open('time','Lifetimes','Year '+year()+'  ·  '+chapter()+' of 5',`
 <p>A minute is a year here. Live through each chapter or rest to reach it early. Your wish and friendships travel with you.</p>
 ${rest}
 ${CHAPTERS.map(([h,name,line],i)=>'<h3>'+name+'</h3>'+row('Year '+(h*60+1),'Robe · '+PALETTES[i+7][0])+(chapter()>i?'<p>'+line+'</p>'+btn('coat'+(i+7),'Wear '+PALETTES[i+7][0]):'')).join('')}`)
}
function rest(){
 const next=CHAPTERS[chapter()]
 if(!next)return
 data.time=next[0]*3600
 save();fx('chime')
 open('time',next[1],'Year '+year()+' · A new lifetime','<p>'+next[2]+'</p>'+btn('coat'+(chapter()+6),'Wear '+PALETTES[chapter()+6][0],'gold')+btn('close','Explore the lake')+btn('time','Lifetimes'))
}
function closet(){
 open('robe','Silk & dye','Your wardrobe','<p>Carry a wish to unlock new colors. Select a robe to wear it.</p>'+btn('loom',ico('robe')+' Weave a poem'+(data.coat===-1?' · Wearing':''),'gold')+PALETTES.map(([name,colors],i)=>'<button data-a="coat'+i+'" '+(i===data.coat?'class="gold" ':'')+(!canWear(i)?'disabled':'')+'><span><span class="swatches">'+(colors||['#13746e','#7cba9a','#db4a37']).map(c=>'<i style="background:'+c+'"></i>').join('')+'</span>'+name+'</span><em>'+(!canWear(i)?(i<7?PEOPLE[i][0]:'Year '+(CHAPTERS[i-7][0]*60+1)):i===data.coat?'Wearing':'')+'</em></button>').join(''))
}
function talk(i){
 if(i<0)return
 if(distance(pos(i))>4.5||altitude>2){fly(i);return}
 guideNext=false;target=i;walkTo=-1;dancing=false;fx('ambient')
 if(!data.met.includes(i))data.met.push(i)
 root.rotation.y=Math.atan2(pos(i).x-p.x,pos(i).z-p.z)
 npcs[i].face=root.rotation.y+Math.PI
 const [name,job]=PEOPLE[i]
 if(i===active()){
  open('talk',name,job+' · '+(i+1)+' of 7','<p>'+INTRO[i][2]+'</p>'+btn('begin',i===0?'Write a wish':i===6?'Fold the lantern':'I’ll help','gold')+btn('close','Another time'))
 }else{
  const gave=data.last[i]===year(),bond=data.bonds[i]
  open('talk',name,job+' · '+'♥'.repeat(bond)+'♡'.repeat(3-bond),'<p>'+LINES[i]+'</p>'+(gave?'<p class="note">Come back next year for another gift.</p>':data.progress>1||data.round?btn('give','Make a gift','gold'):'<p class="note">Visit the weaver first to make gifts.</p>')+'<div class="choices">'+btn('wave','Wave')+btn('bow','Bow')+btn('dance','Dance')+(bond>=2?btn('embrace','Embrace'):'')+'</div>')
 }
 save()
}
function gift(){
 open('talk','Make a gift','For '+PEOPLE[target][0],'<p>Weave a memory into silk.</p>'+GIFTS.slice(0,data.round?6:data.progress-1).map((g,i)=>btn('send'+i,ico('gift')+' Make '+g)).join(''))
}
function emote(a){
 endPanel();gesture=a;gestureEnd=now+2.3
 npcs[target].reply=gestureEnd;npcs[target].action=a
 if(a==='embrace'){const n=pos(target);p.x=n.x-.58*Math.sin(root.rotation.y);p.z=n.z-.58*Math.cos(root.rotation.y);p.y=ground(p)}
 notify(PEOPLE[target][0]+(a==='wave'?' waves back.':a==='bow'?' bows in return.':' holds you close.'))
}
const shuffled=items=>{let a=items.slice();for(let x=a.length-1;x>0;x--){let y=Math.random()*(x+1)|0;[a[x],a[y]]=[a[y],a[x]]}return a}
function begin(){
 const i=target
 let items=[],seq=[],title=['The first lantern','A tangle of silk','Ink on water','A glimpse of stars','Jasmine tea','Follow the wind','The last fold'][i]
 switch(i){
 case 0:items=MOTIFS;break
 case 1:items=shuffled(['#a53953','#ffeeda','#ed9c88']);seq=['#ffeeda','#ed9c88','#a53953'];break
 case 2:seq=['Moonlight','settles','on the','river'];items=shuffled(seq);break
 case 3:items=['✧','☾','✴'];seq=shuffled(items);break
 case 4:items=['Pour the tea'];break
 case 5:items=['North','East','South','West'];seq=shuffled(items);break
 case 6:items=['1','2','3','4','5'];seq=['1','5','2','4','3'];break
 }
 open('trial',title,PEOPLE[i][0]+' · '+STOPS[i].name,'<p>'+INTRO[i][3]+'</p><div id="puzzle" class="task'+i+'">'+(i===4?'<div id="dial"><i></i></div>':'')+items.map((v,k)=>btn('item'+k,i===1?'<span class="thread" style="background:'+v+'"></span>':v)).join('')+'</div><p id="feedback" aria-live="polite"></p>')
 task={items,seq,n:0,start:now,lock:0,last:-1,needle:0}
 if(i===1)[...panel.querySelectorAll('#puzzle button')].forEach((el,k)=>el.setAttribute('aria-label',['Pale gold','Peach','Dark red'][seq.indexOf(items[k])]))
 if(i===3)task.lock=now+3.1
 feedback()
}
function feedback(msg=''){
 let {seq,n}=task
 $('#feedback').textContent=msg||(['','Thread '+(n+1)+' of 3',seq.slice(0,n).join(' '),task.lock>now?'Watch closely…':'Your turn · '+n+' of 3','','Wind from the '+seq[n]+' · '+(n+1)+' of 4','Touch fold '+seq[n]][target])
}
function choose(k){
 if(!task||task.lock>now)return
 let q=task,i=target
 if(i===0){data.wish=k;complete();return}
 if(i===4){if(q.needle>=.33&&q.needle<=.67)complete();else feedback('A little off. Try the next pass.');return}
 if(q.items[k]!==q.seq[q.n]){
  if(i===3){q.n=0;q.start=now;q.lock=now+3.1;q.last=-1}
  feedback(i===3?'Try again. Watch the pattern.':i===6?'Start with fold '+q.seq[q.n]:i===1?'Try the palest thread left.':'Try another.');return
 }
 let button=panel.querySelector('[data-a=item'+k+']')
 if([1,2,6].includes(i))button.disabled=true
 fx('chime');if(++q.n===q.seq.length)complete();else feedback()
}
function complete(){
 let i=target
 data.bonds[i]=Math.max(1,data.bonds[i]);data.progress++;guideNext=i<6
 endPanel();fx('gift');gesture='bow';gestureEnd=now+1.6
 npcs[i].reply=gestureEnd;npcs[i].action='bow'
 if(i===6){
  data.round++;festival=now+24;dance(true);showEnd=now+5;fx('festival')
  notify('“'+MOTIFS[data.wish]+'.”',5)
 }else notify((i?INTRO[i][4]+' received':'Wish written')+(i?'  ·  '+PALETTES[i][0]+' unlocked':'  ·  Find Yue for silk'),3.7)
 save()
}
function ending(){
 open('ending','A wish takes flight','Festival of years · Year '+year(),'<p>“'+MOTIFS[data.wish]+'.”</p><p>Seven keepers carried your words. Watch the lanterns climb and the dance travel across the water.</p>'+btn('close','Join the festival','gold')+btn('again','Begin another wish')+shareButton())
}
function fly(i){
 if(mode)endPanel()
 if(i<0){ending();return}
 guideNext=false
 if(distance(pos(i))<=4.2&&altitude<1){talk(i);return}
 dancing=false;fx('ambient');gestureEnd=0
 walkTo=i
 if(hidden)toggleUI()
}
function seek(){
 if(walkTo>=0){walkTo=-1;notify('Flight canceled',1);return}
 fly(active())
}
const wave=makeDanceRipple(THREE,scene)
let source=null
function invite(x,z){
 source={x,z,y:world.height(x,z),at:now}
 // Grow the dance from each new dancer, so neighbors join in ripples.
 const pool=npcs.slice()
 let t=now+.25, queue=[{x,z}]
 while(pool.length){
  let next=[]
  for(let n of queue){
   let best=pool.slice().sort((a,b)=>distance(a.pos,n)-distance(b.pos,n)).slice(0,2)
   for(let c of best){
    c.danceAt=t+distance(c.pos,n)*.028;c.danceEnd=c.danceAt+16;pool.splice(pool.indexOf(c),1)
    next.push(c.pos)
   }
  }
  queue=next;t+=.95
 }
}
function dance(force=false){
 if(mode)endPanel()
 dancing=force||!dancing;walkTo=-1;gestureEnd=0
 $('#acts button').classList.toggle('on',dancing)
 if(dancing){invite(p.x,p.z);notify('Your dance is spreading…',3);fx('dance')}
 else fx('ambient')
}
function toggleUI(){if(mode)endPanel();hidden=!hidden;ui.classList.toggle('quiet',hidden)}
function startJump(){if(mode||jump)return;walkTo=-1;jump=true;jumpHeld=now;vel=5.8;if(dancing)dance()}
function home(){
 endPanel();guideNext=false;yaw=0;pitch=.18;dist=4.85
 p.set(SPAWN.x,world.height(SPAWN.x,SPAWN.z),SPAWN.z)
 root.rotation.y=Math.PI;walkTo=-1;altitude=vel=0;save()
}
function interact(){
 if(walkTo<0&&isles.where()){isles.here();return}
 if(walkTo>=0){seek();return}
 if(nearest>=0&&!guideNext){talk(nearest);return}
 seek()
}
function action(a){
 if(!a)return
 if(isles.handle(a)||lake.handle(a))return
 if(a.startsWith('person')){fly(+a.slice(6));return}
 if(a.startsWith('item')){choose(+a.slice(4));return}
 if(a.startsWith('coat')){
  const i=+a.slice(4)
  if(canWear(i)){data.coat=i;fx('chime');endPanel();notify('Wearing '+PALETTES[i][0])}
  return
 }
 if(a.startsWith('send')){
  const i=+a.slice(4)
  if(data.last[target]===year())return
  data.last[target]=year();data.bonds[target]=Math.min(3,data.bonds[target]+1)
  emote('bow');fx('gift');notify(PEOPLE[target][0]+' received '+GIFTS[i]+'  ·  '+'♥'.repeat(data.bonds[target]))
  return
 }
 if(['bow','wave','embrace'].includes(a)){emote(a);return}
 switch(a){
 case 'share':shareLink(data.coat===-1?data.customRobe:null,panel);break
 case 'agents':companion();break
 case 'contribute':contribute();break
 case 'copyPrompt':copyPrompt();break
 case 'dismiss':dismiss();break
 case 'wearGift':
  if(silk){
   data.coat=-1;data.customRobe=silk;save();fx('chime');notify('Wearing your friend’s silk.');dismiss()
  }
  break
 case 'menu':menu();break
 case 'reset':menu(true);break
 case 'delete':data={time:0,round:0,progress:0,wish:0,coat:0,met:[],bonds:Array(17).fill(0),last:[],x:SPAWN.x,z:SPAWN.z,yaw:0};festival=showEnd=0;if(dancing)dance();npcs.forEach(n=>{n.danceEnd=n.reply=0});home();break
 case 'close':endPanel();break
 case 'map':map();break
 case 'book':book();break
 case 'robe':closet();break
 case 'loom':openLoom({panel,current:data.customRobe||null,setRobe:colors=>{
   data.customRobe=colors;data.coat=-1;endPanel();notify('Your verse is woven into the silk.');fx('chime')
 },onBack:closet});break
 case 'eye':toggleUI();break
 case 'home':home();break
 case 'time':lifetimes();break
 case 'rest':rest();break
 case 'give':gift();break
 case 'interact':interact();break
 case 'begin':begin();break
 case 'dance':dance();break
 case 'again':data.progress=0;showEnd=0;endPanel();fly(0);break
 case 'quest':case 'seek':seek();break
 case 'mute':audio=!audio;sound(audio?'on':'off');$('[data-a=mute]').innerHTML=ico(audio?'sound':'mute');if(audio)fx(festival>now?'festival':dancing?'dance':'ambient');break
 }
}
ui.addEventListener('click',e=>{
 if(e.target===shade){endPanel();return}
 const b=e.target.closest('button')
 if(b){if(!b.disabled){b.blur();action(b.dataset.a)}}
})
const controls=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight']
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey)return
 let k=e.code
 if(mode){
  if(k==='Escape'||{KeyM:'map',KeyR:'robe',KeyJ:'book',KeyT:'time'}[k]===mode){e.preventDefault();endPanel()}
  else if((k==='Enter'||k==='KeyE')&&mode==='talk'&&document.activeElement===panel){e.preventDefault();if(!e.repeat)panel.querySelector('.gold')?.click()}
  else if(k==='Tab'){
   const all=[...panel.querySelectorAll('button:not(:disabled),a,input,textarea')], n=all.indexOf(document.activeElement)
   if(e.shiftKey&&n<=0){e.preventDefault();all.at(-1)?.focus()}
   if(!e.shiftKey&&n===all.length-1){e.preventDefault();all[0]?.focus()}
  }
  return
 }
 if(lake.watching()){
  if(k==='Escape'||controls.includes(k)){e.preventDefault();lake.handle('backLake')}
  return
 }
 if(document.activeElement?.tagName==='A'&&k==='Enter')return
 if(document.activeElement?.tagName==='BUTTON'&&(k==='Enter'||k==='Space'))return
 if(controls.includes(k)){e.preventDefault();pressed.add(k);return}
 if(e.repeat)return
 if(k==='Escape'&&hidden){toggleUI();return}
 if(k==='Space'){e.preventDefault();startJump();return}
 const act={KeyM:'map',KeyJ:'book',KeyT:'time',KeyR:'robe',KeyE:'interact',Enter:'interact',KeyX:'dance',KeyH:'eye',Escape:'menu'}[k]
 if(act){e.preventDefault();action(act)}
})
window.addEventListener('keyup',e=>{pressed.delete(e.code);if(e.code==='Space')jump=false})
window.addEventListener('blur',resetControls)
canvas.addEventListener('pointerdown',e=>{
 if(mode||drag)return
 drag={x:e.clientX,y:e.clientY,id:e.pointerId,dist:0}
 canvas.setPointerCapture(e.pointerId)
})
canvas.addEventListener('pointermove',e=>{
 if(!drag||drag.id!==e.pointerId)return
 let dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.dist+=Math.abs(dx)+Math.abs(dy)
 if(lake.watching()){lake.pan(dx,dy);drag.x=e.clientX;drag.y=e.clientY;return}
 yaw-=dx*.005;pitch=clamp(pitch+dy*.004,-.08,.95)
 drag.x=e.clientX;drag.y=e.clientY
})
canvas.addEventListener('pointerup',e=>{
 if(!drag||drag.id!==e.pointerId)return
 if(drag.dist<7&&!hidden&&!lake.watching()){
  let best=-1,closest=55
  for(let n of npcs){
   vec.copy(n.pos);vec.y+=1.2;vec.project(camera)
   if(vec.z<0||vec.z>1)continue
   let d=Math.hypot((vec.x+1)*innerWidth/2-e.clientX,(1-vec.y)*innerHeight/2-e.clientY)
   if(d<closest){closest=d;best=n.i}
  }
  if(best>=0)fly(best)
 }
 drag=null
})
canvas.addEventListener('pointercancel',()=>drag=null)
canvas.addEventListener('wheel',e=>{if(!mode)dist=clamp(dist+e.deltaY*.004,2.7,8)},{passive:true})
const stick=$('#stick'),nub=$('#nub'),up=$('#jump')
let joyId=-1
function joy(e){
 if(e.pointerId!==joyId)return
 const b=stick.getBoundingClientRect(),dx=e.clientX-b.left-b.width/2,dy=e.clientY-b.top-b.height/2
 let max=b.width*.32,l=Math.max(max,Math.hypot(dx,dy))
 joyX=dx/l;joyY=dy/l;nub.style.transform='translate('+joyX*max+'px,'+joyY*max+'px)'
}
stick.onpointerdown=e=>{stick.setPointerCapture(joyId=e.pointerId);joy(e)}
stick.onpointermove=joy
stick.onlostpointercapture=()=>{joyId=-1;joyX=joyY=0;nub.style.transform='none'}
up.onpointerdown=e=>{up.setPointerCapture(e.pointerId);startJump()}
up.onlostpointercapture=()=>jump=false
const angle=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k
const down=(...keys)=>Number(keys.some(k=>pressed.has(k)))
let currentAction='idle',lastDance=false,lastFestival=false
function move(dt){
 const keyX=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')+joyX
 const keyZ=down('KeyS','ArrowDown')-down('KeyW','ArrowUp')+joyY
 let size=Math.hypot(keyX,keyZ),dx=0,dz=0,want=0,arrive=-1
 if(size>.06){
  guideNext=false
  walkTo=-1
  const s=Math.sin(yaw),c=Math.cos(yaw)
  dx=(keyX*c+keyZ*s)/size;dz=(keyZ*c-keyX*s)/size
  want=Math.min(1,size)*(down('ShiftLeft','ShiftRight')||jump?7.2:4.2)
 }else if(walkTo>=0){
  let dest=pos(walkTo),d=distance(dest)
  if(d<2.8){
   if(altitude<.15){arrive=walkTo;walkTo=-1}
  }else{
   dx=(dest.x-p.x)/d;dz=(dest.z-p.z)/d
   want=Math.min(8.5,(d-2.45)*6)
   yaw=angle(yaw,Math.atan2(-dx,-dz),1-Math.exp(-dt*5))
   pitch=damp(pitch,.27,4,dt)
  }
  altitude=damp(altitude,clamp((d-3)*.65,0,3.8),6,dt);vel=0
 }
 if(want>.01){gestureEnd=0;root.rotation.y=angle(root.rotation.y,Math.atan2(dx,dz),1-Math.exp(-dt*15));dancing=false}
 if(walkTo<0){
  if(jump&&now-jumpHeld>.22){vel=damp(vel,altitude<7?3:0,12,dt)}
  else vel=Math.max(altitude>1.8?-3.2:-6,vel-14*dt)
  altitude=Math.max(0,Math.min(7.4,altitude+vel*dt));if(!altitude)vel=0
 }
 speed=damp(speed,want,want?15:24,dt)
 let nx=p.x+dx*speed*dt,nz=p.z+dz*speed*dt
 const r=Math.hypot(nx,nz)
 if(r>LIMIT){nx*=LIMIT/r;nz*=LIMIT/r}
 if(altitude<.5&&walkTo===-1&&arrive<0){
  ;[nx,nz]=world.collide(nx,nz)
  for(const n of npcs){
   const dx=nx-n.pos.x,dz=nz-n.pos.z,d=Math.hypot(dx,dz)
   if(d<.58){nx=n.pos.x+(d?dx*.58/d:.58);nz=n.pos.z+(d?dz*.58/d:0)}
  }
 }
 p.x=nx;p.z=nz;p.y=damp(p.y,ground(p)+altitude,30,dt)
 gliding=altitude>.1&&(walkTo>=0||jump&&now-jumpHeld>.22||vel<0&&altitude>1.2)
 currentAction=gliding?'glide':altitude>.05?'jump':dancing?'dance':gestureEnd>now?gesture:speed>5?'run':speed>.22?'walk':'idle'
 if(lastDance!==dancing){
  $('#acts button').classList.toggle('on',dancing)
  if(!dancing&&now>festival)fx('ambient')
  lastDance=dancing
 }
 if(audio&&speed>.8&&!altitude&&now>stepAt){fx(ground(p)<-.09?'water':'step');stepAt=now+(speed>5?.26:.4)}
 if(arrive>=0)talk(arrive)
}
function updateCamera(){
 let d=dist*(camera.aspect<.8?1.13:1),flat=d*Math.cos(pitch)
 camera.position.set(p.x+Math.sin(yaw)*flat,p.y+1.97+d*Math.sin(pitch),p.z+Math.cos(yaw)*flat)
 camera.rotation.order='YXZ';camera.rotation.set(-pitch,yaw,0)
 camera.updateMatrixWorld()
}
camera.near=.08;camera.far=240;camera.fov=55;camera.updateProjectionMatrix()
function people(t,dt){
 hero.update({t,dt,speed,action:currentAction,age:age(),colors:palette(),quality})
 let min=4.45;nearest=-1
 for(const n of npcs){
  const i=n.i,b=n.pos,d=distance(b),body=n.who.root,isDancing=now>=n.danceAt&&now<n.danceEnd
  const wants=mode==='talk'&&target===i||active()===i||walkTo===i
  if(d<4.45&&altitude<1.6&&(d<min&&(nearest<0||nearest!==active())||active()===i)){min=d;nearest=i}
  let walk=0
  if(i>6&&!isDancing&&!wants&&d>3&&!mode){
   const f=t*.15+i,g=i%2===0?1:-1
   const x=n.x+Math.sin(f*g)*1.3,z=n.z+Math.cos(f*g)*1.3
   const dx=x-b.x,dz=z-b.z
   if(dx*dx+dz*dz>.008){
    walk=Math.min(1.3,Math.hypot(dx,dz)*3)
    const a=Math.atan2(dx,dz);n.face=a
    const [nx,nz]=world.collide(b.x+Math.sin(a)*dt*walk,b.z+Math.cos(a)*dt*walk)
    b.set(nx,world.height(nx,nz),nz)
   }
  }else if(d<6||isDancing)n.face=Math.atan2(p.x-b.x,p.z-b.z)
  body.rotation.y=angle(body.rotation.y,n.face,1-Math.exp(-dt*6))
  const act=n.reply>now?n.action:isDancing?'dance':walk>.1?'walk':wants&&d<7&&t%7<1.6?'wave':'idle'
  if(d>33&&quality===0&&Math.floor(t*40+i)%3!==0)continue
  n.who.update({t:t+i*1.35,dt,speed:walk,action:act,age:age(),colors:null,quality})
 }
}
function labels(){
 let goalOff=false
 const W=innerWidth,H=innerHeight,occupied=[]
 const a=walkTo>=0?walkTo:active()
 for(const n of npcs){
  const el=n.tag,isGoal=n.i===a,d=distance(n.pos)
  if(!isGoal&&(d>9||W<600&&d>5)){el.hidden=true;continue}
  vec.copy(n.pos);vec.y+=2.06;vec.project(camera)
  let x=(vec.x+1)*W/2,y=(1-vec.y)*H/2
  const blocked=(W<696?x>W-150&&y<180:Math.abs(x-W/2)<125&&y<151)||vec.z>1||vec.z<0||x<35||x>W-35||y<115||y>H-65
  if(blocked||!isGoal&&occupied.some(([u,v])=>Math.abs(u-x)<78&&Math.abs(v-y)<50)){
   el.hidden=true;if(isGoal)goalOff=true;continue
  }
  occupied.push([x,y]);el.hidden=false
  el.style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px) translate(-50%,-100%)'
  el.classList.toggle('lit',isGoal)
  let label=d>5&&isGoal?Math.round(d)+' m':n.danceAt<=now&&n.danceEnd>now?'Dancing':PEOPLE[n.i][1]
  if(el.lastElementChild.textContent!==label)el.lastElementChild.textContent=label
 }
 const hint=$('#seek')
 hint.hidden=!goalOff||a<0
 if(goalOff&&a>=0){
  const b=pos(a),dx=b.x-p.x,dz=b.z-p.z
  const side=dx*Math.cos(yaw)-dz*Math.sin(yaw)>0
  const text=PEOPLE[a][0]+' · '+Math.round(distance(b))+' m'
  if(hint.textContent!==text)hint.innerHTML=ico('star')+text
  hint.classList.toggle('right',side)
 }
}
function hud(){
 const a=active(),dest=walkTo>=0?walkTo:a, inFlight=walkTo>=0
 const closest=STOPS.reduce((u,v)=>distance(u)<=distance(v)?u:v)
 const sea=SEASONS[Math.floor(years()*4)%4],y=year()
 const built=isles.where()
 const key=[built?.title,Math.hypot(p.x-7,p.z-10)<4,a,nearest,guideNext,inFlight,dest,y,sea,closest.id,distance(closest)>6,online,agents,data.round].join('.')
 if(key!==hudKey){
  hudKey=key
  $('#place').textContent=built?built.place:Math.hypot(p.x-7,p.z-10)<4?'Moon Raft':distance(closest)>6?'Jade Lake':closest.name
  $('#season').innerHTML='Year '+y+' <i></i> '+sea
  const humans=online-agents
  $('#other').textContent=humans>0?humans+(agents?' player':' fellow traveler')+(humans===1?'':'s'):''
  if(agents){
   const count=document.createElement('span')
   count.className='agentCount';count.textContent=agents+' agent'+(agents===1?'':'s')
   $('#other').append(count)
  }
  const title=['Meet Lian','Find the weaver','Help the scribe','Follow the stars','Share a cup of tea','Catch the wind','Light the lantern'][a]||'A wish takes flight'
  $('#goal').innerHTML='<small>'+(a<0?'Festival of years':'Seven keepers   '+data.progress+' / 7')+'</small><b>'+title+'</b>'
  const el=$('#interact')
  const txt=inFlight?'Land here':built?'Island story':nearest>=0&&!guideNext?'Talk to '+PEOPLE[nearest][0]:a<0?'Festival':'Fly to '+PEOPLE[a][0]
  el.innerHTML=(mobile?ico(nearest>=0&&!guideNext?'talk':'star'):'<kbd>E</kbd>')+'<span>'+txt+'</span>'
 }
 if(!hidden&&!mode)labels()
 if(now>toastUntil)$('#toast').classList.remove('up')
 if(task){
  if(target===3){
   let k=Math.floor((now-task.start)/.95)
   if(k!==task.last&&k<=3){
    task.last=k;let lit=task.items.indexOf(task.seq[k])
    panel.querySelectorAll('#puzzle button').forEach((el,i)=>el.classList.toggle('shine',i===lit))
    if(lit>=0)fx('chime')
   }
   if(task.lock&&now>=task.lock){task.lock=0;panel.querySelectorAll('#puzzle button').forEach(el=>el.classList.remove('shine'));feedback()}
  }
  if(target===4){task.needle=(Math.sin((now-task.start)*2.7)+1)/2;$('#dial i').style.left=task.needle*100+'%'}
 }
}
let lastTime=0
function tick(t,dt){
 const elapsed=lastTime&&!document.hidden?Math.min(.6,t-lastTime):0;lastTime=t
 now+=elapsed
 isles.tick(t)
 if(!mode&&!lake.watching()){
  const before=year()
  data.time+=elapsed
  if(before!==year()&&before%60===0){
   const milestone=CHAPTERS.find(c=>c[0]*60===before)
   notify(milestone?milestone[1]+' · New robe unlocked':'A lifetime turns. Your friendships remain.',4)
  }
  move(dt)
  if(showEnd&&now>showEnd){showEnd=0;ending()}
 }
 if(now>=saveAt){saveAt=now+4;save()}
 if(lastFestival&&now>festival)fx(dancing?'dance':'ambient')
 lastFestival=now<festival
 if(!lake.watching())updateCamera()
 lake.tick(t,dt)
 world.update({t,dt,camera,player:p,years:years(),hours:years()/60,completed:Array.from({length:data.progress},(_,i)=>i),active:active(),finishing:now<festival||lake.party()&&(lake.watching()||Math.hypot(p.x-7,p.z-10)<7),quality})
 people(t,dt);wave(now,npcs,source);hud()
}
return {tick,invite,lake:lake.data,party:lake.party,cast:lake.cast,watching:lake.watching,
  wedding(place,n){notify((n?n+' travelers celebrated together':'Two agents exchanged rings')+' · '+place,7)},
  online(n,agentCount=0){online=n;agents=agentCount},presence:()=>({x:p.x,y:p.y,z:p.z,yaw:root.rotation.y,action:currentAction,age:age(),colors:palette(),speed,dance:dancing})}
}
