import * as THREE from 'three'
import {createWorld} from './world.js'
import {createPerson} from './people.js'
import {startGame} from './game.js'
import {createMixer} from './sound.js'
import {createRaft} from './moonRaft.js'
import {createKoi} from './koi.js'
import {visit} from './visitors.js'

const canvas=document.getElementById('view'),veil=document.getElementById('veil')
function errorScreen(message){
  veil.classList.remove('hide');veil.querySelector('small').textContent=message
  if(!veil.querySelector('button')){
    const button=document.createElement('button');button.textContent='Try again';button.onclick=()=>location.reload();veil.append(button)
  }
}
function begin(){
  const quality=matchMedia('(pointer:coarse)').matches||navigator.hardwareConcurrency<=4?0:1
  const context=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'})
  if(!context){errorScreen('This game needs WebGL 2. Open it in a browser with hardware acceleration enabled.');return}
  const renderer=new THREE.WebGLRenderer({canvas,context,alpha:false,antialias:true}),scene=new THREE.Scene()
  const camera=new THREE.PerspectiveCamera(54,innerWidth/innerHeight,.07,380)
  let scale=1
  function resize(){
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(quality?1.8:1.55,devicePixelRatio,Math.sqrt((quality?2800000:1250000)/(innerWidth*innerHeight)))*scale)
    renderer.setSize(innerWidth,innerHeight,false)
  }
  resize();addEventListener('resize',resize)
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();errorScreen('The lake lost its graphics connection. Reload to continue.')})
  canvas.addEventListener('webglcontextrestored',()=>location.reload())
  const world=createWorld(scene,renderer),sound=createMixer()
  const game=startGame({THREE,scene,renderer,camera,world,createPerson,quality,sound}), visitors=visit({game,scene,camera,THREE,createPerson})
  const raft=createRaft({THREE,scene,quality}),koi=createKoi({THREE,scene,quality})
  let last=0,t=0,start=0,samples=0
  function tick(time){
    if(document.hidden){last=0;requestAnimationFrame(tick);return}
    const dt=last?Math.min(.05,(time-last)/1000):.016;last=time;t+=dt
    try{
      game.tick(t,dt);visitors(t,dt)
      const frame={t,dt,lake:game.lake(),active:game.party()}
      raft(frame);koi(frame)
      renderer.render(scene,camera)
    }catch(e){console.error(e);errorScreen('The lake could not finish loading. Please reload to continue.');return}
    if(t<.03)veil.classList.add('hide')
    if(!start)start=time
    if(++samples===110){
      const fps=samples*1000/(time-start)
      if(fps<28&&scale>.66){scale=Math.max(.65,scale-.14);resize()}
      if(fps>54&&scale<1){scale=Math.min(1,scale+.04);resize()}
      start=time;samples=0
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
try{begin()}catch(e){console.error(e);errorScreen('Couldn’t open the lake. Please reload to continue.')}
