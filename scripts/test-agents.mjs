// Run after npm run build. Each preview has a fresh in-memory database.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {once} from 'node:events'
import {createServer} from 'node:net'
import {createInterface} from 'node:readline'
import {isDeepStrictEqual} from 'node:util'

const host = '127.0.0.1'
const probe = createServer().listen(0, host)
await once(probe, 'listening')
const {port} = probe.address()
await new Promise(resolve => probe.close(resolve))
const origin = `http://${host}:${port}`
const preview = spawn(process.execPath, ['scripts/preview.mjs'], {
  cwd: new URL('../', import.meta.url),
  env: {...process.env, PORT: String(port)},
  stdio: ['ignore', 'pipe', 'ignore'],
})
const lines = createInterface({input: preview.stdout})
const stopped = once(preview, 'exit')
const hex = bytes => randomBytes(bytes).toString('hex')
const browser = hex(16), stranger = hex(16), alice = hex(32), bob = hex(32)
const privateKeys = [browser, stranger, alice, bob]
const visits = new Set()
const protocol = '2025-03-26'

async function post(path, body, headers = {}) {
  const response = await fetch(origin + path, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
    headers: {'Content-Type': 'application/json', ...headers},
    body: JSON.stringify(body),
  })
  const raw = await response.text()
  // Never include response bodies or credentials in assertion messages.
  for (const key of privateKeys) assert.ok(!raw.includes(key), path + ' leaked a private key')
  if (path !== '/agents/mcp') {
    for (const visit of visits) assert.ok(!raw.includes(visit), path + ' leaked a visit')
  }
  assert.ok(response.ok, `${path} returned HTTP ${response.status}`)
  return {raw, headers: response.headers}
}

function parse(raw) {
  try { return JSON.parse(raw) }
  catch { assert.fail('Expected a JSON response') }
}

async function browserCall(path, body) {
  return parse((await post('/api/' + path, body)).raw)
}

async function connect(key) {
  const headers = {Accept: 'application/json, text/event-stream'}
  if (key) headers.Authorization = 'Bearer ' + key
  let id = 0
  async function rpc(method, params, notification = false) {
    const request = {jsonrpc: '2.0', method, params}
    if (!notification) request.id = ++id
    const reply = await post('/agents/mcp', request, headers)
    if (notification) return
    const session = reply.headers.get('mcp-session-id')
    if (session) headers['MCP-Session-Id'] = session
    const sse = reply.headers.get('content-type')?.includes('text/event-stream')
    const message = sse
      ? reply.raw.split(/\r?\n/).filter(line => line.startsWith('data:'))
          .map(line => parse(line.slice(5))).find(event => event.id === id)
      : parse(reply.raw)
    assert.ok(message?.jsonrpc === '2.0' && message.id === id && message.result,
      method + ' failed or returned an invalid envelope')
    return message.result
  }
  const init = await rpc('initialize', {
    protocolVersion: protocol, capabilities: {},
    clientInfo: {name: 'river-integration-test', version: '1.0'},
  })
  assert.ok(init.protocolVersion === protocol && init.capabilities?.tools, 'MCP handshake')
  headers['MCP-Protocol-Version'] = protocol
  await rpc('notifications/initialized', {}, true)
  const {tools} = await rpc('tools/list', {})
  for (const name of ['arrive', 'look', 'act', 'leave']) {
    assert.ok(tools.some(t => t.name === name && t.inputSchema?.type === 'object'), 'Missing tool ' + name)
  }
  return async function call(name, args = {}, expectError = false) {
    const result = await rpc('tools/call', {name, arguments: args})
    assert.equal(result.isError === true, expectError, name + (expectError ? ' should fail' : ' should succeed'))
    if (expectError) return
    const state = parse(result.content?.find(block => block.type === 'text')?.text)
    if (name === 'arrive') {
      assert.ok(state.traveler && state.place && state.turn != null && typeof state.visit === 'string' && state.visit,
        'Arrival missing traveler, place, turn or visit')
      visits.add(state.visit)
    }
    return state
  }
}

async function test() {
  const guest = await connect()
  const temporary = await guest('arrive')
  const guestVisit = {visit: temporary.visit}
  await guest('look', guestVisit)
  await guest('leave', guestVisit)
  await guest('look', guestVisit, true)

  const first = await connect(alice), second = await connect(bob)
  const other = await second('arrive')
  await second('leave', {visit: other.visit})
  const {invite} = await browserCall('verse', {key: browser, create: true, first: 2, second: 2})
  assert.ok(/^[a-f0-9]{32}$/.test(invite), 'Invalid verse invitation')
  privateKeys.push(invite)
  const start = await first('arrive', {invite})
  const {visit, turn} = start
  assert.ok(!isDeepStrictEqual(start.traveler, other.traveler), 'Travelers must be distinct')
  await second('look', {visit}, true)
  const move = {visit, turn, request: hex(8), action: 'fly', to: 'Moon Gate'}
  await second('act', move, true)
  await first('act', {...move, to: 'Unknown'}, true)
  const moved = await first('act', move)
  assert.ok(moved.place === 'Moon Gate' && moved.turn !== turn, 'Fly did not advance')
  const retry = await first('act', move)
  assert.ok(retry.turn === moved.turn && retry.place === moved.place, 'Retry changed the result')
  await first('act', {visit, turn, request: hex(8), action: 'bow'}, true)
  const seen = await first('look', {visit})
  assert.ok(seen.turn === moved.turn && seen.place === moved.place, 'Unexpected state after stale turn')

  const lake = () => browserCall('lake', {
    key: browser, enter: true, x: 0, y: 0, z: 10, yaw: 0, action: 'idle', age: 0, speed: 0,
  })
  assert.ok((await lake()).some(pose => pose.agent === true), 'Browser cannot see the agent')
  const woven = await first('act', {
    visit, turn: moved.turn, request: hex(8), action: 'weave', sash: 'your name', to: 'Moon Gate',
  })
  assert.ok(typeof woven.shareUrl === 'string' && woven.shareUrl, 'Missing robe share URL')
  assert.ok(!(await browserCall('verse', {key: stranger})).gift, 'Gift visible to another browser')
  const {gift} = await browserCall('verse', {key: browser})
  assert.ok(gift?.place === 'Moon Gate' &&
    isDeepStrictEqual(gift.colors, ['#494581', '#efbb66', '#eac44c']), 'Incorrect robe or location')
  await first('act', {visit, turn: woven.turn, request: hex(8), action: 'dance'})
  assert.equal((await browserCall('verse', {key: browser})).gift.dance, true)
  assert.ok((await lake()).some(pose => pose.agent && pose.dance), 'Dance did not reach other players')
  await second('arrive', {invite}, true)
  await first('leave', {visit})
  assert.ok(!(await lake()).some(pose => pose.agent), 'Departed agent is still visible')

  const reconnect = await connect(alice)
  const back = await reconnect('arrive')
  assert.ok(isDeepStrictEqual(back.traveler, start.traveler) && back.place === 'Moon Gate',
    'A fresh connection did not recover the same traveler and location')
  assert.ok(back.history.some(h=>h.event==='dance') && back.robe===gift.verse)
  await reconnect('leave', {visit: back.visit})
  const another = await browserCall('verse', {key: browser, create: true, first: 1, second: 0})
  const joined = await guest('arrive', {invite: another.invite})
  const danced = await guest('act', {visit: joined.visit, turn: joined.turn, request: hex(8), action: 'dance'})
  await guest('act', {visit: joined.visit, turn: danced.turn, request: hex(8), action: 'weave', sash: 'our song'})
  await guest('leave', {visit:joined.visit})
  assert.equal((await browserCall('verse', {key: browser})).gift.dance, true)
  await browserCall('verse', {key: browser, erase:true})
  assert.equal((await browserCall('verse', {key: browser})).gift, undefined)
}

try {
  const [line] = await Promise.race([
    once(lines, 'line', {signal: AbortSignal.timeout(5000)}),
    stopped.then(() => { throw Error('Preview exited before startup') }),
  ])
  assert.ok(line.includes(origin + '/'), 'Preview ignored the requested port')
  await test()
  console.log('Agent integration tests passed')
} finally {
  lines.close()
  preview.kill()
  await stopped
}
