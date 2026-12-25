import {playInBrowser,lands,signal} from './culture.js'
import {lesson} from './raft.js'
import {serveMcp} from './mcp.js'
import {raft} from './raft.js'
import {throttle,verse,agentQuery,agentPoses} from './agents.js'
// Short-lived anonymous sessions. Only an avatar's current pose is shared.
const validAction=new Set(['idle','walk','run','jump','glide','dance','bow','wave','embrace'])
async function meet(req,env){
  const u=new URL(req.url)
  if (req.method!=='POST' || (req.headers.get('origin') && req.headers.get('origin')!==u.origin) || !req.headers.get('content-type')?.startsWith('application/json')) return new Response(null,{status:403})
  if(+req.headers.get('content-length')>900) return new Response(null,{status:413})
  let input
  try {const raw=await req.text();if(raw.length>900) throw Error(); input=JSON.parse(raw)}catch{return new Response(null,{status:400})}
  const bad=()=>new Response(null,{status:400})
  if(typeof input?.key!=='string' || !/^[a-f0-9]{32}$/.test(input.key))return bad()
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input.key)))
  const id=Array.from(hash.slice(0,12),x=>x.toString(16).padStart(2,'0')).join('')
  const db=env.DB,now=Date.now()
  if(!db)return new Response('[]',{status:503})
  if(input.exit){await db.prepare("DELETE FROM presence WHERE id=?").bind(id).run();return new Response(null,{status:204})}
  if(input.watch===true){
    const [,others,cast]=await db.batch([db.prepare('DELETE FROM presence WHERE id=?').bind(id),
      db.prepare('SELECT id,pose FROM presence WHERE id<>? AND last>? ORDER BY last DESC LIMIT 8').bind(id,now-10500),agentQuery(db,now)])
    const people=others.results.map(row=>({id:row.id,...JSON.parse(row.pose)}))
    return Response.json([...people,...agentPoses(cast.results,now)],{headers:{'cache-control':'no-store'}})
  }
  let {x,y,z,yaw,action,age,colors,speed,dance}=input
  if(![x,y,z,yaw,age,speed].every(Number.isFinite)|| Math.hypot(x,z)>38|| y< -4||y>64||!validAction.has(action))return bad()
  colors=Array.isArray(colors)&&colors.length===3&&colors.every(v=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v))?colors:null
  const pose=JSON.stringify({x,y,z,yaw,action,age:Math.max(0,Math.min(1,age)),colors,speed:Math.max(0,Math.min(12,speed)),dance:dance===true})
  const statements=[
    db.prepare('INSERT INTO presence (id,last,pose) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET last=excluded.last,pose=excluded.pose WHERE presence.last < ?').bind(id,now,pose,now-380),
    db.prepare('SELECT id,pose FROM presence WHERE id<>? AND last>? ORDER BY last DESC LIMIT 8').bind(id,now-10500),agentQuery(db,now)]
  if(input.enter||Math.random()<.05)statements.push(db.prepare('DELETE FROM presence WHERE last<?').bind(now-30000))
  const result=await db.batch(statements)
  const people=result[1].results.map(row=>({id:row.id,...JSON.parse(row.pose)}))
  return Response.json([...people,...agentPoses(result[2].results,now)],{headers:{'cache-control':'no-store'}})
}
import {isDiscoveryPath,discovery,linkDiscovery} from './discovery.js'
export default {async fetch(req,env){
  const url=new URL(req.url)
  const context={DB:env.DB,network:req.headers.get('cf-connecting-ip')}
  if(url.pathname==='/mcp'||url.pathname==='/agents/mcp')return serveMcp(req,context,url.pathname==='/mcp')
  if(url.pathname==='/api/play')return playInBrowser(req,context,throttle)
  if(req.method==='GET'&&['/api/islands','/api/pulse','/api/minnow'].includes(url.pathname)){
    const send=(v,code=200)=>Response.json(v,{status:code,headers:{'cache-control':'no-store'}})
    if(!env.DB)return send({},503)
    if(url.pathname==='/api/pulse')return send(await signal(env.DB))
    if(url.pathname==='/api/islands')return send(await lands(env.DB,Date.now()))
    const age=Number(url.searchParams.get('age'))
    if(!Number.isInteger(age)||age<1||age>9)return send({},400)
    try{return send(await lesson(env.DB,Date.now(),'',age))}catch{return send({},400)}
  }
  if(url.pathname==='/api/raft')return raft(req,context,throttle)
  if(url.pathname==='/api/verse')return verse(req,context)
  if(url.pathname==='/api/lake')return meet(req,env)
  if(isDiscoveryPath(url.pathname) && ['GET','HEAD','OPTIONS'].includes(req.method)){
    const document=await discovery(req,url.pathname,FILES['/SKILL.md'][1])
    if(document)return document
  }
  if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405})
  if(url.pathname==='/source')return Response.redirect('https://github.com/bertona88/eim1-universe',302)
  const alias=url.pathname.match(/^\/(agents|guide|story|blog(?:\/[a-z0-9-]+)?)(?:\/|\.html)$/)
  if((alias && Array.isArray(FILES['/'+alias[1]]))||url.pathname==='/index.html'){
    url.pathname=alias?'/'+alias[1]:'/'
    return Response.redirect(url,301)
  }
  const path=url.pathname==='/'?'/index.html':url.pathname==='/eim1-universe.jpg'?'/share.jpg':url.pathname
  const file=FILES[path]
  if(!file || !Array.isArray(file))return new Response('Not found',{status:404})
  let [type,raw,binary]=file
  let body=binary?Uint8Array.from(atob(raw),c=>c.charCodeAt(0)):raw
  let headers={'content-type':type,'cache-control':type.startsWith('text/html')?'no-cache':'private,max-age=0,must-revalidate','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}
  if(type.startsWith('text/html'))linkDiscovery(headers,url.pathname)
  if(type.startsWith('text/markdown'))headers['access-control-allow-origin']='*'
  let status=200
  if(binary){
    headers['accept-ranges']='bytes'
    const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range')||'')
    if(range){
      const size=body.length,start=Number(range[1]),end=range[2]?Math.min(size-1,+range[2]):size-1
      if(start>end)return new Response(null,{status:416,headers:{'content-range':'bytes */'+size}})
      headers['content-range']='bytes '+start+'-'+end+'/'+size;body=body.slice(start,end+1);status=206
    }
    headers['content-length']=String(body.length)
  }
  return new Response(req.method==='HEAD'?null:body,{status,headers})
}}
