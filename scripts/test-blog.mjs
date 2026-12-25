import {strict as assert} from 'node:assert'
import worker from '../dist/server/index.js'
import {posts} from '../public/blog/posts.mjs'
const origin='https://eim1verse.com'
const request=(path,method='GET')=>worker.fetch(new Request(origin+path,{method}),{})
const get=async path=>{const r=await request(path);assert.equal(r.status,200,path);return r.text()}
const map=await get('/sitemap.xml')
const routes=[...map.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>new URL(m[1]).pathname)
const urls=new Set(['/blog',...posts.map(p=>'/blog/'+p.slug)])
const pages=new Map()
for(const path of routes){
 const source=await get(path)
 assert(source.includes('rel="canonical" href="'+origin+path+'"'),path)
 pages.set(path,source)
 if(!urls.has(path))continue
 assert.equal((source.match(/<h1>/g)||[]).length,1)
 const meta=JSON.parse(source.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])
 assert.equal(meta.url,origin+path);assert.equal(meta['@type'],path==='/blog'?'Blog':'BlogPosting')
 assert.equal((await request(new URL(meta.image).pathname,'HEAD')).status,200)
 for(const suffix of ['/', '.html'])assert.equal((await request(path+suffix)).headers.get('location'),origin+path)
}
for(const path of urls){
 assert(pages.has(path))
 assert([...pages].some(([from,text])=>from!==path&&text.includes('href="'+path+'"')),path)
 for(const [,href] of pages.get(path).matchAll(/(?:href|src)="(\/[^"]*)"/g)){
  const [url,hash]=href.split('#')
  if(url==='/source')assert.equal((await request(url)).headers.get('location'),'https://github.com/bertona88/eim1-universe')
  else if(!pages.has(url))assert.equal((await request(url,'HEAD')).status,200,url)
  if(hash&&url!=='/')assert(pages.get(url).includes('id="'+hash+'"'),href)
 }
}
assert.equal((await request('/blog/unknown/')).status,404)
const {players,observations}=JSON.parse(await get('/blog/encounters.json'))
assert.equal(players.length,17)
assert.equal(new Set(observations.map(([a,b])=>a+','+b)).size,78)
assert(observations.every(([a,b])=>a<b&&players[a]&&players[b]))
assert.equal(observations.reduce((n,r)=>n+r[2],0),71)
assert.equal(observations.reduce((n,r)=>n+r[3],0),44)
assert.deepEqual([1,2,3].map(n=>observations.filter(r=>r[3]===n).length),[23,9,1])
assert.deepEqual(observations.filter(r=>r[3]===3).map(([a,b])=>[players[a],players[b]]),[['Winter Moon','Shadow']])
console.log('Passed journal routes, schema, internal links, redirects, sitemap and encounter counts.')
