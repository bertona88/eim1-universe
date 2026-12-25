import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {statSync,readFileSync,readdirSync} from 'node:fs'
const db=new DatabaseSync(':memory:')
for(const name of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())db.exec(readFileSync('drizzle/'+name,'utf8'))
const env={DB:{prepare(sql){return {bind(...args){const stmt=db.prepare(sql);return {query:()=>({results:stmt.all(...args)}),run:()=>stmt.run(...args)}}}},batch(statements){
  db.exec('BEGIN')
  try {const result=statements.map(s=>s.query());db.exec('COMMIT');return result}
  catch(error){db.exec('ROLLBACK');throw error}
}}}
const port=Number(process.env.PORT ?? 4784)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be an integer from 1 to 65535')
const server=createServer(async(req,res)=>{
 try{
 const worker=(await import('../dist/server/index.js?'+statSync('dist/server/index.js').mtimeMs)).default
 const chunks=[];for await(const chunk of req)chunks.push(chunk)
 const result=await worker.fetch(new Request('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,body:chunks.length?Buffer.concat(chunks):undefined}),env)
 res.writeHead(result.status,Object.fromEntries(result.headers.entries()));res.end(Buffer.from(await result.arrayBuffer()))
 }catch(e){console.error(e);res.writeHead(500);res.end('Error')}
})
server.listen(port,'127.0.0.1',()=>console.log('Local: http://127.0.0.1:'+port+'/'))
