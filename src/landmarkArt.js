// One double-sided draw per island, including the lights. Each piece has a
// local origin on the deck. Turn zero faces +Z, then each turn adds 45°.
const colors={
  jade:   [0x14464a,0x218b7b,0x80e5bf],
  peach:  [0x792937,0xe05744,0xffb29c],
  gold:   [0x874125,0xe69d33,0xffe491],
  violet: [0x472e5b,0x925aa9,0xdeb1fa]
}
const ink=0x143c42,cedar=0x612f28,coral=0xbd442f,bronze=0xdb8843,gold=0xffce73,ivory=0xffedb5
const {PI,sin,cos}=Math,tau=PI*2
const polar=(r,a,y)=>[sin(a)*r,y,cos(a)*r]

export function landmarkArt(T, design){
  const root=new T.Group()
  root.name='Lantern island'
  const positions=[],pigments=[]
  const palette=h=>colors[h]||colors[design.hue]||colors.jade
  let [shade,dye,light]=palette(design.hue)
  let ox=0,oy=0,oz=0,s=1,sn=0,cs=1
  function vertex([x,y,z],color,kind){
    positions.push(ox+s*(x*cs+z*sn),oy+s*y,oz+s*(z*cs-x*sn))
    pigments.push((color>>16)/255,(color>>8&255)/255,(color&255)/255,kind)
  }
  function tri(a,b,c,col,k=0){vertex(a,col,k);vertex(b,col,k);vertex(c,col,k)}
  function face(a,b,c,d,col,k=0){tri(a,b,c,col,k);tri(a,c,d,col,k)}

  // A revolved profile, with the finish of each span on its ending ring.
  function lathe(x,z,n,profile){
    let [h,r]=profile[0]
    for(const [y,R,col,k] of profile.slice(1)){
      const p=(a,w,H)=>[x+w*sin(a),H,z+w*cos(a)]
      for(let j=0;j<n;j++){
        const a=tau*j/n,b=tau*(j+1)/n
        const l=p(a,r,h),m=p(b,r,h),q=p(b,R,y),t=p(a,R,y)
        if(r)tri(l,m,q,col,k)
        if(R)tri(q,t,l,col,k)
      }
      h=y;r=R
    }
  }
  function box(x,y,z,w,h,d,c,k){
    const p=(a,b,t)=>[x+a*w/2,y+b*h,z+t*d/2]
    for(const i of [-1,1]){
      face(p(i,0,-1),p(i,0,1),p(i,1,1),p(i,1,-1),c,k)
      face(p(-1,0,i),p(1,0,i),p(1,1,i),p(-1,1,i),c,k)
      const j=(i+1)/2
      face(p(-1,j,-1),p(-1,j,1),p(1,j,1),p(1,j,-1),c,k)
    }
  }
  // Square-cut tapered branches, posts and gold ribs.
  function rod(a,b,r,c,k=0,R=r){
    const u=new T.Vector3(...a),v=new T.Vector3(...b)
    const axis=v.clone().sub(u).normalize()
    const right=axis.clone().cross(Math.abs(axis.y)>.98?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize()
    const back=axis.clone().cross(right)
    const end=(p,w)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>p.clone().addScaledVector(right,x*w).addScaledVector(back,z*w).toArray())
    const l=end(u,r),m=end(v,R)
    for(let i=0;i<4;i++){const j=(i+1)%4;face(l[i],l[j],m[j],m[i],c,k)}
  }
  // Facets are shared between the boulders, leaves and pearls.
  const ico=new T.IcosahedronGeometry(1,0)
  const attr=ico.attributes.position
  function gem(x,y,z,w,h,d,c,k=0){
    for(let i=0;i<attr.count;i++)vertex([x+w*attr.getX(i),y+h*attr.getY(i),z+d*attr.getZ(i)],c,k)
  }

  // A scalloped ceramic float with brass binding and eight compass petals.
  const N=48
  lathe(0,0,N,[[-.5,0],[-.5,3.35,ink],[.02,3.76,shade],[.08,3.84,bronze,1],[.31,3.84,ink],
    [.34,3.89,gold,1],[.415,3.89,shade],[.46,3.8,gold,1],[.46,3.68,ink],
    [.46,3.63,gold,1],[.46,3.21,shade],[.46,3.17,bronze,1]])

  // Bake contact shading into the plank vertices. A second shadow map would
  // be costly on phones, and the static world shadow map predates these builds.
  const feet=[]
  for(const part of design.parts.slice(0,24)){
    const {x,z,y=0,turn=0,scale=1,kind}=part
    if(y>=1.8)continue
    const width=({stone:.98,plank:.92,tree:.81,spire:.68,column:.43,flower:.4})[kind]||.6
    function foot(dx){
      const size=width*scale+y*.33
      feet.push([x+dx*scale*cos(turn*PI/4)+size*.17,z-dx*scale*sin(turn*PI/4)-size*.08,1/(size*size),.32/(1+2*y)])
    }
    if(kind==='arch'){foot(-1.425);foot(1.425)}
    else foot(kind==='sail'?-.615:0)
  }
  function stained(p){
    let value=0
    for(const [x,z,r,w] of feet){
      const falloff=1-((x-p[0])**2+(z-p[2])**2)*r
      if(falloff>0)value=Math.max(value,w*falloff*falloff)
    }
    const f=1-value
    return ((224*f)<<16)|((181*f)<<8)|(124*f)
  }
  const rings=12
  function deck(row,j){
    const p=polar(3.17*row/rings,j*tau/N,.46)
    return [p,stained(p),3]
  }
  let prev=Array.from({length:N},(_,j)=>deck(0,j))
  for(let i=1;i<=rings;i++){
    const next=Array.from({length:N},(_,j)=>deck(i,j))
    for(let j=0;j<N;j++){
      const n=(j+1)%N
      vertex(...prev[j]);vertex(...next[j]);vertex(...next[n])
      if(i>1){vertex(...prev[j]);vertex(...next[n]);vertex(...prev[n])}
    }
    prev=next
  }
  for(let i=0;i<N;i++){
    const a=tau*i/N,b=a+tau/N,t=(a+b)/2
    const p=(r,u)=>polar(r,u,.466)
    face(p(3.23,t),p(3.42,b),p(3.61,t),p(3.42,a),i%3?dye:gold,i%3?0:1)
    if(i%2===0){
      const o=polar(3.85,a,.09),l=polar(3.925,a+.13,.15),r=polar(3.925,a-.13,.15)
      const mid=polar(4.01,a,.255),peak=polar(3.81,a,.43)
      tri(o,l,mid,dye);tri(o,r,mid,shade)
      tri(l,mid,peak,light);tri(r,mid,peak,dye)
    }
  }
  for(let i=0;i<8;i++){
    const a=tau*i/8,r=i%2?1.67:2.28
    for(const dir of [-1,1]){
      const tip=polar(r,a,.466)
      face(polar(.24,a,.466),polar(.82,a+.283*dir,.466),tip,polar(.91,a,.466),dir<0?shade:dye)
      tri(polar(.44,a,.469),polar(.86,a+.094*dir,.469),polar(r-.21,a,.469),dir<0?gold:bronze,1)
    }
  }
  lathe(0,0,16,[[.467,0],[.467,.20,ivory,2],[.467,.28,gold,1]])
  // Tiny cut-paper lights. Their centers drift independently in the shader.
  for(let i=0;i<16;i++){
    const a=tau*i/16,seed=10+i
    const center=polar(3.64+.29*cos(i*4.3),a,.91+.49*sin(i*1.72))
    for(const j of [0,1,2,2,3,0])vertex(center,ivory,seed+j*.1)
  }

  function moonArch(){
    // A circular opening with a pair of solid feet, deep reveal and gilt inner rim.
    const pt=(a,r,z)=>[r*sin(a),1.4+r*cos(a),z]
    for(let i=0;i<24;i++){
      const a=PI*(i/24-.5),b=PI*((i+1)/24-.5)
      for(const h of [-.18,.18]){
        face(pt(a,1.3,h),pt(b,1.3,h),pt(b,1.55,h),pt(a,1.55,h),i%3===0?shade:dye)
        face(pt(a,1.25,h),pt(b,1.25,h),pt(b,1.3,h),pt(a,1.3,h),gold,1)
        face(pt(a,1.55,h),pt(b,1.55,h),pt(b,1.6,h),pt(a,1.6,h),bronze,1)
      }
      for(const r of [1.25,1.60])face(pt(a,r,-.18),pt(b,r,-.18),pt(b,r,.18),pt(a,r,.18),r<1.3?shade:ink)
    }
    for(const dir of [-1,1]){
      const x=1.425*dir
      box(x,.02,0,.35,1.38,.36,dye)
      box(dir*1.275,.18,0,.05,1.22,.365,gold,1)
      box(x-dir*.07,0,0,.49,.21,.55,ink)
      for(const h of [.21,1.24,1.34])box(x,h,0,.39,.048,.42,gold,1)
    }
  }
  function spire(){
    lathe(0,0,8,[[0,.46],[.18,.39,ink],[.22,.43,bronze,1],[.89,.31,shade],[2.68,.17,dye],
      [3.04,.10,gold,1],[3.22,.20,light,2],[3.47,.05,light,2],[3.8,0,gold,1]])
    for(let i=0;i<3;i++){
      const h=.63+i*.79,r=.7-.105*i
      lathe(0,0,8,[[h,.19],[h+.11,r,shade],[h+.155,r,gold,1],[h+.27,r*.58,ink],[h+.53,.13,dye]])
    }
  }
  function stone(){
    gem(0,.4,0,.94,.47,.73,shade)
    gem(-.08,.62,.01,.81,.33,.61,dye)
    gem(.37,.79,.19,.16,.09,.11,light)
    gem(.28,.81,.28,.13,.06,.15,light)
  }
  function plank(){
    box(0,0,0,2,.14,.65,cedar)
    for(let i=-1;i<=1;i++)box(0,.14,i*.215,2,.02,.205,i===0?dye:shade)
    for(const x of [-.83,.83])box(x,0,0,.075,.164,.66,gold,1)
  }
  function tree(){
    const a=[-.22,1.01,0],b=[.16,1.86,.11]
    rod([0,.035,0],a,.165,cedar,0,.12);rod(a,b,.12,cedar,0,.09)
    for(const [x,y,z,r] of [[-.82,1.85,.35,.74],[.85,2.18,-.21,.66],[0,2.43,-.56,.74],[.3,2.53,.61,.66],[-.18,2.96,0,.92]]){
      rod(x<-.5?a:b,[x,y,z],.085,cedar,0,.03)
      gem(x,y-.05,z,r,.43*r,.91*r,shade)
      gem(x-.03,y+.071,z,r,.46*r,r,dye)
      gem(x-.09,y+.26*r,z+.04,.81*r,.29*r,.8*r,light)
    }
  }
  function lantern(){
    lathe(0,0,10,[[0,.068],[.35,.034,coral],[.406,.24,bronze,1],[.47,.238,ink],[.53,.33,light,2],
      [.69,.4,dye,2],[1.08,.4,dye,2],[1.25,.33,light,2],[1.31,.24,light,2],[1.37,.26,ink],
      [1.422,.235,gold,1],[1.45,.052,shade],[1.5,0,gold,1]])
    for(let j=0;j<10;j++){
      const a=j*tau/10
      rod(polar(.402,a,.69),polar(.402,a,1.08),.009,gold,1)
    }
  }
  function sail(){
    rod([-.615,0,0],[-.615,2.66,0],.05,cedar,0,.036)
    gem(-.615,2.69,0,.103,.124,.103,gold,1)
    // Convex silk panels, curved battens and a contrasting edge.
    const q=(u,v)=>[-.613+u*(1.36-.98*v*v),.34+2.25*v+.13*u,.24*sin(u*PI)*sin(.43+v*2.35)]
    for(let i=0;i<4;i++){
      const a=i/4,b=(i+1)/4
      for(let j=0;j<5;j++){
        const l=j/5,r=(j+1)/5
        face(q(l,a),q(r,a),q(r,b),q(l,b),i%2===0?light:dye)
        rod(q(l,b),q(r,b),.016,bronze,1)
      }
      rod(q(1,a),q(1,b),.018,gold,1)
    }
    rod(q(0,0),q(1,0),.025,cedar)
  }
  function bell(){
    lathe(0,0,12,[[0,0],[.12,.09,gold,1],[.29,.035,bronze,1],[.39,.035,shade],[.18,.5,ink],
      [.23,.5,gold,1],[.34,.406,shade],[.98,.342,dye],[1.15,.22,bronze,1],[1.19,0,gold,1]])
    for(let i=0;i<8;i++)gem(...polar(.376,tau*i/8,.49),.054,.064,.054,gold,1)
    for(let j=0;j<10;j++){
      const p=t=>[.153*sin(t),1.253+.147*cos(t),0]
      rod(p(tau*j/10),p(tau*(j+1)/10),.047,bronze,1)
    }
  }
  function flower(){
    rod([0,0,0],[0,.46,0],.038,0x29716c)
    for(let i=0;i<16;i++){
      const a=tau*i/16,odd=i%2,h=odd?.855:.641,r=odd?.4:.61
      const root=[0,.334,0],tip=polar(r,a,h),mid=polar(.28,a,.42)
      for(const dir of [-1,1]){
        const edge=polar(.35,a+dir*.36,.54)
        tri(root,mid,edge,shade)
        tri(tip,edge,mid,dir===1?light:dye)
      }
    }
    gem(0,.56,0,.247,.208,.247,gold,2)
  }
  function orb(){
    lathe(0,0,12,[[0,0],[.067,.25,shade],[.25,.433,dye],[.46,.496,light,2],
      [.54,.496,gold,1],[.75,.433,light,2],[.933,.25,dye],[1,0,light,2]])
    for(const dir of [-1,1])gem(0,.53,.49*dir,.1,.132,.065,ivory,2)
  }
  function roof(){
    box(0,0,0,2.21,.157,2.21,cedar)
    // Four folded slopes curl up at the corners. Gild the hips and the eaves.
    for(let i=0;i<4;i++){
      const a=tau*i/4
      function tile(t,u){
        const x=1.5*t*u,z=1.5*u
        return [x*cos(a)+z*sin(a),.18+.75*(1-u)**2+.36*(t*u)**4,z*cos(a)-x*sin(a)]
      }
      for(let j=0;j<8;j++){
        const l=j/4-1,r=l+.25
        for(let m=0;m<3;m++){
          const u=m/3,v=(m+1)/3
          const color=j%2?shade:dye
          if(m)tri(tile(l,u),tile(r,u),tile(r,v),color)
          tri(tile(l,u),tile(r,v),tile(l,v),color)
          if(!j)rod(tile(l,u),tile(l,v),.032,gold,1)
        }
        rod(tile(l,1),tile(r,1),.038,gold,1)
        const lower=t=>{const [x,y,z]=tile(t,1);return [x,y-.105,z]}
        face(tile(l,1),lower(l),lower(r),tile(r,1),coral)
      }
    }
    lathe(0,0,8,[[.886,.082],[1.019,.13,gold,1],[1.2,0,gold,1]])
  }
  function column(){
    lathe(0,0,8,[[0,0],[0,.24,shade],[.16,.24,ink],[.25,.161,bronze,1],[.305,.16,gold,1],
      [2.03,.126,dye],[2.085,.15,gold,1],[2.18,.15,shade],[2.23,.186,gold,1],[2.34,.24,shade],
      [2.4,.24,bronze,1],[2.4,0,ink]])
  }
  const builders={arch:moonArch,spire,stone,plank,tree,lantern,sail,bell,flower,orb,roof,column}
  for(const part of design.parts.slice(0,24)){
    if(!Object.hasOwn(builders,part.kind))continue
    ox=part.x;oy=.46+(part.y??0);oz=part.z;s=part.scale??1
    sn=sin((part.turn??0)*PI/4);cs=cos((part.turn??0)*PI/4)
    ;[shade,dye,light]=palette(part.hue)
    builders[part.kind]()
  }
  ico.dispose()
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('pigment',new T.Float32BufferAttribute(pigments,4))
  geo.computeBoundingSphere()
  geo.boundingSphere.radius+=.7 // room for the slow orbit of the lights
  const uniforms={time:{value:0},dusk:{value:0},traveler:{value:new T.Vector3(0,-100,0)}}
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms,
    vertexShader:`
      attribute vec4 pigment;
      varying vec4 paint;
      varying vec3 pos;
      varying vec2 uvLight;
      uniform float time;
      void main(){
        paint=pigment;
        pos=(modelMatrix*vec4(position,1.)).xyz;
        vec4 mv=viewMatrix*vec4(pos,1.);
        uvLight=vec2(0.);
        if(paint.a>9.5){
          float seed=floor(paint.a+.01);
          float i=floor(fract(paint.a+.01)*10.);
          uvLight=vec2((i==1.||i==2.)?1.:-1.,i>1.5?1.:-1.);
          float t=time+seed*3.1+pos.x*.31;
          float pulse=.5+.5*sin(t*1.38);
          mv.xy+=vec2(.24*sin(.37*t),.245*sin(.65*t))+(.045+.065*pulse)*uvLight;
          paint.rgb*=.78+.38*pulse;
        }
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec4 paint;
      varying vec3 pos;
      varying vec2 uvLight;
      uniform float time,dusk;
      uniform vec3 traveler;
      void main(){
        vec3 ray=pos-cameraPosition;
        float d=length(ray),k=paint.a;
        vec3 c=paint.rgb;
        if(k>9.5){
          float r=length(sqrt(abs(uvLight)));
          if(r>1.||d>36.)discard;
          c+=vec3(.55,.35,.09)*(1.-r);
        }else{
          if(d<9.&&pos.y>.48){
            vec3 line=traveler+vec3(0.,1.,0.)-cameraPosition;
            float f=dot(line,ray)/max(.001,dot(line,line));
            float vis=smoothstep(.55,1.75,d);
            if(f<.95)vis*=smoothstep(.59,1.24,length(ray-line*f));
            if(vis<fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))discard;
          }
          vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
          float key=max(0.,dot(n,normalize(vec3(-.72,.92,.35))));
          float facing=abs(dot(n,normalize(ray)));
          if(k>1.5&&k<2.5){
            c=c*(.83+.14*key+.045*sin(time*1.3+pos.y*26.));
            c+=vec3(.28,.18,.08)*facing*facing;
          }else{
            c*=.77+.095*n.y+.24*key;
            if(k>2.5){
              float u=pos.z*3.7;
              c*=.97+.026*sin(27.*u+pos.x*.87)+.034*sin(floor(u)*31.);
              c*=.91+.09*smoothstep(0.,.044,abs(fract(u)-.5));
            }
            c*=mix(vec3(1.03,1.,.974),vec3(.54,.56,.77),dusk);
            if(k>.5&&k<1.5)c+=vec3(.27,.18,.069)*(.25+dusk*.51+pow(1.-facing,2.));
          }
        }
        gl_FragColor=vec4(mix(c,mix(vec3(1.,.844,.677),vec3(.39,.385,.555),dusk),1.-exp(-.00032*d*d)),1.);
      }`
  })
  const mesh=new T.Mesh(geo,material)
  // Reuse the lake's exact daylight and player position when mounted.
  let world
  mesh.onBeforeRender=(_renderer,scene)=>{
    if(!world)world=scene.children.find(o=>o.material?.uniforms?.traveler&&o.material.uniforms.dusk)?.material.uniforms
    if(world){
      uniforms.dusk.value=world.dusk.value
      uniforms.traveler.value.copy(world.traveler.value)
    }
  }
  root.add(mesh)
  root.userData.tick=t=>{uniforms.time.value=t}
  return root
}
