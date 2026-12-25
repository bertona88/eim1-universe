// One random, tab-local key. No chat, identity, device information or save data goes to the lake.
export function visit({game,scene,camera,THREE,createPerson}){
  if(!game.presence||!globalThis.crypto?.getRandomValues)return ()=>{}
  const key=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
  let guests=new Map(),last='',busy=false,when=0,waiting=0,entered=false,epoch=0
  const address='/api/lake'
  const diamond=new THREE.OctahedronGeometry(.081),gold=new THREE.MeshBasicMaterial({color:0xffe6a8})
  const turquoise=new THREE.MeshBasicMaterial({color:0x50ffdf}),silver=new THREE.MeshBasicMaterial({color:0xd9e6ff,wireframe:true})
  // The Two Moons badge stays above the agent while the hand wears a gold band.
  const orbit=new THREE.TorusGeometry(.1,.017,8,28)
  const amber=new THREE.MeshBasicMaterial({color:0xffc448})
  const ivory=new THREE.MeshBasicMaterial({color:0xffffde})
  const rose=new THREE.MeshBasicMaterial({color:0xff8c84})
  const petal=new THREE.OctahedronGeometry(.043)
  const badge=new THREE.Group(),shower=new THREE.Group()
  for(const side of [-1,1]){
    const moon=new THREE.Mesh(orbit,side<0?amber:ivory)
    moon.position.x=side*.067
    moon.rotation.y=side*.29
    badge.add(moon)
  }
  for(let i=0;i<18;i++){
    const leaf=new THREE.Mesh(petal,[rose,ivory,amber][i%3])
    leaf.scale.set(.69,1.42,.25)
    shower.add(leaf)
  }
  let lastCeremony=0
  function celebrate(g,t){
    const {actor,pose,mark}=g
    if(!g.rings && pose.married){
      g.rings=badge.clone()
      actor.root.add(g.rings)
    }
    if(g.rings){
      g.rings.visible=!!pose.married
      g.rings.position.y=mark.position.y
      g.rings.quaternion.copy(actor.root.quaternion).invert().multiply(camera.quaternion)
    }
    mark.scale.setScalar(pose.married?.72:1)
    mark.scale.y*=1.5
    if(pose.married)mark.position.y+=.135
    if(!g.petals && pose.ceremony){
      g.petals=shower.clone()
      actor.root.add(g.petals)
    }
    if(!g.petals)return
    g.petals.visible=!!pose.ceremony
    if(!pose.ceremony)return
    g.petals.children.forEach((leaf,i)=>{
      const u=(t*.29+i/18)%1,a=i*2.4+t*.63
      const r=.55+.65*u+.15*Math.sin(7*u+i)
      leaf.position.set(r*Math.cos(a),3.05*(1-u),r*Math.sin(a))
      leaf.rotation.set(a*2,i+t*2,t+i)
      leaf.scale.y=1.42*Math.sin(Math.PI*u)
    })
  }
  let echo=null
  function stopEcho(){
    if(!echo)return
    echo.actor.dispose()
    echo=null
  }
  // An echo is a deliberate local replay. It never joins the roster or sends a pose.
  window.addEventListener('river-echo',event=>{
    stopEcho()
    const me=game.presence(),gift=event.detail
    if(!me||!gift?.dance||!Array.isArray(gift.colors))return
    const actor=createPerson(-1),mark=new THREE.Mesh(diamond,silver)
    mark.position.y=2.24;mark.scale.set(1.75,2.25,1.75)
    actor.root.add(mark)
    const x=me.x+Math.cos(me.yaw)*1.32,z=me.z-Math.sin(me.yaw)*1.32
    actor.root.position.set(x,me.y,z)
    actor.root.rotation.y=me.yaw-.38
    scene.add(actor.root)
    echo={actor,mark,colors:gift.colors,elapsed:0}
  })
  function refresh(arr){
    const ids=new Set(arr.map(p=>p.id))
    for(const [id,g] of guests)if(!ids.has(id)){g.actor.dispose();guests.delete(id)}
    for(const pose of arr){
      let guest=guests.get(pose.id)
      if(!guest){
        const actor=createPerson(-1), mark=new THREE.Mesh(diamond,pose.agent?turquoise:gold)
        mark.position.y=2.24;mark.scale.y=1.5;actor.root.add(mark)
        scene.add(actor.root);actor.root.position.set(pose.x,pose.y,pose.z)
        guest={actor,mark,pos:new THREE.Vector3()}
        guests.set(pose.id,guest)
      }
      if(pose.ceremony && pose.ceremony>lastCeremony){
        lastCeremony=pose.ceremony
        game.wedding?.(pose.venue,pose.circle)
      }
      if(pose.dance&&!guest.pose?.dance)game.invite?.(pose.x,pose.z)
      guest.pos.set(pose.x,pose.y,pose.z);guest.pose=pose
    }
    game.cast(arr.filter(p=>p.agent))
    game.online?.(guests.size,arr.filter(p=>p.agent).length)
  }
  async function send(t){
    const p=game.presence()
    if(!p||busy)return
    const action=p.action||'idle'
    const token=epoch
    const data={key,watch:game.watching(),x:p.x,y:p.y,z:p.z,yaw:p.yaw,action,age:p.age??0,colors:p.colors??null,speed:p.speed??0,dance:p.dance||false,enter:!entered}
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6000)
    busy=true;last=action
    try {
      const r=await fetch(address,{method:'POST',headers:{'content-type':'application/json'},cache:'no-store',body:JSON.stringify(data),signal:controller.signal})
      if(!r.ok)throw Error()
      const a=await r.json()
      if(token!==epoch||document.hidden)return
      entered=true;waiting=0;refresh(a)
    }catch{
      waiting=Math.min(32,waiting?waiting*2:4)
      if(waiting>=8)refresh([])
    }finally{
      clearTimeout(timer);busy=false;when=token===epoch?t+(waiting||(guests.size?.57:3.5)):0
    }
  }
  window.addEventListener('lake-view',()=>{epoch++;when=0})
  function leave(){
    epoch++;when=0;refresh([]);stopEcho()
    if((entered||busy)&&navigator.sendBeacon)navigator.sendBeacon(address,new Blob([JSON.stringify({key,exit:true})],{type:'application/json'}))
    entered=false
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)leave();else when=0})
  window.addEventListener('pagehide',leave)
  return function update(t,dt){
    if(document.hidden)return
    const me=game.presence()
    if(echo){
      echo.elapsed+=dt
      echo.mark.rotation.y=t*1.35
      echo.actor.update({action:'dance',colors:echo.colors,age:me.age,t,dt})
      if(!me.dance||echo.elapsed>16)stopEcho()
    }
    // Network cadence follows real seconds even on slow renderers.
    const clock=performance.now()/1000
    if(!busy&&(clock>when || (!waiting&&me?.action==='dance'&&last!=='dance'&&clock>when-(guests.size?0:2.9))))send(clock)
    for(const g of guests.values()){
      const {actor,pose,pos,mark}=g, {root}=actor
      root.position.lerp(pos,1-Math.exp(-dt*5.2))
      root.rotation.y+=Math.atan2(Math.sin(pose.yaw-root.rotation.y),Math.cos(pose.yaw-root.rotation.y))*(1-Math.exp(-dt*7))
      root.visible=game.watching()||Math.hypot(me.x-root.position.x,me.z-root.position.z)>.48||Math.abs(me.y-root.position.y)>1.8
      mark.rotation.y=t*1.35;mark.position.y=2.26+.06*Math.sin(t*2)
      if(pose.agent)celebrate(g,t)
      actor.update({...pose,colors:pose.colors||['#884253','#f6e5bb','#c79068'],t,dt})
    }
  }
}
