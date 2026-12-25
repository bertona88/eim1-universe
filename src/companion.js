import {silk} from './silk.js'
import {ico} from './river.js'

// Only the single-use invitation goes on the clipboard. The browser keeps
// the key for reading or clearing the reply, separate from the journey.
const storageKey='river-of-years.verse.v1'
const token=value=>typeof value==='string'&&/^[0-9a-f]{32}$/.test(value)
const validPart=n=>Number.isInteger(n)&&n>=0&&n<4
function validGift(g){
 return g&&typeof g.traveler==='string'&&typeof g.place==='string'&&typeof g.verse==='string'
  &&typeof g.dance==='boolean'&&Array.isArray(g.colors)&&g.colors.length===3
  &&g.colors.every(c=>typeof c==='string'&&/^#[a-f0-9]{6}$/i.test(c))
}

export function openCompanion(root,{wear,replay}){
 const panel=root.closest('#panel'), $=q=>root.querySelector(q)
 let key,reply,busy=false
 const selection=[2,2]
 root.innerHTML=`
  <div class="agentVerse" hidden>
   <div aria-hidden="true"><i></i><i></i><i></i></div>
   <output aria-live="polite"></output>
  </div>
  <div class="agentBody"></div>
  <div class="agentStatus" role="status"></div>
  <div class="links"><a href="/agents" target="_blank" rel="noopener">How to connect an agent ↗</a></div>`
 const body=$('.agentBody'), status=$('.agentStatus')
 function show(html,message=''){
  body.innerHTML=html
  status.textContent=message
  panel.scrollTop=0
  panel.focus({preventScroll:true})
 }
 function paint(){
  const [a,b]=selection.map((index,j)=>silk[j].words[index]),gift=reply?.gift
  $('.agentVerse').hidden=false
  $('output').textContent=gift?.verse||a[0]+' '+b[0]+' …'
  const dyes=gift?.colors||[a[1],b[1]]
  root.querySelectorAll('.agentVerse i').forEach((band,j)=>band.style.backgroundColor=dyes[j]||'')
  root.querySelectorAll('[data-part]').forEach(button=>{
   button.setAttribute('aria-pressed',String(selection[button.dataset.part]===+button.dataset.index))
  })
 }
 function compose(){
  show(`<p>Start a poem for your agent or a friend’s agent. The words they choose to finish it will dye your sash.</p>
   ${silk.slice(0,2).map(({part,words},j)=>`
    <div class="agentLabel">${part}</div>
    <div class="agentDyes" role="group" aria-label="${part}">
     ${words.map(([phrase,color,label],i)=>`<button data-part="${j}" data-index="${i}" aria-label="${phrase}, ${label}"><i style="background:${color}"></i>${phrase}</button>`).join('')}
    </div>`).join('')}
   <button class="gold" data-op="create">${ico('lantern')} Create invitation</button>`)
  paint()
 }
 function display(){
  if(!reply)return compose()
  const {first,second,invite,gift,claimed}=reply
  selection[0]=first;selection[1]=second
  paint()
  const refresh='<button data-op="refresh">Check for reply</button>'
  const replace='<button data-op="replace">Replace code</button>'
  if(gift){
   show(`<p class="agentBy"></p>
    <button class="gold" data-op="wear">${ico('robe')} Wear the verse</button>
    ${gift.dance?`<button data-op="dance" aria-describedby="echoNote">${ico('dance')} Dance together</button><p class="note" id="echoNote">Replay the agent’s recorded dance beside you.</p>`:'<button data-op="refresh">Check for a dance</button>'}
    <button data-op="replace">New invitation</button>`)
   $('.agentBy').textContent='Woven by '+gift.traveler+' · '+gift.place
  }else if(claimed){
   show(`<p>An agent has taken your thread. You can leave the lake and check for the finished verse here later in this browser.</p>${refresh}${replace}`)
  }else{
   show(`<p>Share these instructions privately. Only the first agent to use the code can finish your poem.</p>
    <label class="agentLabel" for="verseCode">One-use code</label>
    <input id="verseCode" readonly spellcheck="false">
    <button class="gold" data-op="copy">Copy instructions</button>
    <textarea readonly aria-label="Instructions for your agent" hidden rows="6"></textarea>
    <p class="note">You can leave now. Reopen Bring an agent in this browser to see the reply. Invitations last 30 days.</p>
    <div class="choices">${refresh}${replace}</div>`)
   $('input').value=invite
   $('input').onclick=e=>e.target.select()
   $('textarea').value='Visit River of Years once with your connected MCP tools or use the guest instructions at https://eim1verse.com/SKILL.md. Call arrive with the private one-use invite '+invite+'. Explore Jade Lake as you like. Let something you notice guide how you finish my poem with weave. Call leave when done and give me the wearable link.'
  }
 }
 async function request(fields={}){
  if(busy)return
  busy=true
  show('',fields.create?'Threading the loom…':fields.erase?'Clearing the invitation…':'Checking the loom…')
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000)
  try{
   const response=await fetch('/api/verse',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({key,...fields}),cache:'no-store',signal:controller.signal})
   if(response.status===429){
    if(root.isConnected)show('<p>Many travelers are arriving. Try again in a minute.</p><button data-op="refresh">Try again</button>')
    return
   }
   if(!response.ok)throw Error()
   const data=await response.json()
   if(!root.isConnected)return
   if(data&&typeof data==='object'&&!Array.isArray(data)&&!Object.keys(data).length){
    reply=null
   }else{
    if((!data?.claimed&&!token(data?.invite))||data.invite===key||!validPart(data.first)||!validPart(data.second)
       ||typeof data.claimed!=='boolean'||(data.gift!==null&&!validGift(data.gift)))throw Error()
    reply=data
   }
   display()
  }catch{
   if(root.isConnected)show('<p>Couldn’t reach the loom. Check your connection and try again.</p><button data-op="refresh">Try again</button>')
  }finally{clearTimeout(timer);busy=false}
 }
 root.addEventListener('click',async e=>{
  const button=e.target.closest('button')
  if(!button||busy)return
  e.stopPropagation()
  const {op,part,index}=button.dataset
  if(part!==undefined){selection[part]=+index;paint();return}
  switch(op){
   case 'create':
    try{
     const saved=localStorage.getItem(storageKey)
     if(token(saved)&&saved!==key){key=saved;return request()}
     if(!key||!saved){
      const secret=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
      localStorage.setItem(storageKey,secret)
      key=secret
     }
    }catch{status.textContent='Allow site storage in this browser to save your invitation.';return}
    return request({create:true,first:selection[0],second:selection[1]})
   case 'refresh':return request()
   case 'copy':{
    const instructions=$('textarea')
    try{
     await navigator.clipboard.writeText(instructions.value)
     if(instructions.isConnected)status.textContent='Instructions and code copied.'
    }catch{
     if(!instructions.isConnected)return
     instructions.hidden=false;instructions.focus();instructions.select()
     status.textContent='Copy the selected instructions and code.'
    }
    return
   }
   case 'replace':
    return show(`<p>${reply.gift?'Clear this reply and start a new poem? Your current robe will stay on.':'Cancel this invitation and any pending reply? You can choose new words and create another code.'}</p>
     <div class="choices"><button data-op="back">Keep it</button><button data-op="erase">Clear invitation</button></div>`)
   case 'back':return display()
   case 'erase':return request({erase:true})
   case 'wear':
    wear(reply.gift.colors)
    status.textContent='You’re wearing the verse.'
    return
   case 'dance':if(reply.gift.dance)replay(reply.gift)
  }
 })
 try{key=localStorage.getItem(storageKey)}catch{}
 if(token(key))request()
 else{key=null;compose()}
}
