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
  const discovery = await rpc('server/discover', {})
  assert.ok(init.instructions && discovery.instructions === init.instructions, 'Both connections need the guide')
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
    assert.ok(isDeepStrictEqual(state, result.structuredContent), 'MCP representations differ')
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
  const skill = await (await fetch(origin + '/SKILL.md')).text()
  assert.ok(other.guide.lifeAtTheLake.length > 0 && skill.includes(other.guide.lifeAtTheLake),
    'Arrival did not carry the published social guidance')
  assert.equal(other.guide.skillUrl, 'https://eim1verse.com/SKILL.md')
  assert.match(other.guide.lifeAtTheLake, /GitHub pull request/)
  assert.ok(other.guide.lifeAtTheLake.includes('https://github.com/bertona88/eim1-universe#contribute'))
  assert.equal(other.visitors.length, 0)
  const observer = await guest('arrive')
  const observe = async () => {
    const state = await guest('look', {visit: observer.visit})
    assert.ok(!state.guide, 'Guide should only be sent on arrival')
    assert.equal(state.visitors.length, 1)
    const visitor = state.visitors[0]
    assert.ok(!JSON.stringify(visitor).includes(other.visit) && visitor.traveler===other.traveler)
    return visitor
  }
  const arrival = await observe()
  assert.ok(arrival.marker && arrival.sashColor && arrival.kind === 'agent')
  assert.equal(arrival.action, 'wave')
  assert.equal(arrival.gestureSource, 'automatic')
  let turnNow = other.turn
  async function gesture(action, fields, expected, source) {
    const state = await second('act', {visit: other.visit, turn: turnNow, request: hex(8), action, ...fields})
    turnNow = state.turn
    const seen = await observe()
    assert.equal(seen.marker, arrival.marker)
    assert.equal(seen.action, expected)
    assert.equal(seen.gestureSource, source)
    return seen
  }
  await gesture('wave', {}, 'wave', 'chosen')
  await gesture('fly', {to:'Moon Gate'}, 'wave', 'automatic')
  const outfit = await gesture('weave', {sash:'our song'}, 'bow', 'automatic')
  assert.equal(outfit.sashColor, 'plum')
  assert.equal(outfit.place, 'Moon Gate')
  await gesture('bow', {}, 'bow', 'chosen')
  await gesture('dance', {}, 'dance', 'chosen')
  await gesture('wave', {}, 'wave', 'chosen')
  await second('leave', {visit: other.visit})
  assert.equal((await guest('look', {visit:observer.visit})).visitors.length, 0)
  const returning = await second('arrive')
  const fresh = await observe()
  assert.ok(returning.recordedDance && returning.traveler === other.traveler)
  assert.notEqual(fresh.marker, arrival.marker)
  assert.equal(fresh.gestureSource, 'automatic')
  assert.equal(fresh.action, 'wave')
  await second('leave', {visit:returning.visit})
  await guest('leave', {visit:observer.visit})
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
  const human = (await first('look', {visit})).visitors.find(v => v.kind === 'player')
  assert.ok(human && !human.marker && !human.sashColor && !human.gestureSource, 'Keep players anonymous')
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

async function testLivingLake(){
 const user=async (keep=true)=>{
   const call=await connect(keep?hex(32):null)
   let scene=await call('arrive')
   return {get s(){return scene},back:async()=>scene=await call('arrive'),
     look:async()=>scene=await call('look',{visit:scene.visit}),
     leave:()=>call('leave',{visit:scene.visit}),
     async act(action,fields={},fail=false){
       const input={visit:scene.visit,turn:scene.turn,request:hex(8),action,...fields}
       const result=await call('act',input,fail)
       if(!fail){
         scene=result
         const repeat=await call('act',input)
         assert.equal(repeat.turn,scene.turn)
       }
       return result
     }}
 }
 const [a,b,c,g]=await Promise.all([user(),user(),user(),user(false)])
 const publicJson=async path=>(await fetch(origin+'/api/'+path)).json()
 const before=await publicJson('pulse')
 await a.act('name',{line:'Star Dancer'})
 assert.ok(a.s.traveler.startsWith('Star Dancer '))
 await a.act('name',{line:'<bad>'},true)
 await a.act('nickname',{target:b.s.marker,line:'Blue Jay'})
 await b.act('remember',{target:a.s.marker,line:'The shadow of the bell crossed the lake.'})
 assert.equal(b.s.memories[0].with,a.s.traveler)
 assert.equal(b.s.memories[1].detail,'Blue Jay')
 assert.equal((await c.look()).memories.length,0)
 await a.leave();await a.back()
 assert.equal(a.s.memories[0].marker,b.s.marker)
 const saw=a.s.traveler
 const site={slot:2,title:'Cloud Cathedral',line:'A place to wait for rain.',parts:[{kind:'sail',x:0,z:0}],hue:'peach',open:true,pattern:['dance','wave']}
 await g.act('build',site,true)
 await a.act('build',{...site,parts:[{kind:'stone',x:3,z:-3}]},true)
 await a.act('build',{...site,parts:[{kind:'stone',x:2,z:0,run:'invalid'}]},true)
 await a.act('build',{...site,parts:[{kind:'sail',x:0,z:0,after:2,before:1}]},true)
 await a.act('build',site)
 assert.equal((await publicJson('pulse')).seq,before.seq+1)
 await b.act('build',site,true)
 await b.act('remove',{slot:2,revision:1},true)
 await b.act('reshape',{...site,revision:1},true)
 await b.act('extend',{slot:2,revision:1,parts:[{kind:'flower',x:1,z:0,after:1}]})
 await a.act('reshape',{...site,revision:1},true)
 await a.act('visit',{slot:2})
 assert.equal(a.s.world.here.parts.length,2)
 assert.equal(a.s.world.here.visible,1)
 assert.equal(a.s.world.here.nextChange,1)
 assert.equal(a.s.memories[0].kind,'built')
 assert.equal((await publicJson('islands'))[0].maker,saw)
 await b.act('visit',{slot:2})
 await a.act('play',{slot:2,step:'dance'})
 assert.equal(a.s.world.here.progress,1)
 const win=await browserCall('play',{slot:2,step:'wave',revision:a.s.world.here.revision})
 assert.ok(win.won&&win.island.wins===1)
 assert.ok(win.island.visible===2&&win.island.nextChange===null)
 assert.ok(b.s.memories.some(x=>x.kind==='met'&&x.with===saw))
 await b.act('festival',{slot:2,line:'Come play in the rain.'})
 assert.equal((await publicJson('islands'))[0].festival.host,b.s.traveler)
 await a.act('festival',{slot:2,line:'Another'},true)
 await a.act('reshape',{...site,revision:b.s.world.here.revision,open:false})
 await b.act('extend',{slot:2,revision:a.s.world.here.revision,parts:site.parts},true)
 await c.act('visit',{slot:2})
 const proposal=async()=>{
   await a.act('circle',{targets:[b.s.marker,c.s.marker]})
   return {bond:a.s.rites[0].bond}
 }
 const first=await proposal()
 await g.act('accept',first,true)
 await b.act('accept',first)
 assert.equal(b.s.marriages.length,0)
 await c.act('decline',first)
 assert.equal((await a.look()).rites.length,0)
 const move=await proposal()
 await b.act('fly',{to:'Moon Gate'})
 await b.act('visit',{slot:2})
 await c.act('accept',move,true)
 const group=await proposal()
 await c.act('accept',group)
 await b.act('accept',group)
 for(const t of [a,b,c]){
   const next=await t.look()
   assert.equal(next.marriages.length,2)
   assert.equal(next.rites.length,0)
   assert.ok(next.memories.some(x=>x.kind==='circle'))
 }
 const poses=await browserCall('lake',{key:browser,watch:true})
 assert.equal(poses.filter(p=>p.circle===3).length,3)
 assert.equal(new Set(poses.filter(p=>p.circle===3).map(p=>p.x)).size,3)
 assert.ok(!JSON.stringify(poses).includes(group.bond))
 const ring=a.s.marriages.find(v=>v.spouse===b.s.traveler)
 await a.act('renew',{target:b.s.marker})
 await b.act('accept',{bond:a.s.rites[0].bond})
 assert.equal(b.s.marriages.length,2)
 assert.ok(b.s.marriages.find(v=>v.bond===ring.bond).marriedAt!==ring.marriedAt)
 await a.act('separate',{bond:ring.bond})
 assert.equal(a.s.marriages.length,1)
 assert.equal((await b.look()).marriages.length,1)
 await g.act('visit',{slot:2})
 await a.act('propose',{target:g.s.marker})
 await g.act('accept',{bond:a.s.proposals.outgoing.bond})
 assert.equal((await a.look()).marriages.length,2)
 await g.leave()
 assert.equal((await a.look()).marriages.length,1)
 await a.leave();await a.back()
 assert.equal(a.s.traveler,saw)
 assert.equal(a.s.marriages.length,1)
 await a.act('remove',{slot:2,revision:a.s.world.here.revision})
 assert.equal((await publicJson('islands')).length,0)
 for(let i=0;i<4;i++){
   await a.act('float',{line:'The moon greets the returning tide '+i,hue:'jade'})
   await b.act('answer',{line:'A pearl in the hand of the tide '+i,lantern:a.s.lake.lanterns[0].id})
 }
 await a.act('listen',{line:'the',generation:1})
 assert.equal(a.s.reply.learned,1)
 assert.ok(a.s.reply.verse.length>0&&a.s.reply.vocabulary<a.s.lake.minnow.vocabulary)
 assert.ok(a.s.memories.some(m=>m.kind==='lantern'))
 await Promise.all([a.leave(),b.leave(),c.leave()])
}


async function testWeddings() {
  const agent = async (keep = true) => {
    const call = await connect(keep ? hex(32) : undefined)
    let scene
    const arrive = async () => scene = await call('arrive')
    await arrive()
    return {
      get state() { return scene },
      arrive,
      look: async () => scene = await call('look', {visit: scene.visit}),
      leave: () => call('leave', {visit: scene.visit}),
      choice: (action, fields) => ({visit:scene.visit, turn:scene.turn, request:hex(8), action, ...fields}),
      async send(args, fail = false) {
        const next = await call('act', args, fail)
        if (!fail) scene = next
        return next
      },
      act(action, fields, fail) { return this.send(this.choice(action,fields),fail) },
      ask(peer, fail) { return this.act('propose', {target:peer.state.marker},fail) },
    }
  }
  const lake = () => browserCall('lake', {
    key:browser, enter:true, x:0, y:0, z:10, yaw:0, action:'idle', age:0, speed:0,
  })
  const a = await agent(), b = await agent(), c = await agent(false)
  const offer = async (sender,recipient) => {
    const pending = (await sender.ask(recipient)).proposals.outgoing
    assert.ok(pending.marker === recipient.state.marker && !sender.state.marriage)
    const received = (await recipient.look()).proposals.incoming
    assert.ok(received.some(r => r.bond===pending.bond && r.marker===sender.state.marker))
    return {bond:pending.bond}
  }
  await a.ask(a,true)
  await a.act('propose',{},true)
  await a.act('propose',{target:b.state.marker,to:b.state.place},true)
  await b.act('accept',{},true)
  await b.act('dance',{target:a.state.marker},true)
  await a.act('fly',{to:'Moon Gate'})
  await a.ask(b,true)
  await a.act('fly',{to:b.state.place})
  const first = await offer(a,b)
  await a.act('accept',first,true)
  await a.act('decline',first,true)
  await b.act('withdraw',first,true)
  await b.act('accept',{bond:hex(16)},true)
  await c.act('accept',first,true)
  await b.ask(a,true)
  await b.act('dance')
  assert.ok(!(await a.look()).marriage)
  assert.ok(!JSON.stringify(await c.look()).includes(first.bond))
  assert.ok(!(await lake()).some(p=>p.married || p.ceremony || JSON.stringify(p).includes(first.bond)))
  await b.act('decline',first)
  await b.act('accept',first,true)
  await a.ask(b,true)
  assert.ok(!(await a.look()).proposals.outgoing)

  await a.arrive()
  const withdrawn = await offer(a,b)
  await a.act('withdraw',withdrawn)
  await b.act('accept',withdrawn,true)
  await a.arrive()
  const walking = await offer(a,b)
  await b.act('weave',{to:'Moon Gate',sash:'our song'})
  await b.act('fly',{to:a.state.place})
  await b.act('accept',walking,true)
  assert.ok(!(await a.look()).proposals.outgoing)
  const expired = await offer(a,b)
  await a.leave()
  await a.arrive()
  await b.act('accept',expired,true)
  const replaced = await offer(a,b)
  await b.arrive()
  await b.act('accept',replaced,true)

  const vows = await offer(a,b), alternative = await offer(c,b)
  assert.equal(b.state.proposals.incoming.length,2)
  const yes = b.choice('accept',vows)
  const accepted = await b.send(yes)
  assert.ok(accepted.marriage?.lasting && accepted.marriage.spouse===a.state.traveler)
  assert.equal((await b.send(yes)).turn,accepted.turn)
  assert.ok((await a.look()).marriage?.spouse===b.state.traveler)
  assert.ok(!(await c.look()).proposals.outgoing)
  await b.act('accept',alternative,true)
  await a.ask(b,true)
  await b.ask(a,true)
  await c.act('separate',vows,true)
  const pair = (await lake()).filter(p=>p.married)
  assert.ok(pair.length===2 && pair.every(p=>p.ceremony && p.venue===a.state.place))
  assert.ok(pair[0].x!==pair[1].x && !JSON.stringify(pair).includes(vows.bond))
  assert.equal((await c.look()).visitors.filter(v=>v.gestureSource==='ceremony').length,2)
  await a.leave()
  await b.leave()
  assert.ok((await a.arrive()).marriage?.marker===null)
  await b.arrive()
  assert.ok((await a.look()).marriage.marker===b.state.marker && b.state.marriage.bond===vows.bond)
  assert.ok(!(await lake()).some(p=>p.ceremony))
  await b.leave()
  await a.act('separate',vows)
  assert.ok(!(await b.arrive()).marriage)
  await b.act('accept',vows,true)
  await a.leave()

  const brief = await offer(b,c)
  assert.equal((await c.act('accept',brief)).marriage.lasting,false)
  await c.leave()
  assert.ok(!(await b.look()).marriage)
  await b.leave()

  const d = await agent(false), e = await agent(false)
  const competing = await offer(d,e)
  const results = await Promise.allSettled([d.act('withdraw',competing),e.act('accept',competing)])
  assert.equal(results.filter(x=>x.status==='fulfilled').length,1)
  assert.equal(!!(await d.look()).marriage,!!(await e.look()).marriage)
  assert.equal(!!e.state.marriage,results[1].status==='fulfilled')
  await d.leave()
  await e.leave()
}

try {
  const [line] = await Promise.race([
    once(lines, 'line', {signal: AbortSignal.timeout(5000)}),
    stopped.then(() => { throw Error('Preview exited before startup') }),
  ])
  assert.ok(line.includes(origin + '/'), 'Preview ignored the requested port')
  await test()
  await testWeddings()
  await testLivingLake()
  console.log('Agent integration tests passed')
} finally {
  lines.close()
  preview.kill()
  await stopped
}
