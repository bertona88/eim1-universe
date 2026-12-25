#!/usr/bin/env node
// Node 22+. One JSON-RPC message per line. Only the HTTP transport sees the key.
import {randomBytes} from 'node:crypto'
import {mkdirSync, lstatSync, readFileSync, writeFileSync} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'

const override = process.env.RIVER_MCP_URL
const endpoint = override ?? 'https://eim1verse.com/agents/mcp'
if (override!==undefined && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?\/agents\/mcp$/.test(override)) {
  console.error('RIVER_MCP_URL must point to /agents/mcp on localhost or 127.0.0.1.')
  process.exit(1)
}

function privatePath(path, directory) {
  const stat = lstatSync(path)
  if (directory ? !stat.isDirectory() : (!stat.isFile() || stat.nlink!==1 || stat.size!==64)) throw Error()
  if (process.platform!=='win32' && (stat.uid!==process.getuid() || (stat.mode & 0o077)!==0)) throw Error()
}
function travelerKey() {
  // Keep the original key directory so returning players keep their traveler.
  const dir = join(homedir(),'.river-of-years')
  const file = join(dir,override===undefined ? 'traveler.key' : 'local-test.key')
  mkdirSync(dir,{recursive:true,mode:0o700})
  privatePath(dir,true)
  try {
    writeFileSync(file,randomBytes(32).toString('hex'),{flag:'wx',mode:0o600})
  } catch (error) {
    if (error.code!=='EEXIST') throw error
  }
  privatePath(file,false)
  const key = readFileSync(file,'utf8')
  if (!/^[0-9a-f]{64}$/.test(key)) throw Error()
  return key
}

let key
try { key = travelerKey() } catch {
  console.error('Cannot open private EIM-1 Universe traveler key. Check ~/.river-of-years ownership and permissions.')
  process.exit(1)
}

const output = message => process.stdout.write(JSON.stringify(message)+'\n')
const fail = (id,code,message) => output({jsonrpc:'2.0',id,error:{code,message}})
async function forward(line) {
  let msg
  try { msg = JSON.parse(line) } catch { return fail(null,-32700,'Parse error') }
  if (!msg || msg.jsonrpc!=='2.0' || typeof msg.method!=='string') return fail(null,-32600,'Invalid request')
  const notify = !Object.hasOwn(msg,'id')
  if (!notify && !(Number.isSafeInteger(msg.id) || (typeof msg.id==='string' && msg.id.length<=256))) return fail(null,-32600,'Invalid id')
  try {
    const res = await fetch(endpoint,{
      method:'POST', redirect:'error', signal:AbortSignal.timeout(20000),
      headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream',Authorization:'Bearer '+key},
      body:line
    })
    if (notify) { await res.body?.cancel(); return }
    if (!res.ok || !res.headers.get('content-type')?.startsWith('application/json')) {
      await res.body?.cancel()
      return fail(msg.id,-32000,'EIM-1 Universe returned HTTP '+res.status)
    }
    const raw = await res.text()
    const reply = JSON.parse(raw)
    if (reply?.jsonrpc!=='2.0' || reply.id!==msg.id || JSON.stringify(reply).includes(key) ||
        (Object.hasOwn(reply,'result')===Object.hasOwn(reply,'error'))) throw Error()
    output(reply)
  } catch {
    if (!notify) fail(msg.id,-32000,'EIM-1 Universe is unavailable. Retry the same request.')
  }
}

// Bound input even if a client never sends a newline. Preserve request order.
const buffer = Buffer.alloc(16384)
let size = 0
async function flush() {
  if (size>buffer.length) fail(null,-32600,'Request too large')
  else if (size) await forward(buffer.toString('utf8',0,size))
  size = 0
}
for await (const chunk of process.stdin) {
  for (const byte of chunk) {
    if (byte===10) await flush()
    else if (size<buffer.length) buffer[size++]=byte
    else size=buffer.length+1
  }
}
await flush()
