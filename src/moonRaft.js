// The floor is fixed at walking height. Only paper, light and flame move.
export function createRaft({THREE:T,scene,quality=1}){
  const root=new T.Group()
  root.name='Moon Raft'
  root.position.set(7,0,10)
  scene.add(root)
  const {sin,cos,sqrt,PI}=Math,tau=2*PI,R=3.9
  const dark=0x51262b,red=0xb43b29,edge=0xd96036,brass=0xe59a50,gold=0xffdb82
  const jade=0x307173,tile=0x18434c,ink=0x18373e,ivory=0xffedb5
  const ring=(r,a,y)=>[sin(a)*r,y,cos(a)*r]
  const add=([x,y,z],dx,dy,dz)=>[x+dx,y+dy,z+dz]
  const pos=[],paint=[]
  function vertex(p,c,k){
    pos.push(...p)
    paint.push((c>>16)/255,(c>>8&255)/255,(c&255)/255,k)
  }
  function tri(a,b,c,col,k=0){vertex(a,col,k);vertex(b,col,k);vertex(c,col,k)}
  function face(a,b,c,d,col,k=0){tri(a,b,c,col,k);tri(a,c,d,col,k)}
  function geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('pigment',new T.Float32BufferAttribute(paint,4))
    pos.length=paint.length=0
    return g
  }
  function band(x,z,y,r,Y,w,col,n=10,k=0){
    for(let i=0;i<n;++i){
      const a=i*tau/n,b=(i+1)*tau/n
      const p=(u,h,l)=>[x+l*sin(u),h,z+l*cos(u)]
      face(p(a,y,r),p(b,y,r),p(b,Y,w),p(a,Y,w),col,k)
    }
  }
  function rod(a,b,width,col,k=0,n=5){
    const u=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).normalize()
    const v=new T.Vector3().crossVectors(u,Math.abs(u.y)>.96?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize()
    const w=new T.Vector3().crossVectors(u,v)
    const p=(a,t)=>add(a,...v.clone().multiplyScalar(width*cos(t)).addScaledVector(w,width*sin(t)).toArray())
    for(let i=0;i<n;i++){
      const l=i*tau/n,r=(i+1)*tau/n
      face(p(a,l),p(a,r),p(b,r),p(b,l),col,k)
    }
  }
  // Kind 1 is wood, 2 brass, 3 luminous inlay and 4 dyed paper.
  const sides=quality?80:56
  const rim=(y,r,w,c,k=2)=>band(0,0,y,r,y,w,c,sides,k)
  band(0,0,-.43,3.8,-.012,R,dark,sides)
  band(0,0,-.12,R,-.062,R+.01,brass,sides,2)
  band(0,0,-.013,R,-.013,0,dark,sides)
  for(let i=0;i<28;++i){
    const a=R*(i/14-1)+.004,b=R*((i+1)/14-1)-.004
    const l=sqrt(R*R-a*a),r=sqrt(R*R-b*b)
    face([-l,0,a],[l,0,a],[r,0,b],[-r,0,b],[0xbd7549,0xc58254,0xbd794c,0xc27e4f,0xb97145][i%5],1)
  }
  rim(.003,3.53,R,ink,0);rim(.005,3.83,R,brass);rim(.005,3.54,3.57,gold)
  rim(.005,2.77,2.81,brass);rim(.006,2.72,2.74,gold)
  for(let i=0;i<48;i++){
    const a=tau*i/48
    face(ring(3.57,a,.007),ring(3.7,a+.053,.007),ring(3.82,a,.007),ring(3.7,a-.053,.007),i%4?jade:gold,i%4?0:3)
    if(i%4===0)face(ring(2.94,a,.006),ring(3.28,a+.049,.006),ring(3.53,a,.006),ring(3.28,a-.049,.006),dark)
  }
  // A pair of chased crescents nested in a lotus. No furniture inside the dance ring.
  rim(.005,.001,1.175,ink,0);rim(.008,1.12,1.175,gold)
  for(let i=0;i<16;i++){
    const a=tau*i/16,tip=i%2?1.64:1.98
    for(const sign of [-1,1]){
      const p=ring(1.17,a,.01),q=ring(1.36,a+.164*sign,.01),r=ring(tip,a,.01)
      tri(p,q,r,sign>0?dark:0x89382d)
      tri(ring(1.18,a,.013),ring(1.38,a+.113*sign,.013),ring(tip-.09,a,.013),sign>0?brass:gold,2)
    }
  }
  for(const sign of [-1,1]){
    const moon=(a,r)=>[sign*(.39+r*sin(a)),.015,r*cos(a)]
    for(let j=0;j<20;j++){
      const a=j*PI/20,b=(j+1)*PI/20
      face(moon(a,.63),moon(b,.63),moon(b,.63-.32*sin(b)),moon(a,.63-.32*sin(a)),gold,3)
    }
  }
  rim(.017,.001,.12,ivory,3)
  // Rotate the lintel slightly so the east foot clears the existing bridge rail.
  const arch=(x,y,d=0)=>[x-.29*d,y,-2.36+.29*x+d]
  const hooks=[]
  for(const sign of [-1,1]){
    const x=sign*2.08,[u,,v]=arch(x,0)
    band(u,v,0,.255,.19,.218,tile)
    band(u,v,.19,.22,.28,.143,brass,10,2)
    band(u,v,.28,.14,3.47,.105,red,12)
    for(const h of [.31,.42,2.7,2.77,3.13,3.36])band(u,v,h,.155,h+.047,.155,gold,10,2)
    for(const d of [-.11,.11]){
      rod(arch(x,2.69,d),arch(x-sign*.62,3.31,d),.09,dark,0,4)
      rod(arch(x,2.76,d),arch(x+sign*.57,3.34,d),.078,edge,0,4)
    }
    for(const offset of [-.62,.58]){
      const at=x+sign*offset,y=offset<0?2.63:2.96
      rod(arch(at,3.42),arch(at,y+.2),.014,brass,2)
      hooks.push({p:arch(at,y),size:offset<0?.29:.21,hue:offset<0?0xff5426:0xffae38})
    }
  }
  for(const [h,r,c] of [[3.17,.094,dark],[3.32,.128,red],[3.43,.043,gold]]){
    rod(arch(-2.77,h),arch(2.77,h),r,c,c===gold?2:0,8)
  }
  // Curled double eaves, overlapping jade tiles, gilt ridge and suspended moon seal.
  const roof=(x,d,h=0)=>arch(x,3.56+.52*(x/3.08)**6+.29*(1-Math.abs(d)/.55)**2+h,d)
  const courses=quality?40:28
  for(let i=0;i<courses;i++){
    const x=-3.08+6.16*i/courses,y=-3.08+6.16*(i+1)/courses
    for(const sign of [-1,1]){
      for(let j=0;j<3;j++){
        const d=sign*.55*j/3,e=sign*.55*(j+1)/3
        face(roof(x,d),roof(y,d),roof(y,e),roof(x,e),i%2?tile:jade)
        face(roof(x,d,-.076),roof(y,d,-.076),roof(y,e,-.076),roof(x,e,-.076),dark)
      }
      const g=sign*.55
      face(roof(x,g),roof(y,g),roof(y,g,-.115),roof(x,g,-.115),red)
      face(roof(x,g,.022),roof(y,g,.022),roof(y,g,-.02),roof(x,g,-.02),gold,2)
      if(i%2===0)rod(roof(x,g),roof(x,0),.026,tile,0,4)
    }
    rod(roof(x,0,.03),roof(y,0,.03),.058,brass,2,5)
  }
  for(const sign of [-1,1]){
    const x=sign*3.08
    rod(roof(x,0),roof(x,0,.31),.057,brass,2)
    const [u,h,v]=roof(x,0,.31)
    band(u,v,h-.12,.015,h,.104,gold,8,2)
    band(u,v,h,.104,h+.17,.002,gold,8,3)
  }
  const seal=(a,r,d)=>arch(r*sin(a),3.055+r*cos(a),d)
  for(let i=0;i<32;i++){
    const a=tau*i/32,b=tau*(i+1)/32
    for(const d of [-.27,.27]){
      tri(arch(0,3.055,d),seal(a,.38,d),seal(b,.38,d),ink)
      face(seal(a,.33,d*1.04),seal(b,.33,d*1.04),seal(b,.39,d*1.04),seal(a,.39,d*1.04),gold,2)
      const curve=(t,r)=>arch(.095-r*sin(t*.5),3.055+.247*cos(t*.5),d*1.07)
      face(curve(a,.33),curve(b,.33),curve(b,.145),curve(a,.145),ivory,3)
    }
  }
  // Low perimeter beacons keep the raft legible even before the first visitor.
  for(const a of [-2.23,-1.67,-1.07,-.52,1.21,1.64]){
    const [x,,z]=ring(3.72,a,0)
    band(x,z,.005,.16,.13,.134,dark)
    band(x,z,.13,.17,.155,.17,gold,8,2)
    hooks.push({p:[x,.315,z],size:.172,hue:0xff9d36})
  }
  // Borrow the scene clock's dusk and player uniforms if the world is already mounted.
  const world=scene.children.find(o=>o.material?.uniforms?.traveler&&o.material.uniforms.dusk)?.material.uniforms
  const uniforms={
    dusk:world?.dusk||{value:0},traveler:world?.traveler||{value:new T.Vector3(7,0,10)},
    party:{value:0},time:{value:0}
  }
  const material=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,
    vertexShader:`
      attribute vec4 pigment;
      varying vec4 paint;
      varying vec3 worldPos;
      varying float localY;
      void main(){
        vec4 p=vec4(position,1.);
        paint=pigment;
        localY=position.y;
        #ifdef USE_INSTANCING
          p=instanceMatrix*p;
          if(paint.a>3.5)paint.rgb*=instanceColor;
        #endif
        worldPos=(modelMatrix*p).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(worldPos,1.);
      }`,
    fragmentShader:`
      varying vec4 paint;
      varying vec3 worldPos;
      varying float localY;
      uniform float dusk,party,time;
      uniform vec3 traveler;
      void main(){
        vec3 ray=worldPos-cameraPosition;
        float d=length(ray);
        if(worldPos.y>.16&&d<9.){
          vec3 toPlayer=traveler+vec3(0.,1.,0.)-cameraPosition;
          float f=dot(ray,toPlayer)/max(.001,dot(toPlayer,toPlayer));
          float vis=smoothstep(.58,1.8,d);
          if(f<.95)vis*=smoothstep(.6,1.32,length(ray-toPlayer*f));
          if(vis<fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))discard;
        }
        vec3 n=normalize(cross(dFdx(worldPos),dFdy(worldPos)));
        vec3 viewDir=normalize(-ray);
        float diffuse=max(0.,dot(n,normalize(vec3(-.72,.92,.35))));
        vec3 c=paint.rgb;
        float k=paint.a;
        float pulse=.5+.5*sin(time*2.35+worldPos.x*.93);
        if(k>3.5){
          float core=pow(max(0.,dot(n,viewDir)),2.)*(1.-smoothstep(.0,.9,abs(localY)));
          c*=.93+.055*cos(localY*44.)+.075*pulse;
          c+=vec3(.39,.31,.17)*core*(1.+party*.42);
        }else if(k>2.5){
          c*=.93+.13*pulse*party;
        }else{
          if(k>.5&&k<1.5){
            float grain=worldPos.z*115.+sin(worldPos.x*1.9+worldPos.z*3.)*.92;
            c*=.97+.026*sin(grain)+.017*sin(2.7*grain);
          }
          c*=.75+.095*n.y+.24*diffuse;
          c*=mix(vec3(1.03,1.,.974),vec3(.54,.56,.77),dusk);
          if(k>1.5)c+=vec3(.2,.14,.08)*(party*pulse+pow(1.-abs(dot(n,viewDir)),2.));
          if(worldPos.y<.03){
            float r=length(worldPos.xz-vec2(7.,10.));
            c+=vec3(.17,.09,.024)*exp(-9.*abs(r-3.57))*(.4+party*pulse);
          }
        }
        gl_FragColor=vec4(mix(c,mix(vec3(1.,.84,.68),vec3(.39,.385,.555),dusk),1.-exp(-.00031*d*d)),1.);
      }`
  })
  const deck=new T.Mesh(geometry(),material)
  deck.name='Crescent inlay and jade arch'
  root.add(deck)

  // Reuse a single pleated silk lantern, rim, binding wires and tassel for every light.
  const ribs=quality?12:8
  const profile=[[-.94,.52],[-.65,.83],[-.22,1],[.22,1],[.65,.83],[.94,.52]]
  for(let i=1;i<profile.length;i++){
    const [y,r]=profile[i-1],[Y,w]=profile[i]
    band(0,0,y,r,Y,w,0xffffff,ribs,4)
    for(let j=0;j<ribs;j++){
      const a=tau*j/ribs
      face(ring(r+.008,a,y),ring(w+.008,a,Y),ring(w+.008,a+.028,Y),ring(r+.008,a+.028,y),brass,2)
    }
  }
  for(const sign of [-1,1]){
    band(0,0,.91*sign,.56,1.07*sign,.52,dark,ribs)
    band(0,0,.9*sign,.58,.96*sign,.58,gold,ribs,3)
    band(0,0,1.07*sign,.52,1.07*sign,0,brass,ribs,2)
  }
  band(0,0,-1.05,.05,-1.35,.105,gold,6,3)
  band(0,0,-1.35,.11,-1.86,.047,red,6)
  const capacity=quality?20:12,total=capacity+hooks.length
  const lamps=new T.InstancedMesh(geometry(),material,total)
  lamps.name='Paper lanterns'
  lamps.frustumCulled=false
  lamps.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const dummy=new T.Object3D(),color=new T.Color()
  function place(i,x,y,z,size,hue,phase){
    dummy.position.set(x,y,z);dummy.scale.setScalar(size)
    dummy.rotation.set(0,phase*.36,.084*sin(phase))
    dummy.updateMatrix()
    lamps.setMatrixAt(i,dummy.matrix)
    color.setRGB((hue>>16)/255,(hue>>8&255)/255,(hue&255)/255)
    lamps.setColorAt(i,color)
  }
  hooks.forEach(({p,size,hue},i)=>place(i,...p,size,hue,0))
  lamps.instanceColor.setUsage(T.DynamicDrawUsage)
  lamps.count=hooks.length
  root.add(lamps)
  const halo=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
    vertexShader:`
      varying vec2 uv0;
      varying vec3 tint;
      uniform float party,dusk;
      void main(){
        uv0=uv*2.-1.;
        vec4 p=modelViewMatrix*instanceMatrix[3];
        float radius=length(instanceMatrix[0].xyz);
        p.xy+=position.xy*radius*6.8;
        tint=instanceColor*(.29+.28*dusk+.2*party)*smoothstep(1.1,3.,-p.z);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 uv0;
      varying vec3 tint;
      void main(){
        float q=dot(uv0,uv0);
        gl_FragColor=vec4(tint,exp(-4.8*q)*(1.-smoothstep(.6,1.,q)));
      }`
  }),total)
  halo.name='Lantern bloom'
  halo.instanceMatrix=lamps.instanceMatrix
  halo.instanceColor=lamps.instanceColor
  halo.frustumCulled=false
  halo.count=hooks.length
  root.add(halo)
  const hues={jade:0x29dfb2,peach:0xff7956,gold:0xffbd3d,violet:0xb682ff}
  // Keep the low lanterns in open water between the three bordering bridges.
  const east=quality?4:2
  const angles=Array.from({length:capacity},(_,j)=>j<east
    ?1.21+.45*j/(east-1)
    :3.64+2.46*(j-east)/(capacity-east-1))
  let records=[],lastLake=null,lastNow,referenceTime=0
  const slots=new Map(),empty=[]
  function update({t=0,dt=.016,lake=null,active=false}={}){
    uniforms.time.value=t
    uniforms.party.value+=((active?1:0)-uniforms.party.value)*(1-Math.exp(-dt*2.8))
    // Preserve each lantern's berth when a new one arrives at the head of the feed.
    const all=lake?.lanterns||empty
    if(lake!==lastLake||lastNow!==lake?.now||records.length!==Math.min(all.length,capacity)||all[0]!==records[0]){
      if(lastNow!==lake?.now){lastNow=lake?.now;referenceTime=t}
      lastLake=lake
      records=all.slice(0,capacity)
      const seen=new Set(records.map(l=>l.id))
      for(const id of slots.keys())if(!seen.has(id))slots.delete(id)
      const occupied=new Set(slots.values())
      for(const l of records)if(!slots.has(l.id)){
        let slot=parseInt(l.id.slice(-5),16)%capacity
        while(occupied.has(slot))slot=(slot+1)%capacity
        slots.set(l.id,slot);occupied.add(slot)
      }
    }
    const now=(lastNow??0)+(t-referenceTime)*1000
    let i=hooks.length
    for(const l of records){
      const j=slots.get(l.id),a=angles[j]
      const phase=t*1.22+j*2.17
      const age=l.lit==null?0:Math.max(0,(now-l.lit)*.001)
      const u=Math.min(1,age/7),rise=u*u*(3-2*u)
      const r=4.22+.042*cos(phase)+rise*(.42+.2*sin(phase*.53))
      const y=.32+.044*sin(phase)+rise*(2.5+(j%5)*.84+.27*sin(phase*.62))
      const drift=a+rise*.065*sin(phase*.49)
      place(i++,r*sin(drift),y,r*cos(drift),.195+.052*rise,hues[l.hue]??hues.gold,phase)
    }
    lamps.count=halo.count=i
    lamps.instanceMatrix.needsUpdate=true
    lamps.instanceColor.needsUpdate=true
  }
  update.update=update
  return update
}
