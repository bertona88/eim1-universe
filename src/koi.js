// Minnow. Local +Z points toward the nose. One folded paper mesh and a soft light.
export function createKoi({THREE:T,scene,quality=1}){
  const {sin,cos,PI,exp}=Math,tau=2*PI
  const root=new T.Group()
  root.name='Minnow'
  const pos=[],rgb=[],faces=[],wings=[],dyes=[[],[],[]],spine=[]
  const ink=0x291832,gold=0xffbd43,amber=0xe47724,rice=0xfff0bf,pearl=0xfffbdc
  const red=0xe43a21,scarlet=0xff5d2f,dark=0x96253a
  const lantern={jade:0x29dfb2,peach:0xff7956,gold:0xffbd3d,violet:0xb682ff}
  const paint=new T.Color()
  // Negative pigments mark the panels dyed by the last three completed lanterns.
  function v(x,y,z,c,k=1){
    const i=pos.length/3
    if(c<0){dyes[-1-c].push([i,k]);c=gold}
    paint.setHex(c).multiplyScalar(k)
    pos.push(x,y,z);rgb.push(paint.r,paint.g,paint.b)
    if(z<0)spine.push(i)
    return i
  }
  function quad(a,b,c,d){faces.push(a,b,d,b,c,d)}
  function bead(x,y,z,w,h,d,c,n=8){
    let last
    for(let j=0;j<=4;j++){
      const a=PI*(j/4-.5), ring=[]
      for(let i=0;i<n;i++){
        const b=tau*i/n
        ring.push(v(x+w*cos(a)*sin(b),y+h*sin(a),z+d*cos(a)*cos(b),c,.86+.14*sin(a)))
      }
      if(last)for(let i=0;i<n;i++){
        const k=(i+1)%n
        quad(last[i],last[k],ring[k],ring[i])
      }
      last=ring
    }
  }

  // Lantern hoops. Each panel has its own edge so folds catch alternating light.
  const hoops=[
    [.55,.008,.008,-.022],[.51,.112,.10,-.01],[.40,.201,.182,.016],
    [.24,.247,.231,.021],[.205,.25,.235,.02],[.065,.255,.24,.017],
    [-.09,.233,.22,.012],[-.215,.191,.184,.01],[-.34,.138,.139,.005],
    [-.455,.072,.089,0],[-.49,.066,.079,0],[-.507,.008,.008,0]
  ]
  const sections=12
  for(let i=0;i<sections;i++){
    const panel=Math.min(i,sections-1-i)
    const colors=[rice,pearl,panel<2?red:rice,gold,
      panel===2||panel===3?pearl:scarlet,panel<3?red:rice,
      panel===2||panel===3?scarlet:rice,panel<2?rice:panel<4?red:rice,scarlet,gold,dark]
    function point(j,l,c,s){
      const [z,w,h,y]=hoops[j],a=tau*l/sections
      return v(w*sin(a),y+h*cos(a),z,c,s)
    }
    for(let j=0;j<colors.length;j++){
      const c=colors[j],shade=(1-.053*panel)*(panel%2 ? .91 : 1)
      quad(point(j,i,c,shade),point(j,i+1,c,shade),point(j+1,i+1,c,shade*.95),point(j+1,i,c,shade*.95))
    }
  }
  // Two little folded lips over the opening at the nose.
  bead(0,-.038,.546,.052,.026,.014,scarlet,8)
  bead(0,-.036,.553,.036,.014,.01,dark,8)
  for(const s of [-1,1]){
    // Gilt eye rim, lacquer eye, catchlight, cheek and a tapered silk barbel.
    const n=quality?10:6
    bead(s*.196,.05,.391,.053,.077,.068,gold,n)
    bead(s*.208,.05,.398,.052,.064,.061,ink,n)
    bead(s*.244,.079,.423,.015,.019,.016,pearl,6)
    bead(s*.198,-.029,.392,.019,.023,.034,scarlet,6)
    const whisker=[[.058,-.043,.535],[.113,-.085,.56],[.19,-.104,.51],[.227,-.086,.468]]
    let last
    for(let i=0;i<whisker.length;i++){
      const [x,y,z]=whisker[i],a=v(s*x,y,z,gold),b=v(s*x,y-.018+i*.005,z,amber)
      if(last)quad(last[0],last[1],b,a)
      last=[a,b]
    }
    // Pectoral fins hinge at the shoulder. Alternate creases and a gold edge.
    const shoulder=v(s*.217,-.024,.154,rice)
    let inner,outer
    for(const [x,y,z,k] of [[.28,-.04,.135,1],[.451,-.028,.105,.76],[.54,-.061,-.024,1],
                            [.493,-.043,-.114,.69],[.45,-.08,-.216,1],[.31,-.069,-.186,.8],[.208,-.055,-.032,1]]){
      const p=v(s*(.217+.85*(x-.217)),y,.154+.85*(z-.154),-1,k),q=v(s*x,y,z,gold,k)
      wings.push(p,q)
      if(inner!==undefined){faces.push(shoulder,inner,p);quad(inner,outer,q,p)}
      inner=p;outer=q
    }
    // Two separate lobes of the forked tail.
    const base=v(0,0,-.418,amber)
    let prev
    for(const [x,y,z,c,k] of [[0,.05,-.46,red,1],[.02,.16,-.58,scarlet,1],
        [-.015,.264,-.736,-2,.82],[.04,.31,-.982,gold,1],[-.007,.143,-.852,-2,1],
        [.018,.091,-.83,-3,.82],[0,0,-.679,scarlet,1]]){
      const p=v(x,s*y,z,c,k)
      if(prev!==undefined)faces.push(base,prev,p)
      prev=p
    }
  }
  const top=v(0,.229,.034,red)
  let previous
  for(const [z,y,c] of [[.116,.245,red],[-.043,.369,gold],[-.112,.31,-3],[-.24,.3,scarlet],[-.29,.132,red]]){
    const p=v(0,y,z,c)
    if(previous!==undefined)faces.push(top,previous,p)
    previous=p
  }

  const geo=new T.BufferGeometry()
  const position=new T.Float32BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage)
  const color=new T.Float32BufferAttribute(rgb,3)
  geo.setAttribute('position',position);geo.setAttribute('color',color);geo.setIndex(faces)
  geo.boundingSphere=new T.Sphere(new T.Vector3(),1.32)
  const paper=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,transparent:true,alphaTest:.02})
  paper.forceSinglePass=true
  const fish=new T.Mesh(geo,paper)
  root.add(fish)

  // A tiny radial falloff, generated once. No external texture or scene lights.
  const size=32,pixels=new Uint8Array(size*size*4).fill(255)
  for(let i=0;i<size*size;i++){
    const x=(i%size+.5)*2/size-1,y=(Math.floor(i/size)+.5)*2/size-1
    pixels[i*4+3]=Math.round(255*Math.max(0,1-x*x-y*y)**3)
  }
  const glowMap=new T.DataTexture(pixels,size,size)
  glowMap.magFilter=glowMap.minFilter=T.LinearFilter;glowMap.needsUpdate=true
  const glow=new T.Sprite(new T.SpriteMaterial({map:glowMap,color:0xffad43,blending:T.AdditiveBlending,depthWrite:false}))
  glow.scale.setScalar(1.48);glow.renderOrder=4
  root.add(glow)
  scene.add(root)
  let intensity=.22
  // Fade if a spectator flies through Minnow or the camera backs into the orbit.
  const eye=new T.Vector3()
  function proximity(camera){
    const distance=eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(root.position)
    return T.MathUtils.smoothstep(distance,1.05,2.7)
  }
  fish.onBeforeRender=(_r,_s,camera)=>{paper.opacity=proximity(camera)}
  glow.onBeforeRender=(_r,_s,camera)=>{glow.material.opacity=intensity*proximity(camera)}

  // Integrate the tangents of a traveling wave along the spine so the tail
  // keeps its length even at the widest part of a stroke.
  const hinged=new Uint8Array(pos.length/3)
  for(const i of wings)hinged[i]=1
  const bones=16,xx=new Float32Array(bones+1),zz=new Float32Array(bones+1)
  function swim(phase,energy){
    for(let i=1;i<=bones;i++){
      const u=(i-.5)/bones,bend=(.74+.28*energy)*u*sin(phase-4.1*u)
      xx[i]=xx[i-1]+sin(bend)/bones
      zz[i]=zz[i-1]-cos(bend)/bones
    }
    const flap=sin(phase*.5)*(.24+.23*energy),co=cos(flap),si=sin(flap)
    for(const i of wings){
      const radius=Math.abs(pos[i*3])-.217
      position.setXY(i,Math.sign(pos[i*3])*(.217+radius*co),pos[i*3+1]+radius*si)
    }
    for(const i of spine){
      const j=i*3,u=-pos[j+2]*bones,a=Math.floor(u),k=u-a
      const x=hinged[i] ? position.getX(i) : pos[j]
      position.setX(i,x+xx[a]*(1-k)+xx[a+1]*k)
      position.setZ(i,zz[a]*(1-k)+zz[a+1]*k)
    }
    position.needsUpdate=true
  }
  const colors=[0xff7954,0xffcb54,0xff6742]
  let lastLake,lastNow,lastLearned,lastAge,latest,growth=0,target=0,energy=0,phase=0,angle=PI+.74,leap=0
  function learn(lake){
    const m=lake.minnow
    const age=Math.max(0,Number(m?.age)||0)
    const learned=Math.max(0,Number(m?.learned)||0)
    target=1-exp(-.12*age-.074*learned)
    // Only completed pairs can leave a color, even when an old lantern gets
    // answered after a newer one. Keep the public snapshot untouched.
    const lit=(lake.lanterns||[]).filter(l=>l.lit!=null&&l.answer!=null).sort((a,b)=>b.lit-a.lit)
    const newest=lit[0]?.lit||0
    if(latest!==undefined&&newest>latest)leap=1
    latest=Math.max(latest||0,newest)
    for(let k=0;k<3;k++){
      paint.setHex(lantern[lit[k]?.hue]??colors[k])
      for(const [i,w] of dyes[k])color.setXYZ(i,paint.r*w,paint.g*w,paint.b*w)
    }
    color.needsUpdate=true
  }
  function update({t=0,dt=.016,lake,active=false}={}){
    if(lake&&(lake!==lastLake||lastNow!==lake.now||lastLearned!==lake.minnow?.learned||lastAge!==lake.minnow?.age)){
      learn(lake);lastLake=lake;lastNow=lake.now;lastLearned=lake.minnow?.learned;lastAge=lake.minnow?.age
    }
    const step=Math.min(.1,Math.max(0,dt))
    growth+=(target-growth)*(1-exp(-step*1.6))
    const festival=lake?.festivalUntil>lake?.now
    energy+=((festival ? 1 : active ? .37 : .08)-energy)*(1-exp(-step*2.1))
    leap=Math.max(0,leap-step/2.5)
    const jump=sin(PI*leap)**2,beat=energy+.46*jump
    const speed=.32+.044*sin(t*.79)+.048*growth+.107*beat
    phase+=step*(5.2+1.5*growth+2.35*beat+.55*cos(t*1.64))
    angle+=step*speed
    // Elliptical swing passes inside the west gatepost and outside the east one.
    const r=3.18-.48*cos(2*(angle-4.1)),dr=.96*sin(2*(angle-4.1))
    const x=cos(angle),z=sin(angle),rise=2*angle+.35
    // Duck under the northern lanterns, spring high over open water on the south.
    const lift=.48+.375*(z+1)**2
    const y=1.04+.16*growth+.22*sin(rise)+.072*sin(t*2)+jump*lift
    const dy=.44*speed*cos(rise)+.144*cos(t*2)-lift*PI/2.5*sin(tau*leap)+.75*(z+1)*x*speed*jump
    root.position.set(7+r*x,y,10+r*z)
    root.rotation.set(-.7*Math.atan2(dy,r*speed),Math.atan2(dr*x-r*z,dr*z+r*x)+.06*sin(phase),.12+.1*sin(phase*.5),'YXZ')
    root.scale.setScalar(.71+.31*growth)
    intensity=.19+.09*growth+.08*beat+.036*sin(phase)
    swim(phase,beat)
  }
  learn({})
  latest=undefined
  update({t:0,dt:0})
  update.update=update
  return update
}
