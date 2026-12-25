import * as THREE from 'three'

// Each traveler is one articulated, vertex-painted mesh. All measurements are in
// metres in the standing bind pose, facing the positive Z axis.
const TAU=Math.PI*2, sin=Math.sin, cos=Math.cos, V=THREE.Vector3
const costumes=[
  ['#13746e','#7cba9a','#db4a37'],['#b3362e','#da6435','#4f1b3d'],
  ['#43285a','#9778a9','#ef9050'],['#af4b51','#ffb691','#193641'],
  ['#344b77','#9bb9c6','#b73936'],['#46766d','#e3cda4','#d48331'],
  ['#962845','#e1696d','#26395a'],['#612d39','#ad6746','#f3be6c'],
  ['#38737a','#81bcc0','#882945'],['#693336','#c65d37','#d3a449'],
  ['#846739','#edba52','#53374c'],['#cd8976','#fad4b3','#9e343e'],
  ['#515771','#646997','#e6a862'],['#297362','#8cba89','#d49825'],
  ['#695578','#ce8aa4','#611e36'],['#1b3555','#47839c','#d49d5c'],
  ['#964648','#ed9662','#37385e'],['#359291','#e9cea0','#bf3438']
]
const skinTones=['#f3bf97','#f4be97','#e9a47d','#925438','#c77c59','#ae6345','#f1b387','#efac94']
const gold='#f5b954', light='#ffe5a0', ivory='#fff0c8', ink='#1c1020', lip='#af4344'
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
const sides=[-1,1]
const names=['robe','lining','sash','hair']
const tint=(src,by)=>new THREE.Color(src).multiplyScalar(by)
function rig(){
  let bones=[], pt=[]
  function bone(name,x,y,z,parent){
    const b=new THREE.Bone(), p=new V(x,y,z)
    b.index=bones.length; b.name=name
    bones.push(b); pt.push(p)
    b.position.copy(p)
    if(parent){ b.position.sub(pt[parent.index]); parent.add(b) }
    return b
  }
  const hips=bone('pelvis',0,.86,0), waist=bone('waist',0,.94,0,hips)
  const chest=bone('chest',0,1.14,0,waist),head=bone('neck',0,1.424,0,chest)
  const lids=bone('eyes',0,1.554,0,head)
  const tail=bone('tail',0,1.67,-.108,head),tailEnd=bone('tail-end',0,1.295,-.19,tail)
  const limbs=sides.map(s=>{
    const thigh=bone('thigh'+s,s*.09,.86,0,hips)
    const knee=bone('knee'+s,s*.09,.492,.013,thigh)
    const foot=bone('foot'+s,s*.09,.102,0,knee)
    const shoulder=bone('shoulder'+s,s*.182,1.332,0,chest)
    const elbow=bone('elbow'+s,s*.46,1.332,0,shoulder)
    const hand=bone('hand'+s,s*.691,1.332,0,elbow)
    const streamer=bone('streamer'+s,s*.138,1.03,-.08,waist)
    const tip=bone('hem'+s,s*.255,.63,-.225,streamer)
    return {s,thigh,knee,foot,shoulder,elbow,hand,streamer,tip}
  })
  return {bones,hips,waist,chest,head,lids,tail,tailEnd,limbs}
}

function geometryMaker(defaults){
  const pos=[], index=[], colors=[], bones=[], weights=[], dyes=names.map(()=>[])
  function v(x,y,z,c,b,shade=1){
    const n=pos.length/3, group=names.indexOf(c)
    pos.push(x,y,z)
    if(group<0) {
      const cc=tint(c,shade); colors.push(cc.r,cc.g,cc.b)
    }else{
      dyes[group].push(colors.length,shade)
      colors.push(0,0,0)
    }
    if(Array.isArray(b)){
      const w=clamp(b[2])
      bones.push(b[0].index,b[1].index,0,0); weights.push(1-w,w,0,0)
    }else{bones.push(b.index,0,0,0); weights.push(1,0,0,0)}
    return n
  }
  function face(a,b,c,d){index.push(a,b,d,b,c,d)}
  function grid(n,m,fn,wrap=true){
    const s=pos.length/3, width=n+(wrap?0:1)
    for(let i=0;i<=m;i++){
      for(let j=0;j<width;j++) fn(i,j,j/n*TAU)
      if(i)for(let j=0;j<n;j++){
        const a=s+(i-1)*width+j,b=s+(i-1)*width+(j+1)%width
        face(a,b,b+width,a+width)
      }
    }
  }
  function oval(b,c,x,y,z,rx,ry,rz,n=8,m=5,twist=0){
    grid(n,m, (i,j,a)=>{
      const h=(i/m-.5)*Math.PI
      const dx=rx*cos(h)*sin(a), dy=ry*sin(h)
      v(x+dx*cos(twist)-dy*sin(twist),y+dy*cos(twist)+dx*sin(twist),z+rz*cos(h)*cos(a),c,b,.91+.09*sin(h))
    })
  }
  // [y, radius-x, radius-z, z-offset, x-offset, value]
  function rings(b,c,rows,n=12){
    grid(n,rows.length-1,(i,j,a)=>{
      let [y,rx,rz,z=0,x=0,value=1]=rows[i]
      v(x+sin(a)*rx,y,z+cos(a)*rz,c,typeof b==='function'?b(y,a):b,value)
    })
  }
  // Tapered bands along a freeform path, with vertex normals continuous across sections.
  function line(b,c,points,width=.006,n=5){
    const p=points.map(row=>new V(row[0],row[1],row[2]))
    let u=new V(0,0,1),tangent=new V(),w=new V()
    grid(n,p.length-1,(i,j,a)=>{
      if(j===0){
        tangent.subVectors(p[Math.min(p.length-1,i+1)],p[Math.max(0,i-1)]).normalize()
        if(Math.abs(tangent.dot(u))>.999)u.set(0,1,0)
        w.crossVectors(tangent,u).normalize(); u.crossVectors(w,tangent).normalize()
      }
      const r=points[i][3]??width, A=r*cos(a), B=r*sin(a)
      v(p[i].x+u.x*A+w.x*B,p[i].y+u.y*A+w.y*B,p[i].z+u.z*A+w.z*B,c,points[i][4]||b)
    })
  }
  function finish(){
    const geo=new THREE.BufferGeometry()
    geo.setIndex(index); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
    geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(bones,4))
    geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4))
    const color=new THREE.Float32BufferAttribute(colors,3)
    geo.setAttribute('color',color); geo.computeVertexNormals()
    const old=[],white=new THREE.Color('#eee6df')
    function paint(dye,age){
      const silver=Math.round(clamp((age-.35)/.57)*48)
      let changed=false
      for(let i=0;i<4;i++){
        const key=i===3?silver:(dye?.[i]||defaults[i])
        if(old[i]===key) continue
        old[i]=key;changed=true
        const src=i===3?new THREE.Color(defaults[i]).lerp(white,silver/48):new THREE.Color(key)
        const arr=dyes[i]
        for(let j=0;j<arr.length;j+=2){
          const k=arr[j], shade=arr[j+1]
          color.array[k]=src.r*shade; color.array[k+1]=src.g*shade; color.array[k+2]=src.b*shade
        }
      }
      if(changed)color.needsUpdate=true
    }
    paint(null,0)
    return {geo,paint}
  }
  return {v,grid,oval,rings,line,finish}
}

function build(id,R){
  const player=id===-1, k=id+1, skin=skinTones[k%8], female=player || [1,3,6,8,11,13,14,16,17].includes(k)
  const hair0=['#241832','#2e1d23','#362338','#221c25','#533734','#271929'][k%6]
  const {v,grid,oval,rings,line,finish}=geometryMaker([...costumes[k%18],hair0])
  const {hips,waist,chest,head,lids,tail,tailEnd,limbs}=R
  const n=player?32:16, small=player?8:5
  const body=(y)=>[waist,chest,clamp((y-1.08)/.19)]
  // Structured bodice and folded crossing lapels.
  rings(body,'robe',[[.87,.135,.093],[.99,.148,.106],[1.08,.146,.108],[1.233,.19,.132,.022],[1.31,.221,.111,.011],[1.357,.205,.099],[1.397,.088,.081],[1.397,0,0]],n)
  rings([chest,head,.3],skin,[[1.355,.074,.063],[1.465,.063,.065],[1.52,.083,.086]],12)
  rings(chest,'lining',[[1.328,.156,.118,.008],[1.397,.103,.09],[1.428,.079,.075]],n)
  for(const s of sides){
    const lapel=[[.083,1.416,-.025],[.112,1.371,.077],[.075,1.324,.118],[.024,1.258,.159],[-.045,1.202,.157],[-.129,1.118,.076]]
    const L=s===1?6:4, depth=s===1?.003:0
    grid(3,L-1,(i,j)=>{
      const [x,y,z]=lapel[i], d=[-.025,-.018,.017,.024][j]
      v((x+d)*s,y-d*.73,z+depth-.2*d,j===0?gold:j===1?'lining':ivory,body(y))
    },false)
    line(chest,gold,[[.089*s,1.411,-.031],[.122*s,1.373,-.078],[.084*s,1.325,-.114],[0,1.269,-.118]],.007)
  }
  // Skirt hems carry dyed stripes and tiny embroidered stars. Mixed skinning
  // lets the robe turn as one piece while the knees move independently.
  const skirt=(a,y)=>{
    const sine=sin(a),blend=.5+.49*Math.tanh(sine*2.7)
    if(y>.892)return hips
    if(y>.475)return [limbs[0].thigh,limbs[1].thigh,blend]
    return [limbs[0].knee,limbs[1].knee,blend]
  }
  const lower=female?.111:.163
  const width=female?.364:.293
  const skirtPoint=(a,y,over=0)=>{
    const f=clamp((1-y)/.91)
    const fold=1+f*(.038*cos(a*8)+.013*sin(a*12)),w=(.144+(width-.144)*Math.pow(f,1.13))*fold+over
    return [sin(a)*w,y+f*f*(.009*cos(a*8)+.024*cos(a)),cos(a)*w*.826-.026*f]
  }
  const skirtRows=[
    [lower-.028,'robe',.52],[lower,'lining',.89],[lower+.02,ivory,1],
    [lower+.028,'robe',1],[lower+.045,'robe',.92],[lower+.055,gold,1],
    [lower+.068,'lining',1],[lower+.127,'lining',.82],[lower+.14,gold,1],
    [.287,'robe',.95],[.442,'robe',.91],[.498,'robe',.95],[.685,'robe',.99],[.868,'robe',.72],[.966,'robe',.56],[1.04,'robe',.96]
  ]
  grid(n,skirtRows.length-1,(i,j,a)=>{
    const [y,color,d]=skirtRows[i], [x,yy,z]=skirtPoint(a,y)
    v(x,yy,z,color,skirt(a,y),d*(.977+.09*sin(a*8)))
  })
  // Front overlap, rear split mantle, narrow metallic braid.
  for(const s of sides){
    const lo=lower+.105
    const heights=[lo,lo+.018,.355,.45,.5,.677,.865,.95,1.035]
    grid(8,heights.length-1,(i,j)=>{
      const y=heights[i],f=[-1,-.927,-.67,-.39,0,.39,.67,.927,1][j],a=(s===1?0:Math.PI)+f*.48+.11*(1-y)
      const [x,yy,z]=skirtPoint(a,y,.023)
      v(x,yy+f*f*.057,z,j===0||j===8||i===0?gold:(s===1?'lining':'robe'),skirt(a,y),.95+.13*cos(f*6))
    },false)
  }
  if(player||id===0){
    // Gilt lotus on the moving hem. Each petal uses the same bone weights
    // as the cloth below it.
    for(const dir of [0,Math.PI]){
      const stem=(a,y)=>[...skirtPoint(a+dir,y,.036),.003,skirt(a+dir,y)]
      for(let j=-2;j<=2;j++){
        const aa=j*.172,base=.375,ht=.24-.052*Math.abs(j)
        const bloom=[]
        for(let i=0;i<17;i++){
          const a=TAU*i/16, opening=(1-cos(a))/2
          bloom.push(stem(aa*opening+.065*sin(a)*Math.pow(opening,.26),base+ht*opening))
        }
        line(hips,j===0?light:gold,bloom,0,4)
        const a=dir+aa,y=base+ht+.022
        oval(skirt(a,y),light,...skirtPoint(a,y,.034),.005,.011,.005,5,4)
      }
      for(let i=0;i<3;i++){
        const ribbon=[]
        for(let j=-4;j<=4;j++)ribbon.push(stem(j*.078,.36-.019*i+.016*cos(j*1.1+i)))
        line(hips,gold,ribbon,0,4)
      }
    }
  }
  for(const limb of limbs){
    const {s,thigh,knee,foot,shoulder,elbow,hand,streamer,tip}=limb
    const x=s*.09
    rings(knee,'robe',[[.066,.051,.056,0,x,.47],[.21,.043,.049,0,x,.52],[.487,.038,.039,0,x,.78]],8)
    rings(thigh,'robe',[[.43,.034,.036,0,x,.67],[.717,.045,.045,0,x,.68],[.87,.048,.052,0,x,.46]],8)
    rings(foot,ink,[[.012,.059,.128,.052,x],[.039,.061,.14,.056,x],[.075,.057,.12,.044,x],[.129,.048,.057,0,x]],10)
    rings(foot,gold,[[.02,.061,.136,.053,x],[.029,.063,.14,.055,x]],10)
    line(foot,'sash',[[x,.09,.062,.025],[x,.073,.15,.033],[x,.084,.192,.005]],0,6)
    // Tapered upper sleeve, soft bell-shaped swallow cuff. In the bind pose
    // both arms point sideways. The fabric hangs below the elbow when raised.
    const sleeves=[
      [.126,.058,.081,.0,'robe',.68],[.182,.083,.094,.0,'robe',1],[.233,.079,.094,-.003,'robe',1],[.273,.079,.095,-.004,'robe',1],
      [.289,.08,.096,-.005,'lining',1],[.302,.083,.099,-.005,gold,1],[.318,.086,.099,-.008,'robe',1],
      [.41,.093,.119,-.03,'robe',1],[.459,.114,.146,-.053,'robe',1],[.51,.124,.188,-.089,'robe',1],
      [.569,.13,.215,-.119,'robe',1],[.58,.133,.216,-.123,'lining',1],[.598,.135,.229,-.129,gold,1],[.618,.139,.24,-.14,'sash',1],
      [.652,.141,.245,-.145,'sash',1],[.662,.143,.247,-.145,light,1],[.666,.137,.24,-.145,'sash',.35],
      [.644,.043,.063,0,'robe',.32]
    ]
    grid(player?18:10,sleeves.length-1,(i,j,a)=>{
      const [xx,r1,r2,z,col,d]=sleeves[i]
      const b=xx<.19?[chest,shoulder,.77]:[shoulder,elbow,clamp((xx-.402)/.118)]
      const fall=clamp((xx-.39)/.27)
      v(s*(xx-.07*fall*fall*(1-cos(a))),1.332+sin(a)*r1,z+cos(a)*r2,col,b,d*(.95+.08*cos(a*5)))
    })
    line(elbow,ivory,[[s*.628,1.332,0,.057],[s*.686,1.332,0,.044],[s*.698,1.332,0,.039]],0,8)
    line(hand,skin,[[s*.679,1.332,0,.032],[s*.727,1.33,.003,.036],[s*.751,1.328,.005,.028]],0,8)
    oval(hand,skin,s*.735,1.332,0,.045,.025,.039,8,4)
    for(let j=0;j<4;j++){
      const dz=(j-1.5)*.017, len=[.814,.82,.812,.795][j]
      line(hand,skin,[[s*.755,1.33,dz,.012],[s*(len-.02),1.324,dz,.009],[s*len,1.316,dz,.004]],0,5)
    }
    line(hand,skin,[[s*.709,1.333,.023,.016],[s*.733,1.321,.051,.013],[s*.758,1.305,.058,.005]],0,5)
    // Two-tone floating silk tails, edged in gilt.
    const length=player?.902:.7+.058*(k%4)
    grid(5,11,(i,j)=>{
      const f=i/11, w=(j/5-.5),b=[streamer,tip,clamp((f-.28)*3)]
      const spread=sin(f*Math.PI*.92)
      v(s*(.139+f*.23+w*(.101+.035*spread)+.062*sin(f*6.28)),1.035-f*length+w*f*.065,-.076-.285*f-.04*spread+sin(f*TAU+2*w)*.027,
        (j===0||j===5||i===10)?gold:(j===1?'lining':'sash'),b,.94+.15*cos(w*TAU))
    },false)
    for(const dir of sides){
      const a=s*.7+(dir===1?0:Math.PI)
      const path=[]
      for(let j=0;j<6;j++){
        const y=.302+j*.086,ang=a+s*sin(j*1.3)*.10
        path.push([...skirtPoint(ang,y,.018),.005,skirt(ang,y)])
      }
      line(hips,gold,path,.005,4)
      if(player)for(let j=0;j<3;j++){
        const y=.32+j*.147
        for(let i=0;i<5;i++){
          const theta=a+sin(1.257*i)*.057, ty=y+.017*cos(1.257*i)
          oval(skirt(theta,ty),light,...skirtPoint(theta,ty,.029),.008,.014,.008,5,3,i*1.257)
        }
      }
    }
  }
  rings(waist,'sash',[[.961,.166,.126],[.999,.158,.121],[1.071,.153,.116],[1.096,.154,.122]],n)
  for(const y of [.961,1.035,1.09]){
    const r=y===.961?.169:.161
    rings(waist,y===1.035?light:gold,[[y,r,.129],[y+.011,r,.129]],n)
  }
  for(const s of sides){
    oval(waist,gold,0,1.028,.137*s,.059,.057,.014,10,5)
    oval(waist,'sash',0,1.028,.15*s,.039,.037,.011,10,5)
    oval(waist,light,0,1.028,.16*s,.013,.024,.007,7,5)
    oval(waist,'sash',.082*s,1.028,-.149,.093,.05,.038,9,5,s*.4)
    line(waist,gold,[[.006*s,1.038,-.163],[.123*s,1.084,-.175],[.162*s,1.068,-.143],[.127*s,1.012,-.149],[.023*s,1.011,-.162]],.006)
  }
  // Sculpted jaws and cheekbones. The faces are entirely geometry, including
  // the cinnabar beauty marks, eye highlights and leaf-thin angled lashes.
  const ornate=player||id===0
  rings(head,skin,[
    [1.435,.022,.029,.057,0,.76],[1.448,.052,.059,.044,0,.85],
    [1.477,.084,.085,.027,0,.95],[1.531,.119,.114,.008],
    [1.566,.124,.119,.001],[1.628,.122,.121,-.003],
    [1.679,.106,.107,-.011],[1.715,.077,.081,-.009],[1.735,0,0]
  ],ornate?26:14)
  line(head,tint(skin,.95),[[0,1.562,.117,.002],[0,1.524,.13,.01],[0,1.517,.123,.012]],0,6)
  line(head,lip,[[-.03,1.493,.114,.001],[-.009,1.49,.12,.005],[0,1.491,.12,.004],[.009,1.49,.12,.005],[.03,1.493,.114,.001]],0,5)
  for(const s of sides){
    oval(head,skin,.119*s,1.536,-.003,.022,.039,.023,7,5)
    const depth=(x,y)=>.002+.118*Math.sqrt(1-(x/.1235)**2)-.08*(y-1.555)
    const trace=(x,y,w)=>[s*x,y,depth(x,y)+.002,w]
    const patch=(x,y,w,h,raised,c)=>{
      grid(10,1,(i,j,a)=>{
        const dx=cos(a)*w*i,xx=x+dx,yy=y+sin(a)*h*i+dx*.17
        v(s*xx,yy,depth(xx,yy)+raised,c,lids)
      })
    }
    patch(.053,1.555,.029,.012,.0017,'#ffecdb')
    patch(.052,1.555,.0115,.011,.0028,'#442034')
    patch(.054,1.56,.0034,.0034,.0034,ivory)
    line(lids,ink,[trace(.023,1.55,.001),trace(.036,1.561,.003),trace(.056,1.567,.004),trace(.077,1.564,.004),trace(.091,1.571,.0001)])
    line(head,ink,[trace(.025,1.591,.002),trace(.051,1.598,.005),trace(.071,1.6,.004),trace(.091,1.596,.0003)])
    if(female){
      line(head,gold,[[.128*s,1.511,.008],[.133*s,1.47,.013]],.003)
      oval(head,light,.133*s,1.469,.013,.008,.013,.008,6,4)
      oval(head,'sash',.133*s,1.456,.013,.008,.018,.008,6,4)
    }
  }
  if(female) oval(head,'#ad3022',0,1.608,.12,.006,.012,.005,6,4)
  // Brushed hair cap with a sweeping fringe.
  const hairRings=ornate?30:16
  grid(hairRings,7,(i,j,a)=>{
    const f=i/7, hairline=1.419+.218*clamp((cos(a)+.11)*1.12)
    const low=Math.asin(clamp((hairline-1.566)/.19,-1,1))
    const b=low+(Math.PI/2-low)*f
    const radius=(.148+.003*sin(14*a))*cos(b)
    v(sin(a)*radius,1.566+.19*sin(b),-.015+cos(a)*radius*1.029,'hair',head,1+.35*sin(14*a))
  })
  for(const s of sides){
    line(head,'hair',[[s*-.018,1.709,.006,.052],[s*.036,1.686,.066,.059],[s*.076,1.66,.08,.044],[s*.111,1.618,.069,.027],[s*.122,1.565,.046,.017],[s*.119,1.477,.057,.003]],0,ornate?11:7)
    if(female){
      line(head,'hair',[[s*.122,1.643,.004,.026],[s*.134,1.578,.026,.018],[s*.141,1.493,.042,.016],[s*.163,1.373,.093,.011],[s*.144,1.283,.122,.001]],0,6)
      const strand='hair'
      if(ornate)line(head,strand,[[s*-.014,1.733,.047,.001],[s*.044,1.701,.12,.002],[s*.082,1.671,.123,.002],[s*.121,1.616,.091,.002],[s*.125,1.551,.062,.001]],0,4)
    }
  }
  if(female && k!==6 && k!==11){
    // Soft, segmented ponytail. Its tapered strands lift into the slipstream.
    function hairBone(y){return [tail,tailEnd,clamp((1.38-y)/.16)]}
    const length=ornate?.99:.65+.09*(k%5)
    const silk=(f)=>[.044*sin(f*6.28),1.718-length*f,-.12-.13*Math.pow(f,.45)-.035*sin(6.6*f)]
    grid(ornate?21:10,15,(i,j,a)=>{
      const f=i/15, [x,y,z]=silk(f), r=(.044+.05*sin(Math.pow(f,.52)*3.58))*(1-.18*f)
      v(x+sin(a)*r,y,z+cos(a)*r*.626,'hair',hairBone(y),.83+.33*sin(8*a)+.24*sin(13*f))
    })
    for(const s of sides){
      const lock=[], ribbon=[]
      for(let j=0;j<=9;j++){
        const f=j/9,[x,y,z]=silk(f),sk=hairBone(y)
        lock.push([x+s*(.041+.043*sin(f*4)),y+.015,z-.021,.026*(1-f)+.002,sk])
        ribbon.push([x+s*(.084+.062*sin(f*7)),y+.033,z-.024,.019*(1-f*.84),sk])
      }
      line(tail,'hair',lock,0,6); line(tail,'sash',ribbon,0,5)
    }
  }
  if([5,9,13].includes(k)){
    // Broad longshore hats.
    rings(head,'#cb8742',[[1.632,.332,.327],[1.662,.326,.322],[1.77,.072,.077],[1.784,.001,.001]],20)
    rings(head,'sash',[[1.631,.337,.332],[1.644,.335,.329]],20)
    rings(head,gold,[[1.654,.33,.324],[1.66,.33,.324]],20)
    for(const s of sides)line(head,'sash',[[.139*s,1.657,0],[.088*s,1.488,.051],[0,1.409,.091]],.006)
  }else if([6,11].includes(k)){
    for(const s of sides){
      oval(head,'hair',s*.113,1.706,-.077,.072,.082,.078,10,7)
      rings(head,gold,[[1.712,.074,.081,-.077,s*.113],[1.726,.072,.078,-.077,s*.113]],10)
      oval(head,'sash',s*.117,1.788,-.078,.017,.024,.017,7,4)
    }
  }else{
    oval(head,'hair',0,1.737,-.087,.097,.097,.092,14,9)
    rings(head,'sash',[[1.726,.099,.098,-.087],[1.75,.096,.095,-.087]],14)
    rings(head,light,[[1.734,.1,.099,-.087],[1.741,.1,.1,-.087]],14)
    const l=ornate?.206:.136
    line(head,gold,[[-l,1.707,-.09,.002],[.029,1.757,-.082,.006],[l,1.793,-.086,.008]])
    oval(head,light,l,1.792,-.086,.014,.014,.014,7,4)
    if(female){
      function blossom(x,y,z,r){
        for(let i=0;i<5;i++){
          const a=i/5*TAU
          oval(head,i%2?'sash':(id===0?'#ff8b67':'#ff7160'),x+r*sin(a),y+r*cos(a),z,r*.68,r*1.11,r*.57,6,4,-a)
        }
        oval(head,light,x,y,z,r*.65,r*.65,r*.77,8,5)
      }
      blossom(.107,1.73,-.112,.024)
      if(ornate){
        blossom(-.104,1.724,-.128,.021)
        blossom(.156,1.764,-.102,.017)
        blossom(.085,1.729,.017,.019)
        for(let i=0;i<3;i++){
          const x=l-.019*i,y=1.632+.025*i,z=-.086-.011*i
          line(head,gold,[[x,1.791-.005*i,-.086],[x,y,z]],.0019,4)
          for(let j=0;j<3;j++)oval(head,j===0?'sash':ivory,x,y+.015*j,z,.006,.009,.006,5,4)
          oval(head,gold,x,y-.016,z,.005,.02,.005,5,4)
        }
        for(const s of sides)for(let i=0;i<3;i++){
          const x=s*(.038+i*.024),y=1.856-i*.024
          line(head,gold,[[x*.4,1.725,-.127,.008],[x,y,-.101,.003]])
          oval(head,i===1?'sash':light,x,y,-.101,.009,.015,.012,6,4,-s*.45)
        }
      }
    }
  }
  if([4,7,10,15].includes(k)){
    line(head,'hair',[[-.047,1.482,.107,.002],[0,1.476,.112,.014],[.047,1.482,.107,.002]])
    line(head,'hair',[[0,1.46,.092,.037],[0,1.419,.121,.024],[.01,1.323,.155,.001]],0,7)
  }
  return finish()
}

let sharedShadow,sharedMaterial,sharedBand
function shadowMesh(){
  if(!sharedShadow){
    const geometry=new THREE.PlaneGeometry(1.14,.75)
    const material=new THREE.ShaderMaterial({
      vertexShader:`varying vec2 p;
        void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 p;
        void main(){float a=max(0.,1.-length(p)); gl_FragColor=vec4(.115,.049,.09,.46*a*a+.15*a);}`,
      transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2
    })
    sharedShadow=new THREE.Mesh(geometry,material)
    sharedShadow.rotation.x=-Math.PI*.5; sharedShadow.position.y=.018
  }
  return sharedShadow.clone()
}

export function createPerson(id){
  const root=new THREE.Group(), rigging=rig()
  const {bones,hips,waist,chest,head,lids,tail,tailEnd,limbs}=rigging
  const meshData=build(id,rigging)
  sharedMaterial ||= new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,shininess:24,specular:0x15111b})
  const mesh=new THREE.SkinnedMesh(meshData.geo,sharedMaterial),skeleton=new THREE.Skeleton(bones)
  mesh.add(hips); mesh.bind(skeleton)
  mesh.boundingSphere=new THREE.Sphere(new V(0,.94,0),1.37)
  let band
  if(id<0){
    // Skinning moves the hand bone. Fit the band to the third finger in bind pose.
    sharedBand ||= new THREE.Mesh(new THREE.TorusGeometry(.011,.0038,6,16),
      new THREE.MeshBasicMaterial({color:0xffdb72}))
    const {hand,s}=limbs.find(side=>side.s===-1)
    band=sharedBand.clone()
    band.rotation.y=Math.PI/2
    band.position.set(s*.081,-.005,-.0085)
    hand.add(band)
  }
  const shadow=shadowMesh()
  root.add(mesh,shadow)
  const scale=id<1?1:.94+.11*(sin(id*37.21)*.5+.5)
  mesh.scale.set(scale,scale,scale)
  // Smooth independent layers keep footfall phase continuous across walk/run
  // transitions, with a damped rotation response for silk and long hair.
  let phase=0, stride=0, sprint=0, dance=0,bow=0,wave=0,jump=0,glide=0,hug=0
  let previousYaw=null,sway=0,started=false
  const offset=id<0?0:((id*1.9+3)%TAU)
  function update({t=0,dt=.016,speed=0,action='idle',age=0,colors,married=false}={}){
    if(band)band.visible=married
    dt=clamp(dt,0,.065)
    const mix=started?1-Math.exp(-dt*11):1;started=true
    const gait=action==='walk'||action==='run' || action==='idle'&&speed>.15
    const running=action==='run'||gait&&speed>3.9
    stride+=((gait?1:0)-stride)*mix
    sprint+=((running?1:0)-sprint)*mix
    dance+=((action==='dance'?1:0)-dance)*mix
    bow+=((action==='bow'?1:0)-bow)*mix
    jump+=((action==='jump'?1:0)-jump)*mix
    glide+=((action==='glide'?1:0)-glide)*mix
    wave+=((action==='wave'?1:0)-wave)*mix
    hug+=((action==='embrace'?1:0)-hug)*mix
    const yaw=root.rotation.y
    const turn=previousYaw===null?0:yaw-previousYaw
    previousYaw=yaw
    sway+= (clamp(Math.atan2(sin(turn),cos(turn))*8,-1,1)-sway)*(1-Math.exp(-dt*4.5))
    phase+=dt*(5+clamp(speed,0,6)*1.2)*stride
    const beat=sin(phase),pass=cos(phase), breather=sin(t*1.87+offset)
    const footfall=.022*stride+.017*sprint
    const d=t*2.85, idle=1-clamp(stride+bow+wave+dance+glide+hug+jump)
    const lift=glide+.51*jump+.26*stride+.25*sprint
    const lean=bow*.63+.13*sprint+.12*hug+.26*glide+.11*jump+.013*breather
    hips.position.y=.86+footfall*(.22+cos(2*phase))+.006*breather-.015*bow+.033*dance*sin(d*2)
    hips.position.x=.018*idle*sin(t*.71+offset)+dance*.075*cos(d)+.023*pass*stride
    hips.rotation.set(0,.128*stride*beat+.34*dance*sin(d),.028*idle*sin(t*.76+offset)+.04*stride*pass)
    waist.rotation.set(lean*.53,-.115*stride*beat+.53*dance*sin(d-.22),.15*dance*sin(d+.11))
    chest.rotation.set(lean*.47,-.15*stride*beat+.2*dance*sin(d-.41)-.1*wave,.034*wave+.008*breather)
    head.rotation.set(.18*bow-.17*glide-.1*sprint+.048*dance*cos(d*2)+.019*breather,
      .22*idle*sin(t*.7+offset)+.15*stride*beat+.22*dance*sin(d+.67),.081*idle*sin(t*1.21+offset)-.13*dance*sin(d)+.07*wave)
    const blinkPhase=(t+offset)%(3.1+offset*.31)
    lids.scale.y=1-.92*Math.max(0,1-Math.abs(blinkPhase-.13)*11)-.08*bow
    tail.rotation.set(.128+.49*lift-.58*lean+.062*sin(t*2.3+offset),-.12*sway,.082*sin(t*1.9+offset)+.19*dance*cos(d-.4)+.065*stride*pass-.42*sway)
    tailEnd.rotation.set(.049+.125*lift+.087*sin(t*2.35+offset-.82),0,.085*sin(t*1.9+offset-.55)+.165*dance*cos(d-1.05)+.043*stride*beat-.28*sway)
    for(const {s,thigh,knee,foot,shoulder,elbow,hand,streamer,tip} of limbs){
      const shake=sin(t*1.64+offset+1.12*s)
      const riser=Math.max(0,pass*s), step=s*beat*stride
      const kneeBend=.034+stride*(.5+.48*sprint)*riser*riser+(.47+.25*s)*jump+.29*glide+.19*dance*(1+s*sin(d))
      const hipTilt=-step*(.415+.23*sprint)-.44*kneeBend-.23*jump+.35*glide-.1*dance*s*cos(d)
      thigh.rotation.set(hipTilt,s*.065,s*.045*dance)
      knee.rotation.x=kneeBend
      foot.rotation.x=-hipTilt-.52*kneeBend+.14*jump+.38*glide
      let x=.05+step*(.36+.14*sprint)-.026*shake
      let y=-s*.12,z=-s*(1.304-.03*shake-.081*stride)
      let ey=-s*(.28+stride*.32+sprint*.32),ez=0,hz=.12*s
      // Wave, bow, and dance are distinct mirrored arcs with wrist follow-through.
      if(s===-1){
        x+=wave*(-.25-x); y+=wave*(-.04-y)
        z+=wave*(-.36+.25*sin(8*t)-z); ey*=1-wave
        ez+=wave*s*1.11; hz+=wave*s*(.21+.53*sin(t*8-.52))
      }
      x+=dance*(-1.01-x+.34*cos(d+s*1.23))
      z+=dance*(s*(-.2+.67*sin(d+s*1.55))-z)
      ey+=dance*(-.5*s-.35*cos(d)-ey)
      ez+=dance*(s*.44+.21*sin(d))
      hz+=dance*s*(.33+.36*sin(d-.57))
      const flight=jump+glide
      x+=flight*(-1.14-x); y+=flight*(.235*s-y)
      z+=flight*(s*(.065+.055*shake)-z)
      ey+=flight*(-.046*s-ey); ez-=flight*.09*s
      x+=bow*(.08-x)+hug*(-.66-x)
      y+=bow*(-1.12*s-y)+hug*(-1.1*s-y)
      z+=bow*(-.54*s-z)+hug*(-.48*s-z)
      ey+=bow*(-1.34*s-ey)+hug*(-.83*s-ey)
      shoulder.rotation.set(x,y,z)
      elbow.rotation.set(0,ey,ez)
      hand.rotation.z=hz
      streamer.rotation.set(.19+.067*shake+.76*lift-.28*bow,0,s*(.08+.085*shake+.19*lift)+.26*dance*cos(d-.56)-.33*sway)
      tip.rotation.set(.19*sin(3*t+s)+.15*lift,0,.185*sin(2*t+s*1.5)+.19*dance*cos(d-1.62)-.29*sway)
    }
    shadow.visible=action!=='glide'&&action!=='jump'
    meshData.paint(colors,age)
  }
  function dispose(){meshData.geo.dispose();skeleton.dispose();root.removeFromParent()}
  update()
  return {root,update,dispose}
}
