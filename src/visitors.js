// One random, tab-local key. No chat, identity, device information or save data goes to the lake.
export function visit({game,scene,THREE,createPerson}){
  if(!game.presence||!globalThis.crypto?.getRandomValues)return ()=>{}
  const key=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
  let guests=new Map(),last='',busy=false,when=0,waiting=0,entered=false,epoch=0
  const address='/api/lake'
  const diamond=new THREE.OctahedronGeometry(.081),gold=new THREE.MeshBasicMaterial({color:0xffe6a8})
  const turquoise=new THREE.MeshBasicMaterial({color:0x50ffdf}),silver=new THREE.MeshBasicMaterial({color:0xd9e6ff,wireframe:true})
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
      if(pose.dance&&!guest.pose?.dance)game.invite?.(pose.x,pose.z)
      guest.pos.set(pose.x,pose.y,pose.z);guest.pose=pose
    }
    game.online?.(guests.size,arr.filter(p=>p.agent).length)
  }
  async function send(t){
    const p=game.presence()
    if(!p||busy)return
    const action=p.action||'idle'
    const token=epoch
    const data={key,x:p.x,y:p.y,z:p.z,yaw:p.yaw,action,age:p.age??0,colors:p.colors??null,speed:p.speed??0,dance:p.dance||false,enter:!entered}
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
    if(!busy&&(t>when || (!waiting&&me?.action==='dance'&&last!=='dance'&&t>when-(guests.size?0:2.9))))send(t)
    for(const g of guests.values()){
      const {actor,pose,pos,mark}=g, {root}=actor
      root.position.lerp(pos,1-Math.exp(-dt*5.2))
      root.rotation.y+=Math.atan2(Math.sin(pose.yaw-root.rotation.y),Math.cos(pose.yaw-root.rotation.y))*(1-Math.exp(-dt*7))
      root.visible=Math.hypot(me.x-root.position.x,me.z-root.position.z)>.48||Math.abs(me.y-root.position.y)>1.8
      mark.rotation.y=t*1.35;mark.position.y=2.26+.06*Math.sin(t*2)
      actor.update({...pose,colors:pose.colors||['#884253','#f6e5bb','#c79068'],t,dt})
    }
  }
}
