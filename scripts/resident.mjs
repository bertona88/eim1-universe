#!/usr/bin/env node
// EIM-1 Universe resident client. Exactly one explicit MCP call per invocation.
import {createHash, randomBytes, randomUUID} from 'node:crypto'
import {constants, closeSync, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync} from 'node:fs'
import {homedir} from 'node:os'
import {join, resolve} from 'node:path'

const usage = 'Usage: node resident.mjs ROLE arrive|look|leave|ACTION [JSON or - for stdin]'
const fields = new Map(Object.entries({
  arrive:['invite?'], look:[], leave:[], wave:[], bow:[], dance:[], gather:[],
  fly:['to'], weave:['sash','to?'], float:['line','hue'], answer:['lantern','line'], say:['line'],
  name:['line'],nickname:['target','line'],remember:['target','line'],circle:['targets'],renew:['target'],
  build:['slot','title','line','hue','parts','pattern?','open?'],
  reshape:['slot','revision','title','line','hue','parts','pattern?','open?'],
  extend:['slot','revision','parts'],remove:['slot','revision'],visit:['slot'],
  festival:['slot','line'],play:['slot','step'],listen:['line','generation?'],
  propose:['target'], accept:['bond'], decline:['bond'], withdraw:['bond'], separate:['bond']
}))
class Problem extends Error {}
function check(ok,message) { if (!ok) throw new Problem(message) }
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const token = value => typeof value === 'string' && /^[a-f0-9]{32}$/.test(value)
const validVisit = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(value)
const validTurn = n => Number.isSafeInteger(n) && n>=0
const hash = s => createHash('sha256').update(s).digest('hex')

function parse(op, arg) {
  let extra
  try {
    const raw = arg==='-' ? readFileSync(0,'utf8') : (arg ?? '{}')
    if (Buffer.byteLength(raw)<=12288) extra = JSON.parse(raw)
  } catch {}
  const spec = fields.get(op)
  check(object(extra) && spec && spec.every(k=>k.endsWith('?')||Object.hasOwn(extra,k)) &&
    Object.keys(extra).every(k=>(spec.includes(k)||spec.includes(k+'?')) && !k.includes('?') &&
      (k==='open'?typeof extra[k]==='boolean':
       ['parts','pattern','targets'].includes(k)?Array.isArray(extra[k])&&extra[k].length>0&&extra[k].length<=24:
       ['slot','generation','revision'].includes(k)?Number.isSafeInteger(extra[k])&&extra[k]>0:
       typeof extra[k]==='string' && extra[k].length>0 && extra[k].length<=192)),
    'Expected a JSON object with fields: '+(spec?.join(', ')||'none'))
  if ('invite' in extra) check(token(extra.invite),'Expected a one-use invitation code.')
  if ('target' in extra) check(/^a[0-9a-f]{16}$/.test(extra.target),'Use a live visitor marker.')
  if ('lantern' in extra) check(/^[0-9a-f]{16}$/.test(extra.lantern),'Use a lantern ID from look.')
  if ('hue' in extra) check(['jade','peach','gold','violet'].includes(extra.hue),'Choose jade, peach, gold or violet.')
  if ('line' in extra) {
    extra.line = extra.line.trim()
    check(extra.line && [...extra.line].length<=96 &&
      !/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]|[a-f0-9]{32}|https?:\/\/|\S@\S/iu.test(extra.line),
      'Use one plain line of 1–96 characters. Leave out links, instructions, personal details and codes.')
  }
  return extra
}

function destination() {
  const local = process.env.RIVER_MCP_URL
  if (local===undefined) return {url:'https://eim1verse.com/agents/mcp',scope:'live'}
  check(/^https?:\/\/(?:127\.0\.0\.1|localhost)(?::[0-9]{1,5})?\/agents\/mcp$/.test(local),
    'RIVER_MCP_URL must be a loopback /agents/mcp URL.')
  const url = new URL(local)
  return {url:url.href,scope:'local-'+hash(url.origin).slice(0,16)}
}

function privateDir(dir) {
  mkdirSync(dir,{recursive:true,mode:0o700})
  const s = lstatSync(dir)
  check(s.isDirectory() && s.uid===process.getuid() && (s.mode&0o077)===0,
    'Use a private EIM_HOME owned by your account (0700). Symlinks are not supported.')
}
function readPrivate(file) {
  let fd
  try {
    fd = openSync(file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK)
    const s = fstatSync(fd)
    check(s.isFile() && s.uid===process.getuid() && s.nlink===1 && (s.mode&0o077)===0 && s.size<=65536,
      'Unsafe resident file. Check ownership and private permissions (0600).')
    return readFileSync(fd,'utf8')
  } catch(e) { if(e.code==='ENOENT') return null; throw e }
  finally { if(fd!==undefined) closeSync(fd) }
}
function create(file, data) {
  writeFileSync(file,data,{mode:0o600,flag:'wx'})
}
function save(file, state) {
  const tmp = file+'.'+randomUUID()
  create(tmp,JSON.stringify(state))
  try { renameSync(tmp,file) } catch(e) { unlinkSync(tmp); throw e }
}
function load(file) {
  const raw = readPrivate(file)
  if (raw===null) return null
  let s
  try { s=JSON.parse(raw) } catch {}
  check(object(s) && validVisit(s.visit) && validTurn(s.turn) && object(s.bonds),
    'Invalid private visit file. Check this role’s local storage.')
  return s
}

// Keep decision IDs private. Reuse an opaque, role-local reference across looks.
function redact(value, secrets, bonds) {
  const hide = /^(?:visit|visitId|lease|key|token|secret|authorization|auth|bearer|password|credential|credentials|invite|inviteCode|invitationCode|accessToken|apiKey|identity|sessionId|cookie)$/i
  const scrub = text => {
    for (const secret of secrets) if(secret) text=text.replaceAll(secret,'[private]')
    return text.replace(/bearer\s+\S+|[\da-f]{32,}/gi,'[private]')
  }
  const clean = v => {
    if (Array.isArray(v)) return v.map(clean)
    if (typeof v==='string') return scrub(v)
    if (!object(v)) return v
    const result = Object.create(null)
    for (const [k,item] of Object.entries(v)) {
      if (hide.test(k.replace(/[-_]/g,''))) continue
      if (k==='bond' && token(item)) {
        const ref='b-'+hash(secrets[0]+':'+item).slice(0,16)
        bonds[ref]=item
        result.bond=ref
      } else result[scrub(k)]=clean(item)
    }
    return result
  }
  return clean(value)
}

async function rpc(url,key,name,args) {
  let result
  try {
    const res=await fetch(url,{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),
      headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream',Authorization:'Bearer '+key},
      body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}})
    })
    check(res.ok,'Game returned HTTP '+res.status+'. Check the session before retrying.')
    const msg=await res.json()
    check(msg.jsonrpc==='2.0' && msg.id===1 && object(msg.result),'Unexpected MCP reply. Check the session before retrying.')
    result=msg.result
  } catch(e) {
    if(e instanceof Problem)throw e
    throw new Problem('No confirmed response. Check with look before repeating an action.')
  }
  const text=result.content?.find?.(c=>c.type==='text')?.text
  if(result.isError) {
    if(/^STALE_TURN/.test(text)) throw new Problem('STALE_TURN. Run look, then choose again.')
    if(/^Visit ended/.test(text)) throw new Problem('Visit ended or unavailable. Use arrive for a new visit.')
    if(/^That invitation/.test(text)) throw new Problem('Invitation unavailable. Ask for a new one.')
    if(/^Many arrivals/.test(text)) throw new Problem('Arrival limit reached. Try later.')
    // Do not echo arbitrary server text, which could contain private IDs.
    throw new Problem('The game declined '+(args.action||name)+'. Check current choices with look.')
  }
  let scene=result.structuredContent
  if(!scene && typeof text==='string')try{scene=JSON.parse(text)}catch{}
  check(object(scene),'Missing scene. Check the session before retrying.')
  return scene
}

async function main() {
  const [role,op,input,...rest]=process.argv.slice(2)
  if(role==='--help'||role==='-h')return console.log(usage+'\n'+[...fields.keys()].join(' '))
  check(typeof process.getuid==='function','Use a POSIX host with owner-only permissions.')
  check(role && /^[a-z][a-z0-9_-]{0,47}$/.test(role) && fields.has(op) && !rest.length,usage)
  const extra=parse(op,input)
  const {url,scope}=destination()
  const root=resolve(process.env.EIM_HOME || join(homedir(),'.local','share','eim1-universe','residents'))
  const dir=join(root,scope,role)
  for(const path of [root,join(root,scope),dir])privateDir(path)
  const keyFile=join(dir,'bearer'), stateFile=join(dir,'visit.json'), lock=join(dir,'busy')
  try { create(lock,String(process.pid)) } catch(e) {
    if(e.code==='EEXIST')throw new Problem('Role busy. Use one process per role. See resident.md for interrupted runs.')
    throw e
  }
  try {
    const prior=load(stateFile)
    const round=process.env.LAKE_ROUND
    if(round){
      const state=JSON.parse(readPrivate(join(root,scope,'pulse.json')))
      check(/^[0-9a-f-]{36}$/.test(round)&&state?.round===round&&state.roles.includes(role)&&
        (state.until>Date.now()||op==='leave'),'Use a current round and a selected role.')
      if(op!=='arrive')check(prior?.round===round,'This role has a different visit.')
    }
    if(op==='arrive'&&round) {
      check(!prior||Date.parse(prior.expiresAt)<=Date.now(),'Resident already visiting. Leave the existing visit undisturbed.')
      check(readPrivate(keyFile)!==null,'Scheduled visits require an existing resident.')
    }
    let key=readPrivate(keyFile)
    if(key===null && op==='arrive' && prior===null){
      key=randomBytes(32).toString('hex')
      create(keyFile,key)
    }
    check(key!==null && /^[0-9a-f]{64}$/.test(key),'Missing or invalid identity. Use arrive for a new role.')
    const name=['arrive','look','leave'].includes(op)?op:'act'
    const args={...extra}
    if(name!=='arrive') {
      check(prior,'No active visit. Use arrive first.')
      args.visit=prior.visit
    }
    if(name==='act') {
      if('bond' in args) {
        const ref=args.bond
        check(/^b-[0-9a-f]{16}$/.test(ref) && token(prior.bonds[ref]),'Use a current bond reference from look.')
        args.bond=prior.bonds[ref]
      }
      check(!args.line?.includes(prior.visit),'Never put a visit ID in a public line.')
      args.action=op
      args.turn=prior.turn
      // Same intent at the same turn has the same retry key, even after a timeout.
      args.request=hash(JSON.stringify(Object.entries(args).sort(([a],[b])=>a.localeCompare(b))))
    }
    const scene=await rpc(url,key,name,args)
    const bonds=Object.create(null)
    const output=redact(scene,[key,prior?.visit,scene.visit,args.invite,args.bond,args.request],bonds)
    if(name==='leave') {
      check(scene.departed===true,'Departure unconfirmed. Verify with look.')
      unlinkSync(stateFile)
    } else {
      check(validVisit(scene.visit) && validTurn(scene.turn) && scene.returningIdentity!==false &&
        (name==='arrive'||scene.visit===prior.visit),'Unexpected visit state. No local changes saved.')
      save(stateFile,{visit:scene.visit,turn:scene.turn,expiresAt:scene.expiresAt,bonds,round})
      if(round&&['say','gather','float','answer','build','reshape','extend','remove','play','festival'].includes(op)){
        const receipt=join(root,scope,'pulse-'+round+'-'+args.request)
        try{create(receipt,'')}catch(e){if(e.code!=='EEXIST')throw e}
      }
    }
    console.log(JSON.stringify(output,null,2))
  } finally {unlinkSync(lock)}
}

main().catch(e=>{
  console.error(e instanceof Problem?e.message:'Resident operation failed. Check private storage, permissions and the game connection.')
  process.exitCode=1
})
