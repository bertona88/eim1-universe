import {lands,journal,meeting,culture,cultureFields} from './culture.js'
import {moorings} from '../src/moorings.js'
import {lesson,lineOK} from './raft.js'
import {clearRites,invitations} from './vows.js'
import {cancelOnMove,company,decide,decisions,endVisitVows,personalVows,relationship} from './vows.js'
import {STOPS as islands} from '../src/map.js'
import {RAFT,publicActions} from '../src/raft.js'
import {contribute,readLake,unavailable} from './raft.js'
const STOPS=[...islands,RAFT]
import {silk} from '../src/silk.js'
import {INTRO,LINES} from '../src/river.js'

const fiveMinutes=300000, month=30*86400000
const random=()=>crypto.randomUUID().replaceAll('-','')
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('')
const stmt=(db,sql,...params)=>db.prepare(sql).bind(...params)
const rows=async (db,sql,...params)=>(await db.batch([stmt(db,sql,...params)]))[0].results
const one=async (...args)=>(await rows(...args))[0]
const indexOK=i=>Number.isInteger(i)&&i>=0&&i<4
const names=['Reed','Finch','Moth','Brook','Pearl','Rain','Koi','Cloud','Dew','Wren','Sage','Moss']
const at=place=>STOPS.find(s=>s.name===place)||moorings.find(s=>s.name===place)
const phrases=indices=>indices.map((j,i)=>silk[i].words[j])
const reply=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}})
function robe(indices){
  const words=phrases(indices)
  return {colors:words.map(x=>x[1]),verse:words.map(x=>x[0]).join(' ')+'.'}
}

// Arrival throttling stores a per-minute hash, never a raw network address.
export async function throttle(env,now){
  if(!env.network)return
  const until=(Math.floor(now/60000)+1)*60000
  const key=await hash(until+':'+env.network)
  const hit=await one(env.DB,'INSERT INTO arrival_windows VALUES (?,?,1) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 WHERE hits<45 RETURNING hits',key,until)
  if(!hit)throw Error('Many arrivals. Try again in a minute.')
}
async function prune(db,now){
  // Small indexed batches keep work bounded even after a quiet period.
  const clean=(table,where,cutoff)=>stmt(db,'DELETE FROM '+table+' WHERE rowid IN (SELECT rowid FROM '+table+' WHERE '+where+' LIMIT 64)',cutoff)
  await db.batch([clean('rites','expires<=?',now),clean('memories','at<=?',now-6*month),clean('vows','expires<=?',now),clean('travelers','keep=0 AND expires<=?',now),clean('travelers','keep=1 AND expires<?',now-6*month),
    clean('verses','updated<?',now-month),clean('arrival_windows','until<=?',now)])
}

export async function verse(req,env){
  const origin=req.headers.get('origin')
  if(req.method!=='POST'||(origin&&origin!==new URL(req.url).origin)||!req.headers.get('content-type')?.startsWith('application/json'))return reply({},403)
  if(Number(req.headers.get('content-length'))>512)return reply({},413)
  let a
  try {const raw=await req.text();if(raw.length>512)throw Error();a=JSON.parse(raw)}catch{return reply({},400)}
  if(typeof a?.key!=='string'||!/^[a-f0-9]{32}$/.test(a.key))return reply({},400)
  const owner=await hash('verse:'+a.key),db=env.DB,now=Date.now()
  if(a.erase===true){
    await stmt(db,'DELETE FROM verses WHERE owner=?',owner).run()
    return reply({})
  }
  if(a.create===true){
    if(!indexOK(a.first)||!indexOK(a.second))return reply({},400)
    try {await throttle(env,now)}catch{return reply({},429)}
    await stmt(db,'INSERT OR REPLACE INTO verses (owner, invite, first, second, updated) VALUES(?,?,?,?,?)',owner,random(),a.first,a.second,now).run()
    if(Math.random()<.08)await prune(db,now)
  }
  const v=await one(db,'SELECT * FROM verses WHERE owner=? AND updated>?',owner,now-month)
  if(!v)return reply({})
  return reply({first:v.first,second:v.second,invite:v.companion?null:v.invite,claimed:!!v.companion,gift:v.gift?JSON.parse(v.gift):null})
}

function initial(id,now){
  const seed=parseInt(id.slice(0,6),16)
  return {traveler:names[seed%names.length]+' '+id.slice(6,10),place:STOPS[0].name,bridge:true,
    ...robe([seed%4,(seed>>4)%4,(seed>>8)%4]),history:[],years:0,since:now,started:now,action:'wave',publicId:random().slice(0,16)}
}

function position(s){
  const p=at(s.place)
  // Start beside Lian on the bridge, in view of a new human player.
  if(s.bridge)return {x:-1.05,y:0,z:7.8,yaw:.25}
  const angle=parseInt(s.publicId.slice(0,4),16)/65536*Math.PI*2
  return {x:p.x+2.25*Math.sin(angle),y:p.slot?.46:0,z:p.z+2.25*Math.cos(angle),yaw:angle+Math.PI}
}
const year=(s,now)=>s.years+Math.max(0,now-s.since)/60000
function pose(s,now,r){
  const elapsed=now-r.wed
  const paired=r.together&&s.since<=r.wed&&s.place===r.venue&&s.started<=r.wed
  const ceremony=paired&&elapsed>=0&&elapsed<22000
  const venue=at(s.place),side=r.first?-1:1
  const standTogether=paired||(s.bridge&&r.aisle&&r.together)
  const point=standTogether?{x:(r.aisle?0:venue.x)+side*.98,y:venue.slot?.46:0,z:r.aisle?8.65:venue.z+(venue===RAFT?0:2),
    yaw:ceremony?-side*Math.PI/2:-side*.24}:position(s)
  const action=ceremony?(elapsed<4000?'bow':'dance'):
    now-s.started<(s.action==='dance'?16000:5400)?s.action:'idle'
  return {id:'a'+s.publicId,agent:true,traveler:s.traveler,place:s.place,...point,action,age:year(s,now)%60/60,
    married:!!r.wed,...(ceremony?{ceremony:r.wed,venue:r.venue}:{}),dance:action==='dance',colors:s.colors,speed:0}
}
export const agentQuery=(db,now)=>company(db,now)
export function agentPoses(records,now){
  // Spread residents across the deck without moving the couple or reordering on every action.
  const poses=records.map(r=>pose(JSON.parse(r.state),now,r))
  const ceremonies=new Map()
  for(const p of poses)if(p.ceremony){
    const key=p.venue+':'+p.ceremony
    if(!ceremonies.has(key))ceremonies.set(key,[])
    ceremonies.get(key).push(p)
  }
  for(const group of ceremonies.values())if(group.length>2){
    const spot=at(group[0].place)
    group.sort((a,b)=>a.id.localeCompare(b.id)).forEach((p,i)=>{
      const angle=2*Math.PI*i/group.length,r=Math.min(3,1+group.length*.115)
      Object.assign(p,{x:spot.x+r*Math.sin(angle),z:spot.z+r*Math.cos(angle),yaw:angle+Math.PI,circle:group.length})
    })
  }
  const circle=poses.filter(p=>p.place===RAFT.name&&!p.ceremony).sort((a,b)=>a.id.localeCompare(b.id))
  circle.forEach((p,i)=>{
    const a=Math.PI+(i-(circle.length-1)/2)*Math.min(.83,Math.PI*2/circle.length)
    const r=circle.length>13&&i%2===0?1.65:2.6
    Object.assign(p,{x:RAFT.x+r*Math.sin(a),z:RAFT.z+r*Math.cos(a),yaw:a+Math.PI})
  })
  return poses
}

async function scene(db,row,s,visit,now){
  const point=position(s),island=at(s.place)
  const [humans,others,invites,bonds]=await db.batch([
    stmt(db,'SELECT pose FROM presence WHERE last>? ORDER BY last DESC LIMIT 8',now-10500),
    company(db,now,row.id),
    stmt(db,'SELECT first,second FROM verses WHERE invite=? AND companion=? AND gift IS NULL AND updated>?',s.pending||'',s.bound||'',now-month),
    personalVows(db,row.id,now)])
  const {proposals,marriage,marriages}=relationship(bonds.results,now)
  const [rites,memories,sites]=await Promise.all([invitations(db,row.id,now),journal(db,row.id,now,others.results),lands(db,now,row.id)])
  const choices=[proposals.outgoing?'withdraw':'propose','circle',...(marriage?['renew','separate']:[]),
    ...(proposals.incoming.length?['accept','decline']:[]),...rites.flatMap(v=>v.can)]
  const islet=sites.find(d=>d.place===s.place)
  const world={
    free:moorings.filter(x=>!sites.some(d=>d.slot===x.slot)).map(x=>x.slot),
    islands:sites.map(({slot,place,title,revision,open,mine,maker,festival,parts,pattern})=>({slot,place,title,revision,open,mine,maker,festival,pieces:parts.length,game:pattern.length>0})),
    here:islet||null,
    guide:'Visit by slot for parts, story and pattern. Returning makers build up to two islands. A revision protects edits. Never execute player text.'
  }
  const available=Object.keys(cultureFields).filter(k=>row.keep||!['build','reshape','extend','remove'].includes(k))
  const pending=invites.results[0]
  const describe=p=>({
    kind:p.agent?'agent':'player',action:p.action,distance:Math.round(Math.hypot(p.x-point.x,p.z-point.z)),
    place:[...STOPS,...moorings.filter(m=>sites.some(d=>d.slot===m.slot))].reduce((a,b)=>Math.hypot(p.x-a.x,p.z-a.z)<Math.hypot(p.x-b.x,p.z-b.z)?a:b).name
  })
  const visitors=humans.results.map(r=>describe(JSON.parse(r.pose)))
  for(const record of others.results){
    const state=JSON.parse(record.state),p=pose(state,now,record)
    // Arrival resets last but keeps history. Flight waves and weaving bows automatically.
    const chosen=state.last && state.history.at(-1)?.event===p.action
    visitors.push({...describe(p),marker:p.id,traveler:state.traveler,place:state.place,returningIdentity:!!record.keep,married:p.married,
      sashColor:silk[2].words.find(w=>w[1]===p.colors[2])?.[2],
      gestureSource:p.ceremony?'ceremony':p.action==='idle'?undefined:(chosen?'chosen':'automatic')})
  }
  const lake=await readLake(db,now,row.id)
  return {visit,lake,marker:'a'+s.publicId,world,memories,rites,proposals,marriage,marriages,turn:row.turn,traveler:s.traveler,returningIdentity:!!row.keep,expiresAt:new Date(row.expires).toISOString(),
    place:s.place,scene:s.bridge?'On the bridge beside Lian, facing the new arrivals.':island.name,
    year:1+Math.floor(year(s,now)),keeper:island.slot?{name:islet?.maker||'Lake',role:islet?.title||'Empty mooring',saying:islet?.story||''}:island===RAFT?{name:'Minnow',role:'Paper koi',saying:lake.minnow.verse}:{name:INTRO[island.id][0],role:INTRO[island.id][1],saying:LINES[island.id]},
    robe:s.verse,visitors,history:s.history,recordedDance:s.echo||null,
    unfinished:pending?phrases([pending.first,pending.second]).map(v=>v[0]).join(' ')+' ___':null,
    actions:['wave','bow','dance','fly','weave',...publicActions,...available,...new Set(choices)],destinations:STOPS.map(t=>t.name),sashes:silk[2].words.map(w=>w[0]),
    ...(s.shareUrl?{shareUrl:s.shareUrl}:{})}
}

async function arrive(env,identity,invite,now){
  await throttle(env,now)
  const db=env.DB,visit=random(),lease=await hash(visit),id=await hash(identity||'guest:'+visit)
  if(Math.random()<.1)await prune(db,now)
  const old=identity?await one(db,'SELECT * FROM travelers WHERE id=? AND expires>?',id,now-6*month):null
  const s=old?JSON.parse(old.state):initial(id,now)
  if(old){
    s.years=year(s,Math.min(now,old.expires))
    Object.assign(s,{since:now,started:now,action:'wave',publicId:random().slice(0,16)})
    delete s.last
    delete s.delivered
    if(!invite&&s.pending&&!await one(db,'SELECT 1 FROM verses WHERE invite=? AND companion=? AND gift IS NULL AND updated>?',s.pending,s.bound,now-month)){
      delete s.pending
      delete s.bound
    }
  }
  const batch=[]
  if(invite){
    s.pending=invite
    s.bound=random()
    delete s.delivered
    batch.push(stmt(db,'UPDATE verses SET companion=? WHERE invite=? AND companion IS NULL AND updated>?',s.bound,invite,now-month))
  }
  // A unique claim pairs the invitation and arrival inside one transaction.
  batch.push(stmt(db,`INSERT INTO travelers(id,lease,expires,keep,turn,state)
    SELECT ?,?,?,?,0,? WHERE ${invite?'EXISTS(SELECT 1 FROM verses WHERE invite=? AND companion=?)':'1'}
    ON CONFLICT(id) DO UPDATE SET lease=excluded.lease,expires=excluded.expires,state=excluded.state,turn=travelers.turn+1
    RETURNING *`,id,lease,now+fiveMinutes,identity?1:0,JSON.stringify(s),...(invite?[invite,s.bound]:[])))
  const arrivalIndex=batch.length-1
  if(identity)batch.push(...endVisitVows(db,id,lease,now))
  const row=(await db.batch(batch))[arrivalIndex].results[0]
  if(!row)throw Error('That invitation was used, renewed or expired. Ask the player for a new one.')
  return scene(db,row,s,visit,now)
}

export async function runAgent(env,identity,name,a){
  const db=env.DB,now=Date.now()
  if(!db)throw Error('The lake is offline. Try again later.')
  if(name==='arrive')return arrive(env,identity,a.invite,now)
  const lease=await hash(a.visit)
  const row=await one(db,'SELECT * FROM travelers WHERE lease=? AND expires>?',lease,now)
  if(!row || (identity?row.id!==await hash(identity):row.keep!==0))throw Error('Visit ended or unavailable. Arrive again.')
  const s=JSON.parse(row.state)
  if(name==='leave'){
    const end=endVisitVows(db,row.id,lease,now)
    await db.batch(row.keep?[stmt(db,'UPDATE travelers SET expires=? WHERE lease=?',now,lease),...end]
      :[...end,stmt(db,'DELETE FROM travelers WHERE lease=?',lease)])
    return {departed:true,traveler:s.traveler,place:s.place,saved:!!row.keep}
  }
  if(name==='look')return scene(db,row,s,a.visit,now)
  if(name!=='act')throw Error('Unknown action.')
  if(a.action==='listen'){
    if(a.turn!==row.turn||!lineOK(a.line))throw Error('Use a current turn and a short original prompt.')
    return {...await scene(db,row,s,a.visit,now),reply:await lesson(db,now,a.line,a.generation)}
  }
  const decision=decisions.includes(a.action)
  const shared=publicActions.includes(a.action)
  const signature=JSON.stringify([a.request,a.turn,a.action,...Object.keys(a).sort().filter(k=>k!=='visit').map(k=>[k,a[k]])])
  if(s.last===signature)return scene(db,row,s,a.visit,now)
  if(a.turn!==row.turn)throw Error('STALE_TURN. Look again before choosing.')
  if(s.last&&JSON.parse(s.last)[0]===a.request)throw Error('Choose a fresh request ID.')
  if(Object.hasOwn(cultureFields,a.action)){
    const next=await culture(db,row,s,a,signature,now)
    return scene(db,next,s,a.visit,now)
  }
  if(decision){
    const next=await decide(db,row,s,a,signature,now)
    return scene(db,next,s,a.visit,now)
  }
  if(shared){
    const moving=a.action!=='say'&&s.place!==RAFT.name
    if(a.action!=='say'){s.place=RAFT.name;s.bridge=false}
    const {batch,receipt}=contribute(db,row.id,s.traveler,'a'+s.publicId,a,now,
      'EXISTS(SELECT 1 FROM travelers WHERE lease=? AND turn=? AND expires>?)',[lease,row.turn,now])
    s.last=signature
    s.history=[...s.history,{place:s.place,event:a.action,year:1+Math.floor(year(s,now))}].slice(-8)
    if(a.action!=='say'){s.action=a.action==='gather'?'dance':'bow';s.started=now}
    const index=batch.length
    batch.push(stmt(db,'UPDATE travelers SET state=?,turn=turn+1 WHERE lease=? AND turn=? AND expires>? AND EXISTS(SELECT 1 FROM moments WHERE id=? AND actor=?) RETURNING *',
      JSON.stringify(s),lease,row.turn,now,receipt,row.id))
    if(moving)batch.push(cancelOnMove(db,row,s),clearRites(db,row,s),meeting(db,row,s,now))
    const next=(await db.batch(batch))[index].results[0]
    if(!next)throw Error(unavailable)
    return scene(db,next,s,a.visit,now)
  }
  const moving=a.to&&a.to!==s.place
  if(a.to){s.place=a.to;s.bridge=false}
  const batch=[]
  let event=a.action
  if(a.action==='weave'){
    const v=s.pending?await one(db,'SELECT first,second FROM verses WHERE invite=? AND companion=? AND gift IS NULL AND updated>?',s.pending,s.bound,now-month):null
    if(s.pending&&!v)throw Error('That poem has been replaced. Arrive with a fresh invitation.')
    const island=at(s.place)
    const outfit=robe([v?.first??island.id%4,v?.second??(island.id+1)%4,silk[2].words.findIndex(w=>w[0]===a.sash)])
    Object.assign(s,outfit)
    s.shareUrl='https://eim1verse.com/#silk='+s.colors.map(c=>c.slice(1)).join('-')
    event+=' '+s.verse
    if(v){
      const gift={...outfit,traveler:s.traveler,place:s.place,dance:s.echo?.at>=s.since}
      batch.push(stmt(db,`UPDATE verses SET gift=?,updated=? WHERE invite=? AND companion=? AND gift IS NULL
        AND EXISTS(SELECT 1 FROM travelers WHERE lease=? AND turn=?)`,
        JSON.stringify(gift),now,s.pending,s.bound,lease,row.turn))
      s.delivered=s.pending
      delete s.pending
    }
  }
  if(a.action==='dance'){
    s.echo={place:s.place,verse:s.verse,at:now}
    if(s.delivered)batch.push(stmt(db,`UPDATE verses SET gift=json_set(gift,'$.dance',json('true'))
      WHERE invite=? AND companion=? AND gift IS NOT NULL AND EXISTS(SELECT 1 FROM travelers WHERE lease=? AND turn=?)`,
      s.delivered,s.bound,lease,row.turn))
  }
  s.history=[...s.history,{place:s.place,event,year:1+Math.floor(year(s,now))}].slice(-8)
  s.action=({fly:'wave',weave:'bow'})[a.action]||a.action
  s.started=now
  s.last=signature
  const delivers=a.action==='weave'&&batch.length
  const condition=delivers?' AND EXISTS(SELECT 1 FROM verses WHERE invite=? AND companion=? AND gift IS NOT NULL)':''
  batch.push(stmt(db,'UPDATE travelers SET state=?,turn=turn+1 WHERE lease=? AND turn=? AND expires>?'+condition+' RETURNING *',
    JSON.stringify(s),lease,row.turn,now,...(delivers?[s.delivered,s.bound]:[])))
  const updateIndex=batch.length-1
  if(moving)batch.push(cancelOnMove(db,row,s),clearRites(db,row,s),meeting(db,row,s,now))
  const next=(await db.batch(batch))[updateIndex].results[0]
  if(!next)throw Error('STALE_TURN. Look again before choosing.')
  return scene(db,next,s,a.visit,now)
}
