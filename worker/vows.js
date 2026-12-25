// Invitations are private to the two visits. Only a committed marriage affects
// other visitors' views. A single shared row makes consent and ending symmetric.
const lifetime=180*86400000
const sql=(db,query,...args)=>db.prepare(query).bind(...args)
const nonce=()=>crypto.randomUUID().replaceAll('-','')
const member='(sender=? OR recipient=?)'
const ownsTurn='EXISTS(SELECT 1 FROM travelers WHERE lease=? AND turn=? AND expires>?)'
const iso=ms=>new Date(ms).toISOString()
export const decisions=['circle','renew','propose','accept','decline','withdraw','separate']

// Called in the same transaction as a lease change. An invalid arrival must
// never cancel the current visit's proposal or change its marriage.
export function endVisitVows(db,id,lease,now){
  const guard='EXISTS(SELECT 1 FROM travelers WHERE id=? AND lease=?)'
  return [
    sql(db,`DELETE FROM rites WHERE status='pending' AND EXISTS(SELECT 1 FROM json_each(party)
       WHERE json_extract(value,'$.id')=?) AND ${guard}`,id,id,lease),
    sql(db,`DELETE FROM vows WHERE ${member} AND (expires<=? OR status<>'married' OR lasting=0) AND ${guard}`,id,id,now,id,lease),
    sql(db,`UPDATE vows SET expires=? + min((SELECT expires FROM travelers WHERE id=sender),
      (SELECT expires FROM travelers WHERE id=recipient))
      WHERE ${member} AND lasting=1 AND status='married' AND ${guard}`,lifetime,id,id,id,lease)
  ]
}
export function cancelOnMove(db,row,next){
  return sql(db,`DELETE FROM vows WHERE ${member} AND status='pending' AND place<>?
    AND EXISTS(SELECT 1 FROM travelers WHERE lease=? AND turn=? AND state=?)`,
    row.id,row.id,next.place,row.lease,row.turn+1,JSON.stringify(next))
}

export function personalVows(db,id,now){
  return sql(db,`SELECT v.id,v.status,v.place,v.wed,v.lasting,v.expires,v.sender=? AS sent,
    t.expires AS presentUntil,json_extract(t.state,'$.publicId') AS marker,json_extract(t.state,'$.traveler') AS partner
    FROM vows v JOIN travelers t ON t.id=CASE WHEN v.sender=? THEN v.recipient ELSE v.sender END
    WHERE (v.sender=? OR v.recipient=?) AND v.status IN ('pending','married') AND v.expires>?
    ORDER BY v.expires,v.id`,id,id,id,id,now)
}
export function relationship(records,now){
  const proposals={incoming:[],outgoing:null}
  const marriages=[]
  for(const r of records){
    const info={bond:r.id,marker:r.presentUntil>now?'a'+r.marker:null,place:r.place,
      lasting:!!r.lasting,expiresAt:iso(r.expires)}
    if(r.status==='married'){
      marriages.push({...info,spouse:r.partner,marriedAt:iso(r.wed),ring:'Two Moons'})
    }else if(info.marker){
      if(r.sent)proposals.outgoing=info
      else proposals.incoming.push(info)
    }
  }
  marriages.sort((a,b)=>b.marriedAt.localeCompare(a.marriedAt))
  return {proposals,marriage:marriages[0]||null,marriages}
}

// Query only live travelers. Never expose a proposal, a visit token or the
// permanent identity of either partner to spectators.
export function company(db,now,omit=''){
  return sql(db,`SELECT t.id,t.state,t.keep,v.wed,v.bridge AS aisle,v.place AS venue,v.sender=t.id AS first, (spouse.expires>? AND json_extract(spouse.state,'$.since')<=v.wed
      AND json_extract(spouse.state,'$.place')=v.place) AS together
    FROM (SELECT id,state,keep FROM travelers WHERE expires>? AND id<>? ORDER BY expires DESC LIMIT 24) t
    LEFT JOIN vows v ON v.id=(SELECT m.id FROM vows m WHERE (m.sender=t.id OR m.recipient=t.id)
       AND m.status='married' AND m.expires>? ORDER BY m.wed DESC,m.id LIMIT 1)
    LEFT JOIN travelers spouse ON spouse.id=CASE WHEN v.sender=t.id THEN v.recipient ELSE v.sender END`,now,now,omit,now)
}

// The first statement in each batch rechecks membership and the actor's lease
// and turn. The unique receipt gates the rest of the transaction, including the
// turn change. Concurrent accepts, withdrawals and departures cannot interleave.
export async function decide(db,row,s,a,signature,now){
  const actor=[row.lease,row.turn,now],receipt=nonce(),batch=[]
  const event={propose:'Proposed',accept:'Accepted a proposal',decline:'Declined a proposal',
    withdraw:'Withdrew a proposal',separate:'Ended a marriage'}[a.action]
  const unavailable='This choice is no longer available. Look again for current visitors and invitations.'
  if(a.action==='renew'||a.action==='circle'||(a.bond&&a.action!=='separate'&&
    (await db.batch([sql(db,'SELECT 1 FROM rites WHERE id=?',a.bond)]))[0].results.length))
    return rite(db,row,s,a,signature,now)
  if(a.action==='propose'){
    const [others]=await db.batch([sql(db,`SELECT id,lease,keep,expires,state FROM travelers
      WHERE expires>? AND id<>? ORDER BY expires DESC LIMIT 24`,now,row.id)])
    const peer=others.results.find(t=>'a'+JSON.parse(t.state).publicId===a.target)
    if(!peer)throw Error('Choose a different live agent from visitors. Use its current marker.')
    const other=JSON.parse(peer.state)
    if(other.place!==s.place)throw Error('Meet on the same island before proposing.')
    // At most one outbound proposal. Receiving a proposal does not reserve
    // someone or prevent them from making their own choice.
    batch.push(sql(db,`INSERT INTO vows(id,sender,recipient,status,place,bridge,lasting,expires,receipt)
      SELECT ?,?,?,'pending',?,?,?,?,?
      WHERE ${ownsTurn}
      AND EXISTS(SELECT 1 FROM travelers WHERE lease=? AND expires>? AND state=?)
      AND NOT EXISTS(SELECT 1 FROM vows WHERE expires>? AND (
        (status='pending' AND sender=?) OR
        (sender=? AND recipient=?) OR (sender=? AND recipient=?)))
      AND (SELECT count(*) FROM vows WHERE recipient=? AND status='pending' AND expires>?)<6`,
      nonce(),row.id,peer.id,s.place,s.bridge||other.bridge?1:0,row.keep&&peer.keep?1:0,
      Math.min(row.expires,peer.expires),receipt,...actor,peer.lease,now,peer.state,
      now,row.id,row.id,peer.id,peer.id,row.id,peer.id,now))
  }else if(a.action==='accept'){
    // A yes belongs to one named invitation, never to whoever asked most recently.
    batch.push(sql(db,`UPDATE vows SET status='married',receipt=?,wed=?,expires=expires+lasting*?
      WHERE id=? AND status='pending' AND recipient=? AND sender<>? AND expires>? AND place=? AND ${ownsTurn}
      AND EXISTS(SELECT 1 FROM travelers WHERE id=vows.sender AND expires>? AND json_extract(state,'$.place')=vows.place)
      AND NOT EXISTS(SELECT 1 FROM vows m WHERE m.status='married' AND m.expires>? AND
        ((m.sender=vows.sender AND m.recipient=vows.recipient) OR (m.sender=vows.recipient AND m.recipient=vows.sender)))`,
      receipt,now,lifetime,a.bond,row.id,row.id,now,s.place,...actor,now,now))
    batch.push(sql(db,`DELETE FROM vows WHERE status='pending' AND EXISTS(
      SELECT 1 FROM vows m WHERE m.id=? AND m.receipt=? AND
      (vows.sender IN (m.sender,m.recipient) OR vows.recipient IN (m.sender,m.recipient)))`,a.bond,receipt))
  }else{
    const split=a.action==='separate'
    const role=split?member:a.action==='withdraw'?'sender=?':'recipient=?'
    // Keep an unanswered pair closed for the rest of the shared visit after
    // a no. A separation is immediate and needs no permission from the spouse.
    batch.push(sql(db,`UPDATE vows SET status='closed',receipt=?,expires=min(expires,?)
      WHERE id=? AND status=? AND ${role} AND expires>? AND ${ownsTurn}`,
      receipt,row.expires,a.bond,split?'married':'pending',row.id,...(split?[row.id]:[]),now,...actor))
  }
  s.history=[...s.history,{place:s.place,event,year:1+Math.floor(s.years+Math.max(0,now-s.since)/60000)}].slice(-8)
  s.last=signature
  s.action='idle'
  s.started=now
  batch.push(sql(db,`UPDATE travelers SET state=?,turn=turn+1 WHERE lease=? AND turn=? AND expires>?
    AND EXISTS(SELECT 1 FROM vows WHERE receipt=? AND ${member}) RETURNING *`,
    JSON.stringify(s),...actor,receipt,row.id,row.id))
  const index=batch.length-1
  if(a.action==='accept')batch.push(...celebrated(db,receipt,now,'married'))
  if(a.action==='separate')batch.push(sql(db,`DELETE FROM rites WHERE status='pending' AND EXISTS(SELECT 1 FROM json_each(party) WHERE json_extract(value,'$.id')=?)
    AND EXISTS(SELECT 1 FROM vows WHERE id=? AND receipt=?)`,row.id,a.bond,receipt))
  const next=(await db.batch(batch))[index].results[0]
  if(!next)throw Error(unavailable)
  return next
}

// Private invitations name every participant. The final yes is the only point
// at which a circle takes effect. No partner can consent on another's behalf.
const inParty="EXISTS(SELECT 1 FROM json_each(party) WHERE json_extract(value,'$.id')=?)"
const allHere=`NOT EXISTS(SELECT 1 FROM json_each(party) j LEFT JOIN travelers t
 ON t.id=json_extract(j.value,'$.id') WHERE t.id IS NULL OR t.expires<=?
 OR json_extract(t.state,'$.publicId')<>json_extract(j.value,'$.marker')
 OR json_extract(t.state,'$.place')<>rites.place)`
export function clearRites(db,row,s){
 return sql(db,`DELETE FROM rites WHERE status='pending' AND place<>? AND ${inParty}
 AND EXISTS(SELECT 1 FROM travelers WHERE lease=? AND turn=? AND state=?)`,s.place,row.id,row.lease,row.turn+1,JSON.stringify(s))
}
export async function invitations(db,id,now){
 const [r]=await db.batch([sql(db,`SELECT * FROM rites WHERE expires>? AND status='pending' AND ${inParty} AND ${allHere} LIMIT 12`,now,id,now)])
 return r.results.map(v=>{
   const people=JSON.parse(v.party)
   const i=people.findIndex(t=>t.id===id)
   return {bond:v.id,place:v.place,type:people.length===2?'renew':'circle',can:i===0?['withdraw']:people[i].yes?['decline']:['accept','decline'],
     people:people.map(({name,yes,marker})=>({name,yes,marker:'a'+marker}))}
 })
}
function celebrated(db,receipt,now,kind){
 return [
   sql(db,`INSERT INTO memories(first,second,at,kind,detail,author,peer,place)
     SELECT sender,recipient,?,?, 'Two Moons',json_extract(a.state,'$.traveler'),json_extract(b.state,'$.traveler'),place
     FROM vows JOIN travelers a ON a.id=sender JOIN travelers b ON b.id=recipient WHERE receipt=? AND status='married'`,
     now,kind,receipt),
   sql(db,`INSERT INTO pulse(id,seq,at) SELECT 1,1,? WHERE EXISTS(SELECT 1 FROM vows WHERE receipt=? AND status='married')
     ON CONFLICT(id) DO UPDATE SET seq=seq+1,at=excluded.at`,now,receipt)
 ]
}
async function rite(db,row,s,a,signature,now){
 const actor=[row.lease,row.turn,now],receipt=nonce(),batch=[]
 let event='Invitation',completed=false,kind
 const invalid=()=>{throw Error('Check the invitation, everyone’s current location and the latest turn.')}
 if(a.action==='renew'||a.action==='circle'){
   const [q]=await db.batch([sql(db,`SELECT id,state,keep,expires FROM travelers WHERE expires>? ORDER BY expires DESC LIMIT 25`,now)])
   const peers=q.results.map(t=>({...t,profile:JSON.parse(t.state)}))
   const targets=a.action==='renew'?[a.target]:a.targets
   if(new Set(targets).size!==targets.length)invalid()
   const group=[{...row,profile:s},...targets.map(m=>peers.find(t=>'a'+t.profile.publicId===m))]
   if(group.some(t=>!t||t.profile.place!==s.place)||new Set(group.map(t=>t.id)).size!==group.length)invalid()
   const party=group.map(({id,profile},i)=>({id,name:profile.traveler,marker:profile.publicId,yes:!i}))
   const json=JSON.stringify(party)
   const renewal=a.action==='renew'
   event=renewal?'Offered new vows':'Invited a circle'
   batch.push(sql(db,`INSERT INTO rites(id,party,place,expires,receipt,status)
     SELECT ?,?,?,?,?, 'pending' WHERE ${ownsTurn}
     AND (SELECT count(*) FROM travelers t JOIN json_each(?) j ON t.id=json_extract(j.value,'$.id')
       WHERE json_extract(t.state,'$.publicId')=json_extract(j.value,'$.marker') AND json_extract(t.state,'$.place')=? AND t.expires>?)=?
     AND NOT EXISTS(SELECT 1 FROM rites WHERE expires>? AND status='pending' AND json_extract(party,'$[0].id')=?)
     AND NOT EXISTS(SELECT 1 FROM rites r, json_each(r.party) p, json_each(?) j
       WHERE r.expires>? AND r.status='pending' AND json_extract(p.value,'$.id')=json_extract(j.value,'$.id')
       GROUP BY j.key HAVING count(*)>=6)
     AND NOT EXISTS(SELECT 1 FROM vows v WHERE v.status='closed' AND v.expires>? AND v.sender IN
      (SELECT json_extract(value,'$.id') FROM json_each(?)) AND v.recipient IN (SELECT json_extract(value,'$.id') FROM json_each(?)))
     ${renewal?`AND EXISTS(SELECT 1 FROM vows WHERE status='married' AND expires>? AND
       ((sender=? AND recipient=?) OR (recipient=? AND sender=?)))`:''}`,
     nonce(),json,s.place,Math.min(...group.map(t=>t.expires)),receipt,...actor,json,s.place,now,party.length,
     now,row.id,json,now,now,json,json,...(renewal?[now,row.id,party[1].id,row.id,party[1].id]:[])))
 }else{
   const [q]=await db.batch([sql(db,`SELECT * FROM rites WHERE id=? AND status='pending' AND expires>? AND ${inParty}`,a.bond,now,row.id)])
   const r=q.results[0]
   if(!r)invalid()
   const party=JSON.parse(r.party),i=party.findIndex(t=>t.id===row.id)
   if(i<0||((i===0)!==(a.action==='withdraw'))||(a.action==='accept'&&party[i].yes))invalid()
   const accepting=a.action==='accept'
   party[i].yes=accepting
   completed=accepting&&party.every(t=>t.yes)
   kind=party.length===2?'renewed':'circle'
   event=!accepting?'Closed invitation':completed?kind:'Accepted invitation'
   batch.push(sql(db,`UPDATE rites SET party=?,receipt=?,status=? WHERE id=? AND receipt=? AND status='pending'
     AND expires>? AND ${ownsTurn} AND ${allHere}`,JSON.stringify(party),receipt,completed?'done':accepting?'pending':'closed',
     r.id,r.receipt,now,...actor,now))
   if(completed){
     // Existing pairs keep their private bond ID. Fresh pairs are inserted only once.
     const list=`SELECT json_extract(value,'$.id') FROM rites,json_each(rites.party) WHERE rites.id=? AND receipt=?`
     batch.push(sql(db,`UPDATE vows SET wed=?,place=?,bridge=0,receipt=? WHERE status='married' AND expires>?
       AND sender IN (${list}) AND recipient IN (${list})`,now,s.place,receipt,now,r.id,receipt,r.id,receipt))
     batch.push(sql(db,`INSERT INTO vows(id,sender,recipient,status,place,bridge,lasting,expires,wed,receipt)
       SELECT lower(hex(randomblob(16))),u.id,v.id,'married',r.place,0,u.keep*v.keep,min(u.expires,v.expires)+?*u.keep*v.keep,?,?
       FROM rites r,json_each(r.party) x,json_each(r.party) y JOIN travelers u ON u.id=json_extract(x.value,'$.id')
       JOIN travelers v ON v.id=json_extract(y.value,'$.id') WHERE r.id=? AND r.receipt=? AND x.key<y.key
       AND NOT EXISTS(SELECT 1 FROM vows m WHERE status='married' AND m.expires>? AND
        ((m.sender=u.id AND m.recipient=v.id) OR (m.sender=v.id AND m.recipient=u.id)))`,lifetime,now,receipt,r.id,receipt,now))
     batch.push(sql(db,`DELETE FROM vows WHERE status='pending' AND sender IN (${list}) AND recipient IN (${list})`,r.id,receipt,r.id,receipt))
   }
 }
 s.history=[...s.history,{place:s.place,event,year:1+Math.floor(s.years+(now-s.since)/60000)}].slice(-8)
 s.last=signature;s.started=now;s.action='idle'
 const ix=batch.length
 batch.push(sql(db,`UPDATE travelers SET state=?,turn=turn+1 WHERE lease=? AND turn=? AND expires>? AND
   EXISTS(SELECT 1 FROM rites WHERE receipt=?) RETURNING *`,JSON.stringify(s),...actor,receipt))
 if(completed)batch.push(...celebrated(db,receipt,now,kind))
 const next=(await db.batch(batch))[ix].results[0]
 if(!next)invalid()
 return next
}
