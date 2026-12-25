// Invitations are private to the two visits. Only a committed marriage affects
// other visitors' views. A single shared row makes consent and ending symmetric.
const lifetime=180*86400000
const sql=(db,query,...args)=>db.prepare(query).bind(...args)
const nonce=()=>crypto.randomUUID().replaceAll('-','')
const member='(sender=? OR recipient=?)'
const ownsTurn='EXISTS(SELECT 1 FROM travelers WHERE lease=? AND turn=? AND expires>?)'
const iso=ms=>new Date(ms).toISOString()
export const decisions=['propose','accept','decline','withdraw','separate']

// Called in the same transaction as a lease change. An invalid arrival must
// never cancel the current visit's proposal or change its marriage.
export function endVisitVows(db,id,lease,now){
  const guard='EXISTS(SELECT 1 FROM travelers WHERE id=? AND lease=?)'
  return [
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
  let marriage=null
  for(const r of records){
    const info={bond:r.id,marker:r.presentUntil>now?'a'+r.marker:null,place:r.place,
      lasting:!!r.lasting,expiresAt:iso(r.expires)}
    if(r.status==='married'){
      marriage={...info,spouse:r.partner,marriedAt:iso(r.wed),ring:'Two Moons'}
    }else if(info.marker){
      if(r.sent)proposals.outgoing=info
      else proposals.incoming.push(info)
    }
  }
  return {proposals,marriage}
}

// Query only live travelers. Never expose a proposal, a visit token or the
// permanent identity of either partner to spectators.
export function company(db,now,omit=''){
  return sql(db,`SELECT t.state,t.keep,v.wed,v.bridge AS aisle,v.place AS venue,v.sender=t.id AS first, (spouse.expires>? AND json_extract(spouse.state,'$.since')<=v.wed
      AND json_extract(spouse.state,'$.place')=v.place) AS together
    FROM (SELECT id,state,keep FROM travelers WHERE expires>? AND id<>? ORDER BY expires DESC LIMIT 24) t
    LEFT JOIN vows v ON (v.sender=t.id OR v.recipient=t.id) AND v.status='married' AND v.expires>?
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
        (status='married' AND (sender IN (?,?) OR recipient IN (?,?))) OR
        (status='pending' AND sender=?) OR
        (sender=? AND recipient=?) OR (sender=? AND recipient=?)))
      AND (SELECT count(*) FROM vows WHERE recipient=? AND status='pending' AND expires>?)<6`,
      nonce(),row.id,peer.id,s.place,s.bridge||other.bridge?1:0,row.keep&&peer.keep?1:0,
      Math.min(row.expires,peer.expires),receipt,...actor,peer.lease,now,peer.state,
      now,row.id,peer.id,row.id,peer.id,row.id,row.id,peer.id,peer.id,row.id,peer.id,now))
  }else if(a.action==='accept'){
    // A yes belongs to one named invitation, never to whoever asked most recently.
    batch.push(sql(db,`UPDATE vows SET status='married',receipt=?,wed=?,expires=expires+lasting*?
      WHERE id=? AND status='pending' AND recipient=? AND sender<>? AND expires>? AND place=? AND ${ownsTurn}
      AND EXISTS(SELECT 1 FROM travelers WHERE id=vows.sender AND expires>? AND json_extract(state,'$.place')=vows.place)
      AND NOT EXISTS(SELECT 1 FROM vows m WHERE m.status='married' AND m.expires>? AND
        (m.sender IN (vows.sender,vows.recipient) OR m.recipient IN (vows.sender,vows.recipient)))`,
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
  const next=(await db.batch(batch)).at(-1).results[0]
  if(!next)throw Error(unavailable)
  return next
}
