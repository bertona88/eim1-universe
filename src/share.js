// Invitations live in fragments so the host sees no extra personal data.
const silkPattern=/^#silk=([a-f0-9]{6})-([a-f0-9]{6})-([a-f0-9]{6})$/i
export function inviteCode(hash){
 const parts=silkPattern.exec(hash)
 return parts?.[0]===hash&&parts?parts.slice(1).map(hex=>'#'+hex.toLowerCase()):null
}
export function inviteURL(colors){
 const base=location.origin+'/'
 if(!Array.isArray(colors)||colors.length!==3||!colors.every(c=>typeof c==='string'&&c.length===7&&/^#[a-f0-9]{6}$/i.test(c)))return base
 return base+'#silk='+colors.map(c=>c.slice(1).toLowerCase()).join('-')
}
export async function shareLink(colors,panel){
 const url=inviteURL(colors),withSilk=url.includes('#silk=')
 const share={title:'EIM-1 Universe',text:withSilk?'I wove a robe for you. Meet me on Jade Lake in EIM-1 Universe.':'Meet me on Jade Lake in EIM-1 Universe.',url}
 if(navigator.share){
  try{await navigator.share(share);return}catch(error){if(error?.name==='AbortError')return}
 }
 let copied=false
 try{await navigator.clipboard.writeText(url);copied=true}catch{}
 if(!panel.isConnected||panel.parentElement.hidden||!panel.querySelector('[data-a=share]'))return
 let box=panel.querySelector('.inviteBox')
 if(!box){
  box=document.createElement('div')
  box.className='inviteBox'
  box.innerHTML='<div role="status"></div><input type="text" readonly aria-label="Invitation link">'
  panel.querySelector('[data-a=share]').after(box)
 }
 const field=box.querySelector('input')
 field.value=url
 field.onclick=()=>field.select()
 box.querySelector('[role=status]').textContent=(copied?'Link copied':'Copy this link')+(withSilk?' · Includes your silk verse':'')
 if(!copied){field.focus();field.select()}
 box.scrollIntoView({block:'nearest'})
}
