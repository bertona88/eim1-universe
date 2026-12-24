// Invitations race over the water. Give each new dancer a fine golden wave as they join.
export function makeDanceRipple(T,scene){
 const m=new T.MeshBasicMaterial({color:0xffdc81,transparent:true,opacity:.78,side:T.DoubleSide,depthWrite:false,vertexColors:true})
 const geo=new T.RingGeometry(.955,1,52),colors=[]
 for(let i=0;i<geo.getAttribute('position').count;i++){
  const a=i/52*Math.PI*12
  colors.push(1,.74+.2*Math.cos(a),.8+.2*Math.sin(a))
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.rotateX(-Math.PI/2)
 const rings=new T.InstancedMesh(geo,m,18),mat=new T.Matrix4(),v=new T.Vector3()
 rings.frustumCulled=false;rings.visible=false
 scene.add(rings)
 return function(t,dancers,source){
  let j=0
  function mark(pos,at){
   const u=(t-at)/1.12
   if(u<0||u>=1)return
   const r=.33+1.4*u
   mat.makeScale(r,1,r)
   mat.setPosition(v.set(pos.x,pos.y+.032,pos.z))
   rings.setMatrixAt(j++,mat)
  }
  if(source)mark(source,source.at)
  for(const n of dancers)mark(n.pos,n.danceAt)
  rings.count=j;rings.visible=j>0
  if(j)rings.instanceMatrix.needsUpdate=true
 }
}
