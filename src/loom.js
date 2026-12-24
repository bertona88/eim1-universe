import {ico} from './river.js'

// The phrase is the pattern. Each of the 64 verses can be reconstructed
// from the three dyes saved on the traveler, without a second copy of the text.
const silk=[
  {part:'Robe',words:[
    ['The river','#13746e','jade'],['A lantern','#b53627','vermilion'],
    ['The moon','#494581','indigo'],['The wind','#56823d','leaf green']
  ]},
  {part:'Lining',words:[
    ['carries','#7cba9a','sea glass'],['holds','#e5b3cd','orchid'],
    ['keeps','#efbb66','honey'],['hides','#b4cfe4','mist blue']
  ]},
  {part:'Sash',words:[
    ['my wish','#db4a37','coral'],['your name','#eac44c','gold'],
    ['our song','#955695','plum'],['the dawn','#ff966f','peach']
  ]}
]
const preview=`<svg viewBox="0 0 132 140" aria-hidden="true" fill="none" stroke="#f8ce81" stroke-width="1.25" stroke-linejoin="round">
 <defs>
  <linearGradient id="silkfold">
   <stop stop-color="#000" stop-opacity=".24"/><stop offset=".22" stop-color="#fff" stop-opacity=".13"/>
   <stop offset=".47" stop-color="#fff" stop-opacity="0"/><stop offset=".64" stop-color="#000" stop-opacity=".12"/>
   <stop offset="1" stop-color="#fff" stop-opacity=".16"/>
  </linearGradient>
  <path id="fullrobe" d="M56 12 35 19 5 64 25 86 43 50 42 70Q39 105 27 123Q67 143 105 123Q93 105 90 70L89 50 107 86 127 64 97 19 76 12Q66 20 56 12Z"/>
 </defs>
 <path d="M66 4v7M38 17l28-7 28 7H38"/>
 <use href="#fullrobe" fill="var(--dyerobe)"/>
 <path fill="var(--dyelining)" d="M55 12 66 29l11-17 7 3-32 44-6-4 16-21-14-19ZM5 64l20 22 5-10L10 56ZM127 64l-20 22-5-10 20-20ZM45 55l-3 15 24 52 24-52-3-15-21 45Z"/>
 <path fill="var(--dyesash)" d="M43 56Q66 59 89 56l1 14Q66 73 42 70ZM72 68q12 18 11 42l10-6q-5-23-21-36ZM10 56l20 20 3-6-19-20ZM122 56l-20 20-3-6 19-20Z"/>
 <path d="M45 62q21 3 43 0M31 115q35 16 70 0M54 93q-6-9-9-9 1 11 10 18M78 93q6-9 9-9-1 11-10 18"/>
 <path fill="#fbe39c" d="m66 56 7 7-7 7-7-7Z"/>
 <use href="#fullrobe" fill="url(#silkfold)"/>
</svg>`
const style=`<style>
 #loom .try{display:flex;align-items:center;justify-content:center;gap:8%;margin:12px 0;background:radial-gradient(closest-side,#e382461a,transparent)}
 #loom .try svg{width:34%;max-height:132px}
 #loom .try use,#loom .try path{transition:fill .26s}
 #loom .try output{min-width:5.7em;font:italic 1.33rem/1.26 var(--type);color:#ffe3af}
 #loom .band{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin:2px 0 9px}
 #loom .label{display:flex;align-items:center;gap:9px;color:var(--honey);font:500 .875rem var(--sans)}
 #loom .label:after{content:'';flex:1;background:#e7ad624d;height:1px}
 #ui #loom .band button{display:flex;flex-direction:column;gap:6px;min-height:53px;margin:1px 0;padding:6px 1px;font:.9375rem/1.06 var(--type)}
 #ui #loom .band button[aria-pressed=true]{border-color:#ffdc95;background:#ffe5a715;color:#fff4d8}
 #loom .band i{display:flex;height:13px;width:78%;border:1px solid #fff4;align-items:center;justify-content:center;box-shadow:inset 0 2px 4px #fff3,inset 0 -3px 4px #0001}
 #loom .band [aria-pressed=true] i:after{content:'';background:#ffefb9;border:1px solid #401b2099;width:7px;height:7px;transform:rotate(45deg)}
 #loom footer{display:grid;grid-template-columns:1fr 1.4fr;gap:8px;margin-top:12px}
 #panel.loom header{margin-bottom:10px;padding-bottom:12px}
 #panel.loom .note{margin:0}
 @media(max-height:700px){#loom .try{margin:6px 0}#loom .try svg{max-height:92px}#loom .try output{font-size:1.16rem}#loom .band{margin-bottom:6px}#loom footer{margin-top:5px}}
 @media(max-width:365px){#ui #loom .band button{font-size:.875rem}}
 @media(max-height:620px){
   #panel.loom{padding:16px}
   #panel.loom header{padding-bottom:8px;margin-bottom:8px}
   #loom .try{margin:2px 0}
   #loom .try svg{max-height:76px}
   #loom .band{margin-bottom:4px}
   #ui #loom .band button{padding-block:3px;min-height:44px}
   #loom footer{margin-top:5px}
 }
</style>`

export function openLoom({panel,setRobe,current,onBack}){
  const selection=silk.map(({words},i)=>Math.max(0,words.findIndex(([,dye])=>dye===current?.[i])))
  panel.className='loom'
  panel.innerHTML=`${style}<header><div><small>Silk & dye</small><h2>The poet’s loom</h2></div>
    <button data-a="close" aria-label="Close">${ico('close')}</button></header>
    <section id="loom">
      <p class="note">Choose words to dye each part.</p>
      <div class="try">${preview}<output aria-live="polite" aria-atomic="true"></output></div>
      ${silk.map(({part,words},i)=>`<div class="label">${part}</div>
        <div class="band" role="group" aria-label="${part}">${words.map(([phrase,color,label],j)=>
         `<button data-zone="${i}" data-index="${j}" aria-label="${phrase}, ${label}"><i style="background:${color}"></i>${phrase}</button>`
        ).join('')}</div>`).join('')}
      <footer><button data-back>Wardrobe</button><button data-wear class="gold">Wear the verse</button></footer>
    </section>`
  const loom=panel.querySelector('#loom'), buttons=loom.querySelectorAll('[data-zone]')
  const chosen=()=>silk.map(({words},i)=>words[selection[i]])
  function paint(){
    const choices=chosen()
    choices.forEach(([,color],i)=>loom.style.setProperty(['--dyerobe','--dyelining','--dyesash'][i],color))
    loom.querySelector('output').innerHTML=choices.map(([phrase])=>phrase).join('<br>')+'.'
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(selection[b.dataset.zone]===+b.dataset.index)))
  }
  loom.addEventListener('click',e=>{
    const button=e.target.closest('button')
    if(!button)return
    e.stopPropagation()
    if(button.hasAttribute('data-back'))return onBack()
    if(button.hasAttribute('data-wear'))return setRobe(chosen().map(([,color])=>color))
    selection[button.dataset.zone]=+button.dataset.index
    paint()
  })
  paint()
  panel.scrollTop=0;panel.focus({preventScroll:true})
}
