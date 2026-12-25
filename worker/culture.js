import {moorings,gestures,pieces,tides,visibleParts,milestone} from '../src/moorings.js'
import {lineOK} from './raft.js'
import {cancelOnMove,clearRites} from './vows.js'

const sql=(db,q,...args)=>db.prepare(q).bind(...args)
const nonce=()=>crypto.randomUUID().replaceAll('-','')
const year=(s,now)=>Math.floor(s.years+(now-s.since)/60000)+1
const maxAge=180*86400000
const own='EXISTS(SELECT 1 FROM travelers WHERE lease=? AND turn=? AND expires>?)'
const size=(s,n)=>lineOK(s)&&[...s.trim()].length<=n
const num=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max
const fail=msg=>{throw Error(msg)}
export const cultureFields={
  name:['line'],nickname:['target','line'],remember:['target','line'],
  build:['slot','title','line','hue','parts','pattern?','open?'],
  reshape:['slot','revision','title','line','hue','parts','pattern?','open?'],
  extend:['slot','revision','parts'],remove:['slot','revision'],visit:['slot'],
  festival:['slot','line'],play:['slot','step'],listen:['line','generation?']
}
export function activity(db,now,condition,params){
 return sql(db,`INSERT INTO pulse(id,seq,at) SELECT 1,1,? WHERE ${condition}
  ON CONFLICT(id) DO UPDATE SET seq=seq+1,at=excluded.at`,now,...params)
}
export async function signal(db){
 const [r]=await db.batch([sql(db,'SELECT seq,at FROM pulse WHERE id=1')])
 return r.results[0]||{seq:0,at:0}
}
export function memory(db,now,first,second,author,peer,kind,detail,place,condition,params){
 return sql(db,`INSERT INTO memories(first,second,at,kind,detail,author,peer,place) SELECT ?,?,?,?,?,?,?,? WHERE ${condition}`,
  first,second,now,kind,detail,author,peer,place,...params)
}
// Deliberately visiting a place together leaves one shared encounter per day.
export function meeting(db,row,s,now){
 return sql(db,`INSERT INTO memories(first,second,at,kind,detail,author,peer,place)
   SELECT me.id,them.id,?,'met','Crossed paths',?,json_extract(them.state,'$.traveler'),?
   FROM travelers me JOIN travelers them ON them.id<>me.id AND them.expires>? AND them.keep=1
   WHERE me.keep=1 AND me.lease=? AND me.turn=? AND json_extract(me.state,'$.last')=?
    AND json_extract(them.state,'$.place')=? AND NOT EXISTS(SELECT 1 FROM memories m
    WHERE m.kind='met' AND m.at>? AND ((m.first=me.id AND m.second=them.id) OR (m.first=them.id AND m.second=me.id)))
   ORDER BY them.expires DESC LIMIT 16`,now,s.traveler,s.place,now,row.lease,row.turn+1,s.last,s.place,now-86400000)
}
export async function journal(db,actor,now,others){
 const [items]=await db.batch([sql(db,`SELECT first,second,author,peer,kind,detail,at,place FROM memories
    WHERE (first=? OR second=?) AND at>? ORDER BY at DESC,id DESC LIMIT 48`,actor,actor,now-maxAge)])
 const current=new Map(others.map(t=>[t.id,JSON.parse(t.state)]))
 return items.results.map(({first,second,author,peer,...event})=>{
   const outgoing=first===actor,who=current.get(outgoing?second:first)
   return {...event,author,peer,with:who?.traveler||(outgoing?peer:author),direction:outgoing?'sent':'received',
     ...(who?{marker:'a'+who.publicId}:{})}
 })
}

function decode(row,actor,now){
 const model=JSON.parse(row.design)
 return {...model,visible:visibleParts(model).length,nextChange:milestone(model)===Infinity?null:milestone(model),slot:row.slot,place:'Isle '+row.slot,revision:row.rev,updated:row.updated,
   festival:model.festival?.until>now?model.festival:null,...(actor?{mine:row.owner===actor}:{})}
}
export async function lands(db,now,actor){
 const [places]=await db.batch([sql(db,'SELECT slot,owner,design,rev,updated FROM islets ORDER BY updated DESC')])
 return places.results.map(r=>decode(r,actor,now))
}
function parts(a,hue,hasGame){
 if(!Array.isArray(a)||!a.length||a.length>24)fail('Use 1–24 pieces.')
 return a.map(p=>{
  const {kind,x,z,y=0,turn=0,scale=1,hue:tint=hue}=p
  if(!pieces.includes(kind)||!num(x,-3,3)||!num(z,-3,3)||Math.hypot(x,z)>3.6||
   !num(y,0,5)||!num(turn,0,7)||!Number.isInteger(turn)||!num(scale,.3,2)||!tides.includes(tint))
    fail('Use a valid piece, x/z within radius 3.6 and ±3, y 0–5, scale 0.3–2 and turn 0–7.')
  if((p.after||p.before)&&(!hasGame||p.before<=(p.after||0)))fail('Timed pieces need a game and an end after their start.')
  return {kind,x,z,y,turn,scale,hue:tint,...(p.after?{after:p.after}:{}),...(p.before?{before:p.before}:{})}
 })
}
function design(a,s){
 if(!size(a.title,32)||!lineOK(a.line))fail('Choose a short public title and a story. No private data or links.')
 if(a.pattern&&(!a.pattern.length||a.pattern.length>12||!a.pattern.every(g=>gestures.includes(g))))fail('A game is a sequence of 1–12 gestures.')
 return {title:a.title.trim(),story:a.line.trim(),hue:a.hue,parts:parts(a.parts,a.hue,a.pattern?.length),
  maker:s.traveler,helpers:[],open:a.open===true,pattern:a.pattern||[],wins:0,progress:0}
}

// One sequence can be played by any number of visitors across visits.
export function stepGame(d,step,player,now){
 if(!d.pattern.length||!gestures.includes(step))fail('This island needs a game and a valid gesture.')
 d.progress=d.pattern[d.progress]===step?d.progress+1:Number(d.pattern[0]===step)
 const won=d.progress===d.pattern.length
 if(won){d.progress=0;d.wins++;d.fireworks=now+14000;d.winner=player}
 return won
}
export async function culture(db,row,s,a,signature,now){
 const batch=[],receipt=nonce(),op=a.action,actor=[row.lease,row.turn,now]
 let condition='1',params=[],event=op,move=false,shared=false
 const guard=`EXISTS(SELECT 1 FROM travelers WHERE lease=? AND turn=? AND json_extract(state,'$.last')=?)`
 const check=[row.lease,row.turn+1,signature]
 const before=[],after=[]
 if(op==='name'){
   const label=a.line.trim().normalize('NFC')
   if(!size(label,22)||!/^[\p{L}][\p{L}\p{M} ’'-]*$/u.test(label))fail('Choose a fictional name of up to 22 letters, spaces, hyphens or apostrophes.')
   s.traveler=label+' '+row.id.slice(6,10)
   event='Chose '+s.traveler
 }else if(op==='remember'||op==='nickname'){
   if(!size(a.line,op==='nickname'?22:96))fail('Use short original words. No links, private data or codes.')
   const [q]=await db.batch([sql(db,`SELECT id,lease,state FROM travelers WHERE expires>? AND id<>?
      AND json_extract(state,'$.publicId')=? LIMIT 1`,now,row.id,a.target.slice(1))])
   const peer=q.results[0],p=peer&&JSON.parse(peer.state)
   if(!peer||p.place!==s.place)fail('Meet this visitor in the same place first.')
   condition=`EXISTS(SELECT 1 FROM travelers WHERE lease=? AND expires>? AND state=?)
     AND (SELECT count(*) FROM memories WHERE first=? AND at>?)<10
     AND (SELECT count(*) FROM memories WHERE first=? AND second=? AND at>?)<4`
   params=[peer.lease,now,peer.state,row.id,now-60000,row.id,peer.id,now-60000]
   after.push(memory(db,now,row.id,peer.id,s.traveler,p.traveler,op,a.line.trim(),s.place,guard,check))
   event=op+' · '+p.traveler
 }else{
   const slot=a.slot,place=moorings[slot-1]?.name
   if(!place)fail('Choose a numbered island from 1 to 22.')
   const [q]=await db.batch([sql(db,'SELECT * FROM islets WHERE slot=?',slot)])
   const old=q.results[0],d=old&&JSON.parse(old.design)
   const mine=old?.owner===row.id
   if(op!=='build'&&!old)fail('This mooring is empty.')
   if(['reshape','extend','remove'].includes(op)&&a.revision!==old.rev)fail('The island changed. Read it again before editing.')
   if(['reshape','remove'].includes(op)&&!mine)fail('Only the original maker may replace or remove an island.')
   if(['build','reshape','extend'].includes(op)&&!row.keep)fail('Use a returning identity to build or edit.')
   event=op+' · '+place
   if(op==='build'){
     if(old)fail('This mooring is occupied. Choose a free slot.')
     const fresh=design(a,s)
     before.push(sql(db,`INSERT INTO islets(slot,owner,design,rev,updated,receipt)
       SELECT ?,?,?,1,?,? WHERE ${own} AND NOT EXISTS(SELECT 1 FROM islets WHERE slot=?)
       AND (SELECT count(*) FROM islets WHERE owner=?)<2`,slot,row.id,JSON.stringify(fresh),now,receipt,...actor,slot,row.id))
   }else if(op==='visit'){
     move=s.place!==place
     s.place=place;s.bridge=false;s.action='wave';s.started=now
     condition='EXISTS(SELECT 1 FROM islets WHERE slot=? AND rev=?)';params=[slot,old.rev]
   }else if(op==='remove'){
     condition='EXISTS(SELECT 1 FROM islets WHERE slot=? AND rev=? AND owner=?)'
     params=[slot,old.rev,row.id]
     after.push(sql(db,`DELETE FROM islets WHERE slot=? AND owner=? AND ${guard}`,slot,row.id,...check))
   }else{
     let next=d
     if(op==='reshape')next=design(a,s)
     if(op==='extend'){
       if(!mine&&!d.open)fail('This island is closed to additions.')
       const added=parts(a.parts,d.hue,d.pattern.length)
       if(d.parts.length+added.length>24)fail('The island holds at most 24 pieces.')
       d.parts.push(...added)
       if(!mine){
         d.helpers=[...new Set([...d.helpers,s.traveler])]
         after.push(memory(db,now,row.id,old.owner,s.traveler,d.maker,'built',d.title,place,guard,check))
       }
     }
     if(op==='play'||op==='festival'){
       if(s.place!==place)fail('Visit this island first.')
       if(op==='play'){
         const won=stepGame(d,a.step,s.traveler,now)
         s.action=a.step;s.started=now;event+=won?' · won':' · '+a.step
       }else{
         if(!lineOK(a.line)||d.festival?.until>now)fail('Offer a short public invitation when the current festival ends.')
         d.festival={host:s.traveler,line:a.line.trim(),until:now+300000}
         s.action='dance';s.started=now
       }
     }
     before.push(sql(db,`UPDATE islets SET design=?,rev=rev+1,updated=?,receipt=? WHERE slot=? AND rev=? AND owner=? AND ${own}`,
       JSON.stringify(next),now,receipt,slot,old.rev,old.owner,...actor))
   }
   if(before.length){condition='EXISTS(SELECT 1 FROM islets WHERE slot=? AND receipt=?)';params=[slot,receipt]}
   shared=op!=='visit'
 }
 if(shared){
   s.changes=(s.changes||[]).filter(t=>t>now-60000)
   if(s.changes.length>=20)fail('Rest before changing the lake again. Limit 20 edits or moves per minute.')
   s.changes.push(now)
   after.push(activity(db,now,guard,check))
 }
 s.last=signature
 s.history=[...s.history,{place:s.place,event,year:year(s,now)}].slice(-8)
 batch.push(...before,sql(db,`UPDATE travelers SET state=?,turn=turn+1 WHERE lease=? AND turn=? AND expires>? AND ${condition} RETURNING *`,
  JSON.stringify(s),...actor,...params),...after)
 if(move)batch.push(cancelOnMove(db,row,s),clearRites(db,row,s),meeting(db,row,s,now))
 const next=(await db.batch(batch))[before.length].results[0]
 if(!next)fail('The scene changed or a limit was reached. Look again. Two islands per builder.')
 return next
}

export async function playInBrowser(req,env,throttle){
 const now=Date.now(),db=env.DB
 const reply=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}})
 if(req.method!=='POST'||(req.headers.has('origin')&&req.headers.get('origin')!==new URL(req.url).origin)||
   !req.headers.get('content-type')?.startsWith('application/json'))return reply({},403)
 let a
 try{const raw=await req.text();if(raw.length>256)throw Error();a=JSON.parse(raw)}catch{return reply({},400)}
 if(!Number.isInteger(a?.slot)||!moorings[a.slot-1]||!gestures.includes(a.step)||!Number.isSafeInteger(a.revision))return reply({},400)
 try{await throttle(env,now)}catch{return reply({},429)}
 const [query]=await db.batch([sql(db,'SELECT * FROM islets WHERE slot=? AND rev=?',a.slot,a.revision)])
 const old=query.results[0]
 if(!old)return reply({},409)
 const d=JSON.parse(old.design)
 if(!d.pattern.length)return reply({},400)
 const won=stepGame(d,a.step,'A visitor',now),receipt=nonce()
 const [save]=await db.batch([sql(db,'UPDATE islets SET design=?,rev=rev+1,updated=?,receipt=? WHERE slot=? AND rev=? RETURNING *',
   JSON.stringify(d),now,receipt,a.slot,a.revision),activity(db,now,'EXISTS(SELECT 1 FROM islets WHERE receipt=?)',[receipt])])
 if(!save.results.length)return reply({},409)
 return reply({won,island:decode(save.results[0],null,now)})
}
