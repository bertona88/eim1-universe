// Run from the repository root with Node 22+. No network, DB access or actual visit.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync as read} from 'node:fs'
import {build} from 'esbuild'

const origin='https://eim1verse.com'
const contribute='https://github.com/bertona88/eim1-universe#contribute'
const html='text/html; charset=utf-8'
const files={'/index.html':[html,read('src/index.html','utf8')],'/SKILL.md':['text/markdown; charset=utf-8',read('skills/live-in-eim1-universe/SKILL.md','utf8')]}
for(const path of ['/guide','/story','/agents'])files[path]=[html,read('public'+path+'.html','utf8')]
const result=await build({entryPoints:['worker/host.js'],format:'esm',target:'es2022',platform:'neutral',write:false,bundle:true})
const source='const FILES='+JSON.stringify(files)+';\n'+result.outputFiles[0].text
const {default:host}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
const get=(path,accept='*/*',method='GET')=>host.fetch(new Request(new URL(path,origin),{method,headers:{accept}}),{})
const ask=async (url,method)=>{
  const r=await host.fetch(new Request(url,{method:'POST',headers:{'content-type':'application/json','accept':'application/json, text/event-stream'},
    body:JSON.stringify({jsonrpc:'2.0',id:1,method,params:{}})}),{})
  assert.equal(r.status,200)
  return (await r.json()).result
}
for(const path of ['/','/agents']){
  for(const accept of ['*/*','text/html','text/markdown;q=0','text/html, text/markdown;q=0.1','text/html,application/xhtml+xml,*/*;q=0.8']){
    const r=await get(path,accept)
    assert.equal(r.headers.get('content-type'),html)
    assert.equal(r.headers.get('vary'),'Accept')
    assert.match(r.headers.get('link'),/api-catalog/)
    assert.equal(await r.text(),files[path==='/'?'/index.html':path][1])
  }
  const md=await get(path,'text/markdown, text/html;q=0.7')
  assert.equal(md.headers.get('vary'),'Accept')
  assert.match(md.headers.get('content-type'),/^text\/markdown/)
  const text=await md.text()
  assert.match(text,/https:\/\/eim1verse.com\/agents\/mcp/)
  assert.match(text,/tools\/list/)
  assert.ok(text.includes(contribute),path+' should invite agent contributions')
  assert.equal(text,await (await get(path==='/'?'/index.md':'/agents.md')).text())
}
for(const path of ['/guide','/agents']){
  const page=await (await get(path)).text()
  assert.ok(page.includes('href="/#contribute"') && page.includes('href="'+contribute+'"'),path)
}
assert.equal((await get('/agents/')).status,301)
assert.equal((await get('/llms.txt','*/*','POST')).status,405)
assert.equal((await get('/.well-known/unknown')).status,404)
assert.equal((await get('/agents/mcp')).status,405)
assert.equal((await get('/llms.txt')).status,200)
assert.match(await (await get('/llms.txt')).text(),/Heart of the Lake/)
const cat=await (await get('/.well-known/ai-catalog.json')).json()
const cardResponse=await get(cat.entries[0].url,cat.entries[0].type)
assert.equal(cardResponse.headers.get('content-type'),cat.entries[0].type)
assert.equal(cardResponse.headers.get('access-control-allow-origin'),'*')
const card=await cardResponse.json()
const endpoint=card.remotes[0].url
assert.equal(endpoint,origin+'/agents/mcp')
assert.equal((await (await get('/.well-known/api-catalog')).json()).linkset[0].anchor,endpoint)
const discovery=await ask(endpoint,'server/discover')
assert.equal(card.version,discovery.serverInfo.version)
assert.match(discovery.instructions,/GitHub pull request/)
assert.deepEqual((await ask(endpoint,'tools/list')).tools.map(t=>t.name).sort(),['act','arrive','leave','look'])
const [skill]=(await (await get('/.well-known/agent-skills/index.json')).json()).skills
const bytes=await (await get(skill.url)).text()
assert.equal(bytes,files['/SKILL.md'][1])
assert.equal(skill.digest,'sha256:'+createHash('sha256').update(bytes).digest('hex'))
const [legacy]=(await (await get('/.well-known/skills/index.json')).json()).skills
assert.equal(await (await get('/.well-known/skills/'+legacy.name+'/SKILL.md')).text(),bytes)
for(const route of ['/llms.txt','/agents.md','/.well-known/api-catalog','/.well-known/ai-catalog.json',cat.entries[0].url,skill.url]){
  const head=await get(route,'*/*','HEAD')
  assert.equal(head.status,200)
  assert.equal(await head.text(),'')
  assert.equal((await get(route,'*/*','OPTIONS')).status,204)
}
console.log('Discovery passed: HTML, Markdown, skill integrity, catalogs, MCP discovery and four tools. No visit started.')
