// The three music/ambience stems and individual cues are rendered Sound clips.
export function createMixer(){
  let on=false,party=false,ctx,bus,fadeTimer
  const files={},playing={},queued=new Map(),last={}
  const get=(name)=>files[name]??=(fetch('/'+name+'.mp3').then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)))
  const gains={lake:.56,dance:.52,path:.22,step:.66,water:.7,gift:.46,chime:.68,bell:.55}
  function volume(name){
    if(name==='lake')return party?.25:gains.lake
    if(name==='dance')return party?gains.dance:0
    if(name==='path')return party?0:gains.path
    return gains[name]
  }
  async function play(name,loop=false){
    try{
      const data=await get(name)
      if(!on||document.hidden||loop&&playing[name])return
      const source=ctx.createBufferSource(), gain=ctx.createGain()
      source.buffer=data;source.loop=loop;source.connect(gain);gain.connect(bus)
      gain.gain.value=loop?0:volume(name)
      if(loop){playing[name]={source,gain};gain.gain.setTargetAtTime(volume(name),ctx.currentTime,.25)}
      source.start()
      source.onended=()=>{source.disconnect();gain.disconnect()}
    }catch{}
  }
  function loops(){
    if(!on||document.hidden)return
    for(const name of ['lake','path','dance']){
      if(!playing[name])play(name,true)
      else playing[name].gain.gain.setTargetAtTime(volume(name),ctx.currentTime,.29)
    }
  }
  document.addEventListener('visibilitychange',()=>{
    if(!ctx||!on)return
    if(document.hidden)ctx.suspend().catch(()=>{})
    else ctx.resume().then(loops).catch(()=>{})
  })
  return function sound(name){
    if(name==='off'){
      on=false
      if(ctx){bus.gain.setTargetAtTime(0,ctx.currentTime,.03);clearTimeout(fadeTimer);fadeTimer=setTimeout(()=>{if(!on)ctx.suspend().catch(()=>{})},130)}
      return
    }
    if(name==='on'){
      if(!window.AudioContext)return
      if(!ctx){ctx=new AudioContext();bus=ctx.createGain();bus.connect(ctx.destination)}
      on=true;ctx.resume().catch(()=>{});bus.gain.setTargetAtTime(1,ctx.currentTime,.04)
      for(const s of ['chime','bell','step','gift','water'])get(s).catch(()=>{})
      loops();return
    }
    if(['ambient','festival','dance'].includes(name)){party=name!=='ambient';loops();if(name==='festival')play('bell');return}
    if(!on||!Object.hasOwn(gains,name)||ctx.currentTime-(last[name]??-10)<.12)return
    last[name]=ctx.currentTime;play(name)
  }
}
