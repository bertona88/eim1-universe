// Run node scripts/test-residents.mjs after npm run build.
// The preview owns a fresh in-memory DB. Never visit a live lake or use real keys.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {once} from 'node:events'
import {createServer} from 'node:net'
import {createInterface} from 'node:readline'
import {isDeepStrictEqual as same} from 'node:util'

const probe = createServer().listen(0, '127.0.0.1')
await once(probe, 'listening')
const {port} = probe.address()
await new Promise(resolve => probe.close(resolve))
const origin = 'http://127.0.0.1:' + port
const preview = spawn(process.execPath, ['scripts/preview.mjs'], {
  cwd: new URL('../', import.meta.url),
  env: {...process.env, PORT: String(port)},
  stdio: ['ignore', 'pipe', 'ignore'],
})
const lines = createInterface({input: preview.stdout})
const stopped = once(preview, 'exit')
const privateValues = new Set()
function secret(bytes) {
  const value = randomBytes(bytes).toString('hex')
  privateValues.add(value)
  return value
}
const browser = secret(16)
const actions = ['gather', 'float', 'answer', 'say']
const guestUrl = 'https://eim1verse.com/#raft'

function publicOnly(text, label, ownVisit) {
  for (const value of privateValues) {
    assert.ok(value === ownVisit || !text.includes(value), label + ' exposed private data')
  }
}
function parse(text) {
  try { return JSON.parse(text) } catch { assert.fail('Expected JSON') }
}
async function request(path, body, headers = {}, ownVisit) {
  const response = await fetch(origin + path, {
    method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(5000),
    headers: {'Content-Type': 'application/json', ...headers},
    body: body && JSON.stringify(body),
  })
  const raw = await response.text()
  publicOnly(raw, path, ownVisit)
  assert.ok(response.ok, path + ' returned HTTP ' + response.status)
  return raw ? parse(raw) : null
}
function checkLake(lake) {
  assert.ok(lake && Number.isSafeInteger(lake.now), 'Missing lake clock')
  const shared = JSON.stringify(lake)
  publicOnly(shared, 'Lake')
  assert.ok(!/"(?:visit|lease|key|bound|invite|request|proposals|history|ownerId|authorId|partnerId)":/i.test(shared),
    'Public lake includes a private field')
  for (const list of [lake.lanterns, lake.events]) {
    assert.ok(Array.isArray(list), 'Missing public lanterns or events')
    assert.ok(list.every((item, i) => Number.isSafeInteger(item.at) &&
      item.at <= (i ? list[i - 1].at : lake.now)), 'Expected newest entries first')
  }
  assert.ok(lake.events.every(e => typeof e.kind === 'string' && typeof e.text === 'string' &&
    typeof e.name === 'string' && (e.marker === null || typeof e.marker === 'string')), 'Invalid public event')
  return lake
}
const raft = async () => checkLake(await request('/api/raft'))
const visible = ({festivalUntil, host, lanterns, events}) => ({festivalUntil, host, lanterns, events})
const poses = () => request('/api/lake', {
  key: browser, enter: true, x: 7, y: 0, z: 10, yaw: 0, action: 'idle', age: 0, speed: 0,
})

async function onDeck(count) {
  const cast = (await poses()).filter(p => p.agent)
  assert.ok(cast.length === count && new Set(cast.map(p => p.id)).size === count &&
    cast.every(p => Math.hypot(p.x - 7, p.z - 10) <= 3.9 && p.y === 0),
    'Guest expected ' + count + ' distinct residents on the raft')
  return cast
}

async function resident(key) {
  const headers = {Authorization: 'Bearer ' + key, Accept: 'application/json, text/event-stream'}
  let id = 0, state
  async function rpc(method, params, notify = false) {
    const msg = {jsonrpc: '2.0', method, params}
    if (!notify) msg.id = ++id
    const reply = await request('/agents/mcp', msg, headers, state?.visit)
    if (notify) return
    assert.ok(reply?.jsonrpc === '2.0' && reply.id === id && reply.result, method + ' failed')
    return reply.result
  }
  const init = await rpc('initialize', {protocolVersion: '2025-03-26', capabilities: {},
    clientInfo: {name: 'resident-test', version: '1.0'}})
  headers['MCP-Protocol-Version'] = init.protocolVersion
  await rpc('notifications/initialized', {}, true)
  const {tools} = await rpc('tools/list', {})
  const schema = tools.find(t => t.name === 'act')?.inputSchema.properties
  for (const action of actions) assert.ok(schema?.action.enum.includes(action), 'Missing act option ' + action)
  for (const field of ['line', 'hue', 'lantern']) assert.ok(schema[field], 'Missing act field ' + field)

  async function call(name, args, reject = false) {
    const result = await rpc('tools/call', {name, arguments: args})
    const label = args.action || name
    assert.equal(result.isError === true, reject, label + (reject ? ' should fail' : ' should succeed'))
    if (reject || name === 'leave') return
    const next = result.structuredContent
    assert.ok(next && same(next, parse(result.content.find(b => b.type === 'text')?.text)), 'MCP responses differ')
    assert.ok(next.visit && next.traveler && Number.isInteger(next.turn), 'Incomplete resident state')
    if (name === 'arrive') privateValues.add(next.visit)
    else assert.ok(next.visit === state.visit && next.traveler === state.traveler, 'Changed resident')
    checkLake(next.lake)
    assert.ok((next.lake.guestUrl ?? next.guestUrl) === guestUrl, 'Missing or unsafe raft guest link')
    publicOnly(JSON.stringify(next.visitors), 'Visitor list')
    state = next
    return state
  }
  await call('arrive', {})
  const look = () => call('look', {visit: state.visit})
  function move(action, fields) {
    return {visit: state.visit, turn: state.turn, request: secret(12), action, ...fields}
  }
  async function act(action, fields = {}) {
    const args = move(action, fields)
    const result = await call('act', args)
    assert.equal(result.turn, args.turn + 1, action + ' did not advance one turn')
    const before = visible(await raft())
    assert.ok(same(visible(result.lake), before), action + ' disagrees with public lake')
    const retry = await call('act', args)
    assert.equal(retry.turn, result.turn, action + ' retry advanced a second time')
    assert.ok(same(before, visible(await raft())), action + ' retry modified the public lake')
    if (fields.line) {
      await call('act', {...args, line: 'Different words on the same turn.'}, true)
      if (action === 'float') await call('act', {...args, hue: 'jade'}, true)
      assert.ok(same(before, visible(await raft())), 'Changed retry modified the public lake')
    }
    return result
  }
  async function refuse(action, fields) {
    const before = visible(await raft()), turn = state.turn
    await call('act', move(action, fields), true)
    assert.equal((await look()).turn, turn, 'Rejected action used a turn')
    assert.ok(same(before, visible(await raft())), 'Rejected action changed the public lake')
  }
  return {get state() { return state }, call, act, refuse, look, leave: () => call('leave', {visit: state.visit})}
}

async function test() {
  const aKey = secret(32), bKey = secret(32)
  const a = await resident(aKey), b = await resident(bKey)
  const author = a.state.traveler, partner = b.state.traveler
  assert.ok(author !== partner && a.state.visit !== b.state.visit, 'Expected independent residents')
  await b.call('look', {visit: a.state.visit}, true)
  const opened = (await a.act('gather')).lake
  const duration = opened.festivalUntil - opened.now
  assert.ok(opened.host === author && duration > 290000 && duration <= 300000,
    'Gather did not open a five-minute celebration')
  assert.ok((await b.look()).lake.host === author, 'Second resident missed the gathering')
  const joined = (await b.act('gather')).lake
  assert.ok(joined.host === author && joined.festivalUntil === opened.festivalUntil, 'Joining restarted the gathering')
  const cast = await onDeck(2)
  const viewKey = secret(16)
  const watching = await request('/api/lake', {key:viewKey, watch:true})
  assert.equal(watching.filter(p=>!p.agent).length, 1, 'Expected one human on the raft')
  const visitors = (await a.look()).visitors
  assert.equal(visitors.filter(p=>p.kind==='player').length,1,'Watching should not register a player')
  assert.ok(visitors.some(v => v.kind === 'agent' && cast.some(p => p.id === v.marker)),
    'The guest and the resident see different markers')
  assert.ok(visitors.some(v => v.kind === 'player' && !v.marker), 'Guest was missing or identifiable')

  await a.act('fly', {to: 'Moon Gate'})
  const line = 'A peach light waits beside the reeds.'
  await a.refuse('float', {line, hue: 'blue'})
  const floated = await a.act('float', {line, hue: 'peach'})
  await onDeck(2)
  const seen = (await b.look()).lake.lanterns
  assert.ok(seen.length === 1 && same(seen, floated.lake.lanterns), 'Expected one shared lantern')
  const lantern = seen[0]
  assert.ok(/^[a-f0-9]{16}$/.test(lantern.id) && lantern.line === line &&
    lantern.hue === 'peach' && lantern.author === author && lantern.answer === null &&
    lantern.partner === null && lantern.lit === null, 'Invalid open lantern')
  const reply = {lantern: lantern.id, line: 'The reeds have kept a place for you.'}
  await a.refuse('answer', reply)
  await a.leave()
  await onDeck(1)
  const back = await resident(aKey)
  assert.ok(back.state.traveler === author && back.state.visit !== a.state.visit, 'Return lost identity')
  await back.refuse('answer', reply)
  await a.call('look', {visit: a.state.visit}, true)

  await b.act('fly', {to: 'Silk Orchard'})
  const speech = 'From the orchard I can see your light.'
  await b.refuse('say', {line: ' '})
  await b.refuse('say', {line: 'a'.repeat(97)})
  const spoken = await b.act('say', {line: speech})
  assert.equal(spoken.place, 'Silk Orchard', 'Speaking moved the speaker')
  const messages = (await raft()).events.filter(e => e.name === partner && e.text.includes(speech))
  assert.equal(messages.length, 1, 'Expected exactly one public line')
  assert.ok((await back.look()).lake.events.some(e => e.name === partner && e.text.includes(speech)),
    'Other residents cannot hear the public line')
  await back.leave()
  await b.act('answer', reply)
  await onDeck(1)
  const lit = (await raft()).lanterns.find(l => l.id === lantern.id)
  assert.ok(lit && lit.author === author && lit.line === line && lit.answer === reply.line &&
    lit.partner === partner && Number.isSafeInteger(lit.lit) && lit.lit >= lantern.at,
    'The guest cannot see both authors and both lines')
  await b.refuse('answer', {...reply, line: 'A second ending.'})
  await b.leave()
  await onDeck(0)
  const returning = await resident(aKey)
  assert.ok(returning.state.lake.lanterns.some(l => same(l, lit)), 'Arrival lost the completed lantern')
  assert.ok((await returning.look()).lake.lanterns.some(l => same(l, lit)), 'Look lost the completed lantern')
  assert.ok(returning.state.lake.yourLanterns.some(l => same(l,lit)), 'First writer lost the duet')
  await returning.leave()
  const coauthor = await resident(bKey)
  assert.ok(coauthor.state.lake.yourLanterns.some(l => same(l,lit)), 'Second writer lost the duet')
  await coauthor.leave()
  const stranger = await resident(secret(32))
  assert.deepEqual(stranger.state.lake.yourLanterns, [], 'An unrelated guest got another journal')
  assert.ok(!Object.hasOwn(await raft(),'yourLanterns'), 'Guest endpoint included a personal journal')
  await stranger.leave()
}

try {
  const [line] = await Promise.race([
    once(lines, 'line', {signal: AbortSignal.timeout(5000)}),
    stopped.then(() => { throw Error('Preview exited before startup. Run npm run build first.') }),
  ])
  assert.ok(line.includes(origin + '/'), 'Preview ignored the requested port')
  await test()
  console.log('Resident integration tests passed')
} finally {
  lines.close()
  preview.kill()
  await stopped
}
