import * as T from 'three'
import { STOPS } from './map.js'

const {sin,cos,sqrt,PI,atan2,abs,min,max,hypot}=Math, TAU=2*PI
function circle(x,y,z,r,a){ return [x+r*sin(a), y, z+r*cos(a)] }
function sum(p,v,s=1){return [p[0]+s*v[0],p[1]+s*v[1],p[2]+s*v[2]]}
function sub(p,q){return [p[0]-q[0],p[1]-q[1],p[2]-q[2]]}
function cross(p,q){return [p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]]}
function unit(p){const d=hypot(...p)||1;return p.map(n=>n/d)}
const tint=(c,k)=>((min(255,(c>>16)*k)<<16)|(min(255,(c>>8&255)*k)<<8)|min(255,(c&255)*k))
const spatial=`
uniform float clockTime,dusk,season,history;
uniform vec3 glowDir,traveler;
varying vec3 pos;
uniform sampler2D shadows;
uniform mat4 sunlight;
float shadeAt(vec3 p){
 vec3 uv=(sunlight*vec4(p,1.)).xyz*.5+.5;
 if(max(abs(uv.x-.5),abs(uv.y-.5))>.498)return 0.;
 vec2 a=vec2(.00039,.000137);
 vec2 b=vec2(-a.y,a.x);
 float d=uv.z-.00073;
 return .25*(step(texture2D(shadows,uv.xy+a).r,d)+step(texture2D(shadows,uv.xy-a).r,d)+
  step(texture2D(shadows,uv.xy+b).r,d)+step(texture2D(shadows,uv.xy-b).r,d));
}
float noise21(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
 vec2 a=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(noise21(a),noise21(a+vec2(1,0)),u.x),mix(noise21(a+vec2(0,1)),noise21(a+1.),u.x),u.y);
}
vec3 fogColor(){return mix(vec3(1.,.844,.677),vec3(.39,.385,.555),dusk);}
vec3 mist(vec3 surface,float k){return mix(surface,fogColor(),clamp(k,0.,1.));}`
const sceneryVert=`
uniform float clockTime;
attribute vec4 pigment;
varying vec4 paint;
varying vec3 pos;
void main(){
 pos=position;paint=pigment;
 if(paint.a>4.5 && paint.a<5.5)pos.xz+=vec2(.055,.032)*sin(clockTime*1.4+pos.x*.82+pos.z*.55+pos.y*.91);
 gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
}`
const sceneryFrag=spatial+`
varying vec4 paint;
void main(){
 vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
 vec3 ray=pos-cameraPosition;
 float d=length(ray),kind=paint.a;
 vec3 c=paint.rgb;
 if(kind>5.5){
   float tex=noise(pos.xz*1.5+pos.y*.17); 
   c+=.07*tex;
   if(history>=12.)c=mix(c,vec3(.69,.33,.15)+.15*tex,.48*smoothstep(.22,.62,tex));
   if(history>=24.)c=mix(c,vec3(.87,.914,.98),smoothstep(6.,17.,pos.y+tex*4.));
   c=mix(c,c*vec3(.37,.45,.65),dusk);
   float haze=smoothstep(29.,142.,d)*.76+exp(-max(pos.y,0.)*.175)*.45;
   c=mist(c,haze);
 }else{
   if(pos.y>.23 && d<9.){
     float occlude=smoothstep(.55,1.9,d);
     vec3 toPlayer=traveler+vec3(0.,1.,0.)-cameraPosition;
     float f=dot(ray,toPlayer)/dot(toPlayer,toPlayer);
     if(f<.93)occlude*=smoothstep(.58,1.34,length(ray-toPlayer*f));
     if(occlude<noise21(gl_FragCoord.xy))discard;
   }
   vec3 light=normalize(vec3(-.72,.92,.35));
   float diffuse=max(0.,dot(n,light));
   float k=.75+.095*n.y+.24*diffuse;
   if(kind>4.5){
     k=.98+.14*n.y;
     if(history>=1.)c=mix(c,vec3(1.,.51,.64),.25*step(c.g*1.12,c.r));
     if(history>=12.){
       float golden=noise(pos.xz*.78+pos.y*.91);
       c=mix(c,mix(vec3(.86,.194,.079),vec3(1.,.814,.126),smoothstep(.19,.85,golden)),.86);
     }
     c=mix(c,c.r>c.g*1.32?vec3(1.,.55,.27):vec3(.76,.55,.18),season*.47);
   }else if(kind>3.5){
     k=.80+.28*diffuse;
     float veins=noise(vec2(1.7*pos.x,29.*pos.z)+noise(pos.xz*2.7)*1.3);
     c*=.93+veins*.19;
     c*=1.-.065*noise(pos.xz*1.6);
   }else if(kind>2.5){
     float ridge=pow(1.-abs(dot(n,normalize(ray))),2.);
     k+=ridge*.35;
     c+=.13*vec3(1.,.87,.48)*pow(max(0.,dot(n,normalize(light-normalize(ray)))),8.);
   }
   if(kind>.5 && kind<2.5){
     c=mix(c*1.04,c*vec3(1.29,1.12,.98),dusk);
     if(kind>1.5){
        float nl=abs(dot(n,normalize(ray)));
        c*=.81+nl*.22;
        c+=vec3(.17,.18,.09)*nl*nl;
        c*=.94+.06*smoothstep(-1.,1.,sin(pos.y*94.));
     }
   }else{
     c=c*k*mix(vec3(1.03,1.,.974),vec3(.54,.56,.77),dusk);
     float shadow=shadeAt(pos+.032*n);
     c*=1.-shadow*mix(vec3(.23,.27,.15),vec3(.1,.14,.08),dusk);
     if(kind>4.5){
       c+=.072*(noise(pos.xz*4.2+pos.y*3.1)-.5);
       c+=vec3(.068,.045,.009)*smoothstep(.3,.75,noise(pos.xz*9.5+pos.y*11.3));
     }
     if(history>=24.){
       float snow=smoothstep(.15,.80,n.y+noise(pos.xz*1.8)*.21);
       if(kind>4.5)snow=max(snow,.66*smoothstep(-.86,.74,n.y));
       if(kind<.5||kind>4.5)c=mix(c,vec3(.91,.954,1.)*(1.-dusk*.25),snow*.95);
     }
     if(pos.y<.13)c*=.9+.10*smoothstep(-.07,.04,pos.y+.06);
     if(pos.y<.07 && kind>3.5){
       c*=1.-.095*(1.-smoothstep(3.,6.,length(pos.xz)));
       c*=1.-.19*(1.-smoothstep(.05,.6,length(pos.xz-traveler.xz)));
     }
   }
   c=mist(c,1.-exp(-.00032*d*d));
 }
 gl_FragColor=vec4(c,1.);
}`
const skyVert=`varying vec3 pos;
 void main(){pos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);gl_Position.z=gl_Position.w;}`
const skyFrag=spatial+`
void main(){
 vec3 r=normalize(pos-cameraPosition);float y=max(.0,r.y);
 vec3 c=mix(fogColor(),mix(vec3(.32,.68,.77),vec3(.075,.115,.25),dusk),smoothstep(.02,.84,y));
 float g=distance(r,glowDir);
 float moon=distance(r,normalize(vec3(.51,.44,-.92)));
 c+=vec3(.31,.18,.057)*exp(-g*2.7)*(1.-dusk);
 vec2 p=r.xz/(y+.1)*vec2(1.2,3.)+clockTime*.004;
 float cloud=(noise(p*.7)+noise(p*1.75)*.6+noise(p*3.8)*.21);
 c=mix(c,vec3(1.,.945,.84),smoothstep(.86,1.54,cloud)*.48*(1.-dusk));
 float stars=step(.994,noise21(floor(r.xz*340.)))*dusk*smoothstep(.16,.42,y);
 c+=vec3(stars*.52);
 if(history>=3.){
    vec2 k=r.xz*135.;
    float s=noise21(floor(k));
    vec2 q=abs(fract(k)-.5);
    float shape=(1.-smoothstep(.015,.3,length(q)))+.5*(1.-smoothstep(.01,.048,min(q.x,q.y)))*(1.-smoothstep(.16,.43,max(q.x,q.y)));
    vec3 shine=mix(vec3(.2,.82,1.),vec3(1.,.45,.65),fract(s*129.));
    c+=shine*step(.96,s)*shape*(.55+.45*sin(clockTime*2.+s*840.))*smoothstep(.16,.46,y);
 }
 c+=vec3(.3,.48,.62)*dusk*exp(-moon*9.);
 c=mix(c,vec3(1.,.986,.796),(1.-smoothstep(.053,.056,g))*(1.-dusk));
 c=mix(c,vec3(1.,.961,.79),(1.-smoothstep(.049,.051,moon))*dusk);
 gl_FragColor=vec4(c,1.);
}`
const lakeFrag=spatial+`
void main(){
 vec3 r=normalize(pos-cameraPosition);
 float d=distance(pos,cameraPosition);
 vec2 p=pos.xz;
 float t=clockTime;
 float w=noise(vec2(p.x*1.72,p.y*7.9)+vec2(-.21,.63)*t);
 float w2=noise(vec2(p.x*3.92,p.y*16.2)+vec2(.52,-1.)*t);
 float f=.56*w+.44*w2;
 float fresnel=pow(1.-abs(r.y),3.);
 float ridges=noise(r.xz*4.5+vec2(.25+f*.23,f*.12));
 vec3 base=mix(vec3(.095,.46,.48),vec3(.39,.73,.676),.32+f*.46+.22*noise(p*.26));
 vec3 c=mix(base,vec3(.99,.829,.605),fresnel*(.47+.47*ridges));
 float lit=pow(max(0.,dot(normalize(r.xz),normalize(glowDir.xz))),18.);
 float shine=smoothstep(.67,.87,f);
 c+=vec3(.55,.41,.19)*lit*(.24+shine*1.5);
 c+=vec3(.25,.26,.23)*smoothstep(.72,.85,f);
 float shadow=shadeAt(pos+vec3(w-.5,0.,w2-.5)*.24);
 c*=1.-shadow*vec3(.29,.2,.11);
 c*=mix(vec3(1.),vec3(.36,.44,.67),dusk);
 if(history>=6.){
   float river=sin(dot(vec2(1.25,1.53),p)+sin(p.x*.9+t*.52)*1.48+sin(p.y*.93-t*.64)*.86+t*.29+f*.42);
   float thread=smoothstep(.54,.87,river)*(1.-smoothstep(.89,.99,river));
   float sparkle=noise(p*.46+vec2(-.2,.23)*t);
   c+=mix(vec3(.02,.85,.66),vec3(1.,.63,.18),smoothstep(.38,.57,sparkle))*thread*sparkle*.96;
   c+=vec3(.05,.12,.17)*river;
 }
 float dr=length(p-traveler.xz);
 float ripple=sin(dr*21.-t*4.+w*.8);
 c+=vec3(.27,.29,.24)*smoothstep(.5,.96,ripple)*(1.-smoothstep(.06,1.35,dr))*(1.-smoothstep(.09,.6,abs(traveler.y+.15)));
 gl_FragColor=vec4(mist(c,1.-exp(-.00031*d*d)),1.);
}`

export function createWorld(scene,renderer){
 let state=2904
 const rand=()=>((state=(state*1664525+1013904223)>>>0)/4294967296),rng=(a,b)=>a+(b-a)*rand()
 const uniforms={history:{value:0},shadows:{value:null},sunlight:{value:new T.Matrix4()},dusk:{value:0},season:{value:0},clockTime:{value:0},glowDir:{value:new T.Vector3(-.54,.37,-1).normalize()},traveler:{value:new T.Vector3()}}
 const material=new T.ShaderMaterial({uniforms,vertexShader:sceneryVert,fragmentShader:sceneryFrag,side:T.DoubleSide})
 const sky=new T.Mesh(new T.SphereGeometry(160,28,18),new T.ShaderMaterial({uniforms,vertexShader:skyVert,fragmentShader:skyFrag,side:T.BackSide,depthWrite:false}))
 sky.renderOrder=10; sky.frustumCulled=false;scene.add(sky)
 const lake=new T.Mesh(new T.PlaneGeometry(305,305),new T.ShaderMaterial({uniforms,vertexShader:skyVert.replace('gl_Position.z=gl_Position.w;',''),fragmentShader:lakeFrag}))
 lake.rotation.x=-PI/2; lake.position.y=-.15; lake.renderOrder=3;scene.add(lake)
 scene.background=new T.Color(0xffdbac)
 scene.fog=new T.FogExp2(0xffd9ab,.021)
 const light=new T.DirectionalLight(0xffe6c6,1.88)
 light.position.set(-5.4,8,2.4)
 const fill=new T.HemisphereLight(0xfff4e3,0xd7b4af,1.99)
 const edge=new T.DirectionalLight(0xffdb9b,1.29)
 edge.position.set(-3,4,-8)
 scene.add(light,fill,edge)
 let positions=[],pigments=[]
 function v(p,c,s){
   positions.push(...p);pigments.push(c>>16,c>>8&255,c&255,s)
 }
 function tri(a,b,c,col,s=0){v(a,col,s);v(b,col,s);v(c,col,s)}
 function quad(a,b,c,d,col,s=0){tri(a,b,c,col,s);tri(a,c,d,col,s)}
 function flush(){
   if(!positions.length)return
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
   g.setAttribute('pigment',new T.Float32BufferAttribute(pigments.map((n,i)=>i%4===3?n:n/255),4))
   scene.add(new T.Mesh(g,material));positions=[];pigments=[]
 }
 function band(x,z,y,h,r,R,c,n=8,s=0,a0=0,cap=false){
   for(let i=0;i<n;++i){
     let a=a0+TAU*i/n,b=a+TAU/n
     let l=circle(x,y+h,z,R,a),m=circle(x,y+h,z,R,b)
     quad(circle(x,y,z,r,a),circle(x,y,z,r,b),m,l,c,s)
     if(cap)tri([x,y+h,z],l,m,c,s)
   }
 }
 function beam(p,q,r,c,s=0,R=r,n=5){
   let u=unit(sub(q,p)),a=unit(cross(u,abs(u[1])>.98?[0,0,1]:[0,1,0])),b=cross(u,a)
   let prev,prior
   for(let i=0;i<=n;++i){
     const theta=i*TAU/n,dir=sum(a.map(v=>v*cos(theta)),b,sin(theta)),m=sum(p,dir,r),l=sum(q,dir,R)
     if(i)quad(prev,prior,l,m,c,s)
     prev=m;prior=l
   }
 }
 function box(x,y,z,w,h,d,c,rot=0,s=0){
   const p=(u,v)=>[x+(u*w*cos(rot)+v*d*sin(rot))*.5,y-h*.5,z+(-u*w*sin(rot)+v*d*cos(rot))*.5]
   const pts=[p(-1,-1),p(1,-1),p(1,1),p(-1,1)]
   const upp=pts.map(pt=>sum(pt,[0,h,0]))
   quad(...upp,c,s);quad(...pts,c,s)
   for(let i=0;i<4;i++){const j=(i+1)%4;quad(pts[i],pts[j],upp[j],upp[i],c,s)}
 }
 const ico=new T.IcosahedronGeometry(1,0).attributes.position
 function clump(x,y,z,rx,ry,rz,c,s=0){
   for(let i=0;i<ico.count;i++)v([x+rx*ico.getX(i),y+ry*ico.getY(i),z+rz*ico.getZ(i)],c,s)
 }
 const bronze=0xf5c070,gold=0xffdb80, lacquer=0xb33928,shade=0x6a2a27,wood=0xb56942,tile=0x215157,jade=0x387875
 const glows=[],blockers=[]
 function lantern(x,y,z,r=.29){
   band(x,z,y-r*.94,r*.7,r*.65,r,0xf75227,10,2)
   band(x,z,y-r*.24,r*.78,r,r*.957,0xff733c,10,2)
   band(x,z,y+r*.54,r*.4,r*.96,r*.55,0xf25631,10,2)
   for(let i=0;i<5;i++){
     let a=TAU*i/5
     beam(circle(x,y-r*.95,z,r*.67,a),circle(x,y-r*.23,z,r*1.02,a),.009,0xbc422b,0,.009,3)
     beam(circle(x,y-r*.23,z,r*1.02,a),circle(x,y+r*.59,z,r*.96,a),.009,0xc34029,0,.009,3)
   }
   for(let j of [-1,1]){
     band(x,z,y+j*r*.94-r*.11,r*.22,r*.5,r*.5,shade,8,0,0,true)
     band(x,z,y+j*r*.89-r*.04,r*.08,r*.58,r*.58,gold,8,1)
   }
   band(x,z,y-r*1.95,r*.92,r*.115,r*.025,0xe33423,5)
   band(x,z,y-r*1.37,r*.22,r*.09,r*.12,gold,5,1)
   glows.push([x,y,z,r*7.6])
 }
 // Latticed bridges run along the six spokes and the hexagonal shoreline.
 const roads=[]
 const radius=s=>s.id?4.7:5.85
 function path(s,q,wide){
   const dx=q.x-s.x,dz=q.z-s.z,len=hypot(dx,dz),a=atan2(dx,dz),w=wide?2.45:1.55,
     start=sqrt(radius(s)**2-w*w)-.2,end=len-sqrt(radius(q)**2-w*w)+.2
   roads.push({x:s.x,z:s.z,fx:dx/len,fz:dz/len,len,w})
   function P(u,d,y){return [s.x+cos(a)*u+sin(a)*d,y,s.z-sin(a)*u+cos(a)*d]}
   let count=Math.ceil((end-start)/.335)
   const size=(end-start)/count
   const c1=rng(.92,1.08)
   for(let i=0;i<count;i++){
     let d=start+(i+.5)*size
     const m=P(0,d,-.067)
     box(...m,w*2,.115,size-.006,tint(wide?0xc58559:0xc08255,rng(.91,1.08)*c1),a,4)
     if(wide)for(const side of [-1,1])for(let n=0;n<3;n++){
       const u=(w-.54)*side,l=rng(.14,.37)
       quad(P(u,d,-.007),P(u-side*l,d+.04,-.007),P(u-side*l*.44,d+.008,-.007),P(u+side*.1,d-.01,-.007),0xa16042)
     }
   }
   for(const side of [-1,1]){
     const place=(u,d,y)=>P(u*side,d,y),bar=(u,y,W,H,c,s=0)=>box(...place(u,(start+end)/2,y),W,H,end-start,c,a,s)
     bar(w-.12,-.11,.29,.315,shade);bar(w-.12,.06,.33,.06,bronze,3)
     bar(w-.39,.003,.047,.015,bronze,3)
     bar(w-.51,.003,.024,.015,gold,3)
     bar(w-.12,.68,.155,.13,lacquer)
     bar(w-.12,.752,.164,.022,bronze,3)
     bar(w-.12,.31,.095,.086,0x92352a)
     const posts=wide?4:3
     for(let j=0;j<=posts;j++){
       const d=start+(end-start)*j/posts,m=place(w-.12,d,0)
       box(...place(w-.12,d,.43),.21,1,.21,lacquer,a)
       box(...place(w-.12,d,.82),.25,.075,.25,bronze,a,3)
       const pole=wide && (q.id===6 ? (j===1||j===3) : j===2) || (!wide && j===1)
       if(pole){
         const h=wide?3.11:2.63,dx=wide?.51:.43
         box(...place(w-.12,d,h/2),.118,h,.118,shade,a)
         box(...place(w-.12-dx*.4,d,h),dx*1.95,.11,.14,lacquer,a)
         box(...place(w-.12-dx*.4,d,h+.06),dx*1.96,.023,.14,gold,a,3)
         beam(place(w-.12,d,h-.37),place(w-.48,d,h),.045,bronze,3)
         const p=place(w-.12-dx,d,h-.57)
         beam(p,place(w-.12-dx,d,h),.015,shade,0,.015,3)
         lantern(...p,wide?.34:.24)
         clump(m[0],h+.14,m[2],.113,.16,.113,bronze,3)
       }else{
         band(m[0],m[2],.935,.19,.16,.025,bronze,5,3)
       }
       if(j<posts){
         for(let k=1;k<=3;++k)box(...place(w-.12,d+(k/4)*(end-start)/posts,.49),.07,.42,.077,0xd35939,a)
       }
     }
   }
   flush()
 }
 const ZERO=STOPS[0]
 for(let i=1;i<=6;++i){
   path(ZERO,STOPS[i],true);path(STOPS[i],STOPS[i%6+1],false)
 }
 function deck({x,z,id}){
   const r=id?4.7:5.85
   band(x,z,-.52,.47,r-.18,r,shade,48)
   band(x,z,-.095,.079,r+.04,r+.04,bronze,48,3)
   band(x,z,-.042,.031,r,r,wood,48,4,0,true)
   for(let i=-Math.floor(r/.38);i<=Math.floor(r/.38);++i){
     const u=min(r,i*.38+.187),v=max(-r,i*.38-.187),a=sqrt(r*r-u*u),b=sqrt(r*r-v*v)
     const c=tint(id?0xc28355:0xb76f44,rng(.95,1.09))
     quad([x-a,0,z+u],[x+a,0,z+u],[x+b,0,z+v],[x-b,0,z+v],c,4)
   }
   for(let j of [r-.2,r-.32,id?2.6:3.64,id?2.72:3.78,1.56,1.69])band(x,z,.01,0,j,j+.032,gold,48,3)
   // Lotus marquetry
   for(let j=0;j<12;j++){
     let a=j*PI/6
     const center=circle(x,.014,z,.19,a),l=circle(x,.014,z,.81,a-.225),m=circle(x,.014,z,.81,a+.225)
     quad(center,l,circle(x,.014,z,1.46,a),m,0x753a32)
     quad(circle(x,.015,z,.31,a),circle(x,.015,z,.81,a-.17),circle(x,.015,z,1.28,a),circle(x,.015,z,.81,a+.17),0xe8a04f,3)
     tri(center,circle(x,.018,z,.73,a-.088),circle(x,.018,z,1.31,a),0xffcf74,3)
   }
   for(let j=0;j<24;j++){
     const a=j*TAU/24
     const p=circle(x,.013,z,r-.55,a)
     quad(circle(...p,.12,a),circle(...p,.26,a+PI/2),circle(...p,.12,a+PI),circle(...p,.26,a+PI*1.5),bronze,3)
   }
 }
 // Eaves are tiled in individual courses along a catenary with uplifted corners.
 function roof(x,z,y,r,h,N=6,angle=PI/N,palette=tile,large=false){
   let count=large?18:10
   for(let i=0;i<N;i++){
     const a=angle+i*TAU/N
     const point=(u,t,off=0)=>{
       let left=circle(x,0,z,r,a),right=circle(x,0,z,r,a+TAU/N),corner=(2*u-1)**4
       const scale=(.08+.92*t)*(1+corner*t*t*.08)
       return [x+((1-u)*left[0]+u*right[0]-x)*scale,y+h*((1-t)**2+corner*(t**4)*.36)+off,z+((1-u)*left[2]+u*right[2]-z)*scale]
     }
     for(let j=0;j<count;j++){
       const u=j/count,v=(j+1)/count
       const color=tint(palette,rng(.89,1.3))
       for(let row=0;row<5;row++){
         const t=row/5,T=(row+1)/5,side=point(u,t),end=point(u,T)
         quad(side,point(v,t),point(v,T),end,color)
         const spoke=tint(j===0?bronze:jade,j===0?1:1.06)
         if(large || j===0 || j%2===0) {
           const l=j===0?.054:.026
           quad(point(u,t,l*1.1),point(u,T,l*1.1),point(u+.006,T),point(u+.006,t),spoke,3)
           quad(point(u,t,l*1.1),point(u,T,l*1.1),point(u-.006,T),point(u-.006,t),spoke,3)
         }
       }
       quad(point(u,1),point(v,1),point(v,1,-.19),point(u,1,-.19),jade)
       quad(point(u,1,-.185),point(v,1,-.185),point(v,1,-.245),point(u,1,-.245),bronze,3)
       quad(point(u,1,-.241),point(v,1,-.241),point(v,.52,-.41),point(u,.52,-.41),shade)
       const p=point(u,1,-.108)
       if(large)clump(...p,.054,.054,.054,gold,3)
     }
     for(let k=0;k<6;k++)beam(point(0,k/6,.03),point(0,(k+1)/6,.03),.057,bronze,3,.057,4)
     const tip=point(0,1,.04),top=sum(tip,[.15*sin(a),.25,.15*cos(a)])
     beam(tip,top,.09,gold,3,.024,5)
     clump(...top,.052,.091,.052,gold,3)
     if(large){
       const l=point(0,.965,-.81)
       beam(l,point(0,.965,0),.014,shade)
       lantern(...l,.285)
     }
   }
   band(x,z,y+h*.81,.24,r*.084,.11,bronze,10,3)
   clump(x,y+h+.13,z,.165,.22,.165,gold,3)
   band(x,z,y+h+.26,.38,.081,.002,bronze,6,3)
 }
 function column(x,z,h,r){
   band(x,z,0,h,r,r*.79,lacquer,10)
   band(x,z,0,.22,r*1.46,r*1.46,0x6a4440,10,0,0,true)
   band(x,z,.22,.16,r*1.45,r,bronze,10,3)
   band(x,z,h-.38,.35,r*.91,r*1.45,jade)
   for(const dy of [.59,h-.62,h-.47]){
     band(x,z,dy,.066,r*1.11,r*1.11,bronze,10,3)
   }
   blockers.push([x,z,.24+r])
 }
 function pavilion(x,z,r,h,central=false){
   const n=6
   for(let i=0;i<n;++i){
     let a=PI/6+i*PI/3
     let m=circle(x,0,z,r,a),l=circle(x,h,z,r,a),q=circle(x,h,z,r,a+TAU/n)
     column(m[0],m[2],h,central?.19:.133)
     beam(l,q,.19,lacquer,0,.19,4)
     beam(sum(l,[0,.14,0]),sum(q,[0,.14,0]),.084,bronze,3,.084,4)
     beam(sum(l,[0,-.165,0]),sum(q,[0,-.165,0]),.055,bronze,3,.055,4)
     for(const side of [0,1]){
       let p=side?l:q,dir=unit(side?sub(q,l):sub(l,q))
       for(let j=0;j<3;j++){
         const below=sum(p,[0,-.84+.19*j,0]),start=sum(below,dir,.44+j*.21)
         beam(below,start,.089,[lacquer,bronze,jade][j],0,.09,4)
         beam(start,sum(start,[0,.17,0]),.094,[jade,lacquer,bronze][j],0,.094,4)
       }
     }
     if(central){
       const center=sum(l,sub(q,l),.5)
       let v=unit(sub(q,l))
       for(let j=-5;j<=5;++j){
         let p=sum(center,v,j*.29)
         beam(sum(p,[0,-.13,0]),sum(p,[0,.13,0]),j===0?.105:.041,gold,3,.044,4)
       }
     }
   }
   roof(x,z,h+.24,r*1.32,central?1.86:1.5,6,PI/6,tile,central)
   if(central){
     band(x,z,h+.82,.72,2.44,2.44,lacquer,6,0,PI/6)
     band(x,z,h+1.32,.08,2.51,2.51,bronze,6,3,PI/6)
     for(let i=0;i<6;++i){
       const p=circle(x,0,z,2.46,PI/6+i*PI/3)
       band(p[0],p[2],h+.8,.84,.13,.14,bronze,6,3)
     }
     roof(x,z,h+1.62,3.54,1.94,6,PI/6,0x1f5555,true)
     // Cast bronze bell
     beam([x,h-.3,z],[x,h+.85,z],.05,shade)
     band(x,z,h-1.42,.22,.84,.675,bronze,28,3)
     band(x,z,h-1.2,.96,.671,.6,0xbb6a24,28,3)
     band(x,z,h-.24,.28,.6,.21,bronze,28,3)
     for(let i of [1.32,1.1,.94,.46,.36])band(x,z,h-i,.055,.713-i*.023,.715-i*.023,gold,28,3)
     for(let i=0;i<18;i++)clump(...circle(x,h-.69,z,.656,i*TAU/18),.058,.114,.058,gold,3)
     clump(x,h-1.57,z,.135,.27,.135,gold,3)
   }
 }
 deck(ZERO);pavilion(0,0,4.92,4.15,true);flush()
 function tree(x,z,size,pink=true,base=0,detail=true){
   const lean=rand()*TAU
   const root=[x,base,z],mid=circle(x,base+.34*size,z,size*.073,lean)
   beam(root,mid,size*.065,0x52342a,0,size*.038,7)
   const top=circle(...sum(mid,[0,.31*size,0]),size*.075,lean+1.79)
   beam(mid,top,size*.044,0x6d3e2d,0,size*.014,6)
   if(detail)blockers.push([x,z,.21+size*.06])
   const petals=pink?[0xf7948e,0xffb5aa,0xed8588,0xffcbc1,0xfab5a8]:[0x5d9867,0x2d765a,0x68a772,0x8dbd77,0x489478]
   for(let j=0;j<(detail?9:5);j++){
     const a=j*2.39+lean
     const p=j%2?mid:top,q=circle(...sum(p,[0,size*.13,0]),size*rng(.16,.29),a),u=circle(...sum(q,[0,rng(.02,.19)*size,0]),.084*size,a+.5)
     beam(p,q,size*.026,0x633f2c,0,size*.017,4)
     beam(q,u,size*.019,0x553832,0,.017,4)
     const c=petals[Math.floor(rand()*5)]
     clump(...u,size*.248,size*.116,size*.22,tint(c,.87),5)
     if(detail){
       for(let i=0;i<5;i++){
         let pt=circle(...sum(u,[0,size*rng(-.023,.113),0]),size*rng(.066,.226),a+i*1.26)
         const hue=tint(c,rng(.93,1.14))
         clump(...pt,size*rng(.081,.186),size*rng(.058,.125),size*rng(.087,.149),hue,5)
         if(pink)for(let k=0;k<8;++k){
           const f=circle(...sum(pt,[0,size*rng(.016,.09),0]),size*rng(.06,.172),k*1.42)
           let r=size*rng(.008,.025)
           tri(f,sum(f,[r,-r,.7*r]),sum(f,[r*1.25,r,.89*r]),k%3===0?0xf06879:0xffe6d6,5)
         }
       }
       if(j===1||j===6){
         const lower=sum(u,[0,-size*.29,0])
         beam(u,lower,.013,bronze)
         lantern(...lower,.24)
       }
     }
   }
 }
 function hoop(x,z){
   for(let i=0;i<54;++i){
     const a=TAU*i/54,b=a+TAU/54
     const p=(a,r)=>[x+r*cos(a),2.52+r*sin(a),z]
     for(let [dz,r,col] of [[0,.21,lacquer],[-.19,.04,bronze],[.19,.04,gold]]){
       beam(sum(p(a,2.77),[0,0,dz]),sum(p(b,2.77),[0,0,dz]),r,col,3,r,6)
     }
     if(i%3===0)clump(...p(a,3.01),.026,.04,.026,bronze,3)
   }
   for(let side of [-1,1]){
     box(x+side*2.67,1.03,z,.41,2.1,.49,0x943726)
     box(x+side*2.67,.31,z,.91,.62,.92,0x786057)
     blockers.push([x+side*2.67,z,.52])
     box(x+side*3.12,3.29,z,1.05,.12,.17,bronze)
     lantern(x+side*3.48,2.88,z,.29)
   }
 }
 function arch(x,z,rot,W,h,ornate=true){
   let p=(dx,y,dz=0)=>[x+dx*cos(rot)+dz*sin(rot),y,z+dz*cos(rot)-dx*sin(rot)]
   for(let j of [-1,1]){
     let m=p(j*W,0)
     column(m[0],m[2],h,.125)
     lantern(...p(j*W*.78,h-.77),.31)
     if(ornate){
       for(let k=0;k<5;k++){
         const pt=p(j*(W-.19),h-.27-k*.43)
         box(...pt,.21,.42,.04,[0xf1a544,0xeb6541,0xd94731,0xc63221,0x882631][k],rot)
       }
     }
   }
   box(...p(0,h),W*2.64,.24,.31,lacquer,rot)
   box(...p(0,h+.153),W*2.8,.094,.36,gold,rot,3)
   box(...p(0,h+.24),W*2.92,.17,.43,jade,rot)
   for(let i=0;i<20;i++){
     let u=i/10-1
     const R=t=>p(W*t*1.53,h+.33+.46*t**6)
     beam(R(u),R(u+.1),.115,tile,0,.115,4)
     beam(sum(R(u),[0,.13,0]),sum(R(u+.1),[0,.13,0]),.042,bronze,3,.042,4)
   }
 }
 for(const s of STOPS.slice(1)){
   let {id,x,z}=s, rot=atan2(x,z)
   const local=(u,d,y=0)=>[x+u*cos(rot)+d*sin(rot),y,z-u*sin(rot)+d*cos(rot)]
   deck(s)
   for(let j of [-1,1]){
     let p=local(j*2.9,3.46)
     box(p[0],.46,p[2],.27,.92,.27,shade,rot)
     lantern(...sum(p,[0,1.12,0]),.29)
   }
   if(id===1){
     let p=local(-1.6,2.01)
     tree(p[0],p[2],6.65,true)
     p=local(1.75,2)
     arch(p[0],p[2],rot,1.4,3.35)
     for(let j=-1;j<=1;j++){
       for(let k=0;k<=9;k++){
         let ribbon=(u,v)=>[p[0]+u*cos(rot)+sin(v*.68)*.22*sin(rot),3.12-v*.218,p[2]-u*sin(rot)+sin(v*.68)*.22*cos(rot)]
         quad(ribbon(j*.48-.169,k),ribbon(j*.48+.169,k),ribbon(j*.48+.169,k+1),ribbon(j*.48-.169,k+1),[0xd53b43,0xfba049,0x56b8b2][j+1],5)
       }
     }
   }
   if(id===2||id===4){
     pavilion(x,z,3.75,3.29)
     let p=local(0,2.05)
     box(p[0],.72,p[2],2.42,.12,1.23,shade,rot)
     box(p[0],.64,p[2],2.41,.03,1.22,bronze,rot,3)
     for(const j of [-1,1])for(const k of [-1,1]){
       let m=local(j*1.05,2.05+k*.44)
       box(m[0],.32,m[2],.14,.64,.14,lacquer,rot)
     }
     blockers.push([p[0],p[2],.86])
     if(id===2){
       box(p[0],.788,p[2],1.53,.014,.85,0xf4cb97,rot)
       for(let i=0;i<9;i++){
         let m=local(-.63+i*.14,2.1,.8)
         box(...m,.039,.013,rng(.16,.6),0x6a4839,rot)
       }
       for(let j of [-1,1])beam(local(j*.78,1.56,.84),local(j*.78,2.54,.84),.065,0xfadca5)
     }else{
       clump(p[0],1,p[2],.32,.24,.32,0xc05736,3)
       clump(p[0],1.26,p[2],.1,.073,.1,gold,3)
       beam(local(.18,2,1.04),local(.52,2,1.24),.135,0xcc6c3e,0,.049)
       for(let j of [-1,1])for(let n of [-1,1]){
         let m=local(j*.81,2.06+n*.26)
         band(m[0],m[2],.78,.16,.075,.119,0xd4e7df)
         band(m[0],m[2],.922,.018,.116,.116,bronze,8,3,0,true)
       }
     }
   }
   if(id===3)hoop(x,z-1.42)
   if(id===5){
     arch(x,z,rot,2.79,3.74,false)
     for(let i=0;i<5;++i){
       const end=[x+rng(-6,6),rng(6,11),z+rng(4,10)]
       beam(local(i%2?2.79:-2.79,0,2.64),end,.011,0xa8754a,0,.011,3)
       const a=rand()-.5
       const top=sum(end,[.36,.77,.24]),bot=sum(end,[-.54,-1.34,-.42]),l=sum(end,[-.97,.26,a]),m=sum(end,[.97,-.26,-a])
       tri(top,l,bot,[jade,lacquer,0xff9659][i%3]);tri(top,m,bot,0xffcd6c)
       beam(l,m,.022,0xd4915f)
       beam(top,bot,.022,0xd4915f)
       for(let j=0;j<7;j++){
         let q=k=>sum(bot,[k*.22,-k*.36,sin(k*1.47)*.33])
         beam(q(j),q(j+1),.05,j%2?0xd43526:gold,5,.046,3)
       }
     }
   }
   if(id===6){
     arch(x,z+2,0,2.91,4.14)
     for(let i=0;i<11;++i){
       let u=-1+i/5
       let p=j=>[x+j*2.83,3.93+.37*j*j,z+2.01]
       if(i)beam(p(u),p(u-.2),.016,shade)
       if(i%2!==0)lantern(...sum(p(u),[0,-.55-.18*cos(i),0]),.28)
     }
   }
   flush()
 }
 // Terraced karst ranges. Width, bent silhouettes and streaks differ across every rock face.
 function mountain(x,z,r,h,lean,c){
   const count=21,amp=rng(.62,.95),aoff=rand(),data=Array.from({length:count},()=>rng(.87,1.12))
   function point(i,j){
     const a=TAU*i/count,t=j/13
     const base=Math.pow(1-Math.pow(t,3.1),.46)*(.66+.36*Math.pow(1-t,4))
     const p=circle(x-r*lean*t,h*t-1.05,z+sin(t*3)*r*.09,r*base*data[i%count]*(1+.07*sin(8*t+aoff+i)),a)
     p[2]=z+(p[2]-z)*amp
     p[1]+=t*(1-t)*sin(i*.67)*h*.07
     return p
   }
   for(let i=0;i<count;i++){
     let angle=TAU*i/count
     let tintBase=.94+sin(angle+.16)*-.12+rng(-.032,.032)
     for(let j=0;j<13;j++){
       let a=point(i,j),b=point(i+1,j),d=point(i,j+1),m=point(i+1,j+1)
       let tint2=tintBase+.03*cos(j*.8)
       const bottom=tint(j>=11?0x599a86:c,tint2),top=tint(j>=10?0x609989:c,tint2+.037)
       v(a,bottom,6);v(b,bottom,6);v(m,top,6)
       v(a,bottom,6);v(m,top,6);v(d,top,6)
     }
   }
   if(h<26)for(let i=0;i<6;i++){
     let p=point(Math.floor(rand()*count),10+Math.floor(rand()*3)),d=rng(.4,1.25)
     let m=sum(p,[-d,d*2.2,.03])
     beam(p,m,d*.119,0x2e524b,6,d*.041,4)
     clump(...m,d*1.4,d*.54,d*1.12,0x40775c,6)
   }
 }
 for(let layer=0;layer<3;layer++){
   const count=[22,17,14][layer]
   for(let i=0;i<count;i++){
     const a=TAU*(i+rng(-.24,.24))/count
     let [x,,z]=circle(0,0,0,[100,70,50][layer]+rng(-4,5),a)
     let h=[rng(26,56),rng(10,36),rng(4,16)][layer]
     if(z<0&&abs(x)<12)h*=.57
     mountain(x,z,[rng(19,36),rng(11,21),rng(7,15)][layer],h,rng(-.26,.26),[0x779da3,0x468f94,0x4e938a][layer])
     if(i%5===4)flush()
   }
   flush()
 }
 for(let i=0;i<23;i++){
   let a=TAU*(i+.33)/23
   let [x,,z]=circle(0,0,0,rng(40,44),a)
   clump(x,-1.4,z,9.5,rng(2,3.8),8,0x6e9a69)
   tree(x,z,rng(3.2,7.1),i%4===0,.22,false)
   if(i%7===1){
     let y=1.34
     for(let n=0;n<4;n++){
       band(x,z,y,2.48,2.82-n*.42,2.69-n*.42,0x913626,6)
       roof(x,z,y+2.1,4.6-.61*n,1.94)
       y+=2.63
     }
   }
   flush()
 }
 function onLand(x,z,extend=0){
   if(hypot(x-7,z-10)<=3.9+extend)return true
   for(const s of STOPS) if((s.x-x)**2+(s.z-z)**2<=(radius(s)+extend)**2) return true
   for(const {x:u,z:v,fx,fz,len,w} of roads){
     let dx=x-u,dz=z-v,k=dx*fx+dz*fz
     if(k>=0&&k<len&&abs(dx*fz-dz*fx)<=w+extend)return true
   }
   return false
 }
 function pad(x,z,r,flower){
   let a=rand()*6.28
   for(let j=0;j<7;j++){
     let p=circle(x,-.108,z,r,j*.79+a),q=circle(x,-.108,z,r,j*.79+.79+a)
     tri(p,q,[x,-.128,z],j%2?0x5c9465:0x72a964)
   }
   if(!flower)return
   for(let j=0;j<8;j++){
     let p=circle(x,.04,z,r*.32,j*.79+a),q=circle(x,.04,z,r*.32,j*.79+.79+a)
     quad([x,-.111,z],p,circle(x,.14,z,r*.41,j*.79+.4+a),q,j%2?0xf9aec3:0xffe6dc,1)
   }
   clump(x,.036,z,.062,.047,.061,gold,1)
 }
 function outcrop(x,z,size,pink,detail){
   for(let j=0;j<7;++j){
     let m=circle(x,.04,z,j===0?0:size*rng(.16,.29),j*1.17)
     const r=size*rng(.08,.26)
     clump(...m,r,r*.44,r*.9,j%2?0x666653:0x417469)
     clump(...sum(m,[0,r*.31,0]),r*.92,r*.29,r*.86,j%2?0x67935c:0x7ca561)
     for(let k=0;k<8;++k){
       const f=circle(...m,r*.88,k*.765)
       let v=circle(...sum(f,[0,rng(.24,.79),0]),.21,k*.765)
       tri(f,v,sum(f,[.13,0,.03]),k%2?0xa9bf58:0x437857,5)
     }
   }
   tree(x,z,size,pink,.41,detail)
   if(detail)for(let k=0;k<16;k++){
     let [u,,v]=circle(x,0,z,size*rng(.17,.61),rand()*6.28)
     if(!onLand(u,v,.33))pad(u,v,rng(.15,.55),rand()>.63)
   }
   flush()
 }
 for(let side of [-1,1]){
   if(side<0)outcrop(side*5.49,11.39,5.33,true,true)
   if(side<0)outcrop(side*7.63,6.12,side===-1?6.35:5.54,true,true)
   outcrop(side*10,-.1,5.25,false,true)
   outcrop(side*10,-12.27,5.61,true,true)
   outcrop(side*5,-17.65,4.91,false,true)
 }
 for(let j=0;j<16;++j){
   let [x,,z]=circle(0,0,0,rng(24.8,29.52),j*TAU/16+.108)
   // Leave a clear approach to the agent-built islands.
   pad(x,z,rng(.35,.52),true)
 }
 for(let j=0;j<450;++j){
   let [x,,z]=circle(0,0,0,rng(6,25),rand()*TAU)
   if(!onLand(x,z,.49))pad(x,z,rng(.14,.37),rand()<.13)
 }
 flush()

 // Bake sunlight once into a fixed orthographic depth texture. Rebuild only if the GPU context resets.
 const lightCamera=new T.OrthographicCamera(-39,39,39,-39,.1,142)
 lightCamera.position.set(-48,64,26)
 lightCamera.lookAt(0,0,0)
 lightCamera.updateMatrixWorld()
 uniforms.sunlight.value.multiplyMatrices(lightCamera.projectionMatrix,lightCamera.matrixWorldInverse)
 const size=renderer.getPixelRatio()<=1.2?1536:2048
 const sheet=new T.WebGLRenderTarget(size,size,{depthTexture:new T.DepthTexture(size,size,T.UnsignedShortType)})
 const bake=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
 scene.overrideMaterial=bake
 sky.visible=lake.visible=false
 const orig=renderer.getRenderTarget()
 renderer.setRenderTarget(sheet)
 renderer.render(scene,lightCamera)
 renderer.setRenderTarget(orig)
 sky.visible=lake.visible=true
 scene.overrideMaterial=null
 bake.dispose()
 uniforms.shadows.value=sheet.depthTexture
 // Each lifetime leaves garlands along the outer promenades.
 const garlandStart=glows.length
 for(let i=1;i<=6;++i){
   const a=STOPS[i],b=STOPS[i%6+1]
   function point(u,h=0){
     return [a.x*(1-u)+b.x*u,4.52-.75*sin(u*PI)+h,a.z*(1-u)+b.z*u]
   }
   for(let j=0;j<20;j++){
     const u=j/20
     if(j%2===1){
       beam(point(u),point(u,-.28),.012,shade,0,.012,3)
       lantern(...point(u,-.52),.216)
     }
     beam(point(u),point(u+.05),.019,bronze,0,.02,3)
   }
   const v=unit([a.x,0,a.z])
   const post=sum(point(0),v,3.83)
   if(i===3)post[0]+=3.09 // frame the moon gate rather than bisecting its silhouette
   beam(post,sum(post,[0,-4.53,0]),.084,lacquer,0,.13)
   beam(post,point(0),.026,shade)
   clump(...sum(post,[0,.09,0]),.14,.18,.14,gold,3)
 }
 flush()
 const garlands=scene.children[scene.children.length-1]
 garlands.visible=false
 // One batched pass for lantern halos, windborne petals, floating lights and the festival.
 const sprites=[],att=[]
 for(let [x,y,z,sz] of glows){sprites.push(x,y,z);att.push(sz,att.length>=garlandStart*3?-1:0,rand())}
 for(let i=0;i<620;i++){
   let x=rng(-29,29),z=rng(-29,29)
   sprites.push(x,rng(0,9),z)
   att.push(rng(.046,.124),rand()>.54?1:2,rand())
 }
 for(let i=0;i<170;i++){
   let [x,,z]=circle(0,0,0,rng(4,28),rand()*TAU)
   sprites.push(x,rng(0,17),z)
   att.push(rng(.47,1.22),3,rand())
 }
 const firstPetals=att.length/3
 for(let i=0;i<890;++i){
   sprites.push(rng(-26,26),rng(0,9),rng(-26,26));att.push(rng(.046,.11),1,rand())
 }
 const firstStars=att.length/3
 for(let i=0;i<730;++i){
   sprites.push(rng(-33,33),rng(.65,13),rng(-33,33));att.push(rng(.093,.31),4,rand())
 }
 const firstSnow=att.length/3
 for(let i=0;i<2950;++i){
   sprites.push(rng(-30,30),rng(0,9),rng(-30,30));att.push(rng(.023,.077),5,rand())
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(sprites,3))
 geo.setAttribute('extra',new T.Float32BufferAttribute(att,3))
 const stars={...uniforms,scale:{value:1},activity:{value:0},festival:{value:0}}
 const pointMat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:stars,
   vertexShader:`
    uniform float clockTime,scale,dusk,activity,festival,history;
    attribute vec3 extra;
    varying float alpha,kind,seed;
    void main(){
      vec3 v=position;
      float t=clockTime;
      kind=extra.y;seed=extra.z;
      float size=extra.x;
      if(kind<.5){
        alpha=kind<-.5&&history<1.?0.:(.78+.12*sin(2.2*t+seed*37.));
      }else if(kind<1.5){
        v.x+=1.2*sin(t*.4+seed*32.)+cos(t*.16+position.y);
        v.z+=1.65*sin(t*.62+position.x);
        v.y=mod(v.y-t*(.46+.33*seed),9.);
        alpha=.73*(1.-smoothstep(6.6,8.85,v.y))*smoothstep(.0,.32,v.y);
      }else if(kind<2.5){
        v.y=.28+v.y*.34+.21*sin(seed*22.+t);
        v.x+=sin(v.z+t*.43);v.z+=cos(v.x+t*.7);
        alpha=(.5+.49*sin(1.43*t+v.z))*(.48+.38*dusk+.34*activity);
        size*=2.;
      }else if(kind>4.5){
        v.x+=.6*sin(.4*t+v.z)+.6*seed*cos(.54*t+v.y);
        v.y=mod(v.y-t*(.65+.48*seed),9.);
        alpha=.74*(1.-smoothstep(7.,8.96,v.y))*smoothstep(-.1,.52,v.y);
      }else if(kind>3.5){
        v.x+=.47*sin(v.y*.66+t*.38);
        v.y+=.36*cos(t*.62+v.z);
        alpha=.58+.42*sin(seed*22.+t*1.51);
      }else{
        v.y=mod(v.y+t*(.56+.27*seed),18.);
        v.x+=2.*sin(v.y*.29+t*.2+v.z);
        v.z+=2.*sin(v.y*.18+v.x);
        alpha=(1.-smoothstep(14.,18.,v.y))*smoothstep(0.,2.,v.y);
        alpha*=smoothstep(seed-.02,seed+.02,.13+activity*.32+festival*.6);
      }
      vec4 mv=viewMatrix*vec4(v,1.);
      if(kind<.5)mv.z+=size*.15; gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(size*scale/max(.1,-mv.z),1.,380.);
      alpha*=smoothstep(.66,2.,-mv.z)*(1.-smoothstep(24.,53.,-mv.z));
    }
   `,
   fragmentShader:`
    uniform float clockTime,history;
    varying float alpha,kind,seed;
    void main(){
     vec2 uv=gl_PointCoord*2.-1.;float r=length(uv);
     if(r>1.||alpha<.012)discard;
     if(kind<.5){
       gl_FragColor=vec4(1.,.51,.15,alpha*.52*pow(1.-r,2.22));
     }else if(kind<1.5){
       float a=seed*70.+clockTime*.8;
       vec2 p=mat2(cos(a),-sin(a),sin(a),cos(a))*uv;
       float d=length(vec2(p.x*1.57,p.y));
       vec3 flake=history>=12.?vec3(1.,.4+seed*.47,.11):vec3(1.,.7+seed*.24,.78);
       gl_FragColor=vec4(flake,alpha*(1.-smoothstep(.67,1.,d)));
     }else if(kind<2.5){
       gl_FragColor=vec4(1.,.91,.54,alpha*(1.-r));
     }else if(kind>4.5){
       gl_FragColor=vec4(.902,.974,1.,alpha*(1.-smoothstep(.33,1.,r)));
     }else if(kind>3.5){
       float star=1.-smoothstep(.046,.183,abs(uv.x*uv.y));
       vec3 tint=mix(vec3(.42,.93,1.),vec3(1.,.51,.86),smoothstep(.39,.61,seed));
       gl_FragColor=vec4(tint+.37*(1.-r),alpha*star*(1.-r));
     }else{
       vec2 p=abs(vec2(uv.x*1.38,uv.y));
       float box=max(p.x+.14*uv.y,p.y);
       gl_FragColor=vec4(1.,.47+.4*smoothstep(-.32,.37,uv.y),.16,alpha*max(.48*(1.-r),1.-smoothstep(.48,.53,box)));
     }
    }`
 })
 const lights=new T.Points(geo,pointMat);lights.frustumCulled=false;lights.renderOrder=5;scene.add(lights)
 const buf=new T.Vector2()
 let sunset=0
 return {
   height(x,z){return onLand(x,z)?0:-.15},
   collide(x,z){
     for(const [u,v,r] of blockers){
       const dx=x-u,dz=z-v,d2=dx*dx+dz*dz
       if(d2>=r*r)continue
       const f=r/(sqrt(d2)||1)
       x=u+(d2?dx*f:r);z=v+dz*f
     }
     return [x,z]
   },
   update({t,dt,camera,player,years=0,hours=0,completed=[],finishing=false}){
     uniforms.clockTime.value=t
     uniforms.history.value=hours
     garlands.visible=hours>=1
     geo.setDrawRange(0,hours>=24?att.length/3:hours>=3?firstSnow:hours>=1?firstStars:firstPetals)
     uniforms.traveler.value.copy(player)
     const twilight=.5-.5*cos(years*PI*.52)
     const night=finishing ? .99 : hours>=3 ? .25+twilight*.62 : twilight*.79
     sunset+=(night-sunset)*(1-Math.exp(-dt*.82))
     uniforms.dusk.value=sunset
     uniforms.season.value=.5-.5*cos(years*TAU)
     light.intensity=1.88-sunset*.99
     fill.intensity=1.99-sunset*.43
     fill.color.setRGB(1.-sunset*.49,.92-sunset*.4,.79+sunset*.19)
     edge.intensity=1.29+sunset*.52
     scene.fog.color.setRGB(1.-sunset*.61,.844-sunset*.46,.677-sunset*.12,T.SRGBColorSpace)
     stars.scale.value=renderer.getDrawingBufferSize(buf).y*camera.projectionMatrix.elements[5]*.5
     stars.activity.value=min(1.,(completed?.length||0)/8+hours*.42)
     stars.festival.value+=((finishing?1:0)-stars.festival.value)*(1-Math.exp(-dt*1.6))
     sky.position.copy(camera.position)
   }
 }
}
