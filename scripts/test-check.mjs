// Run after a build. Exercise the resident CLI and pulse gate against an isolated lake.
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {createInterface} from 'node:readline'
import {createServer} from 'node:net'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const probe=createServer().listen(0,'127.0.0.1')
await once(probe,'listening')
const port=probe.address().port
await new Promise(r=>probe.close(r))
const env={...process.env,EIM_HOME:mkdtempSync(join(tmpdir(),'residents-')),RIVER_MCP_URL:'http://127.0.0.1:'+port+'/agents/mcp',PORT:String(port)}
delete env.LAKE_ROUND
const server=spawn(process.execPath,['scripts/preview.mjs'],{env,stdio:['ignore','pipe','inherit']})
const lines=createInterface({input:server.stdout})
const run=(file,args,round)=>JSON.parse(execFileSync(process.execPath,['scripts/'+file+'.mjs',...args],{env:round?{...env,LAKE_ROUND:round}:env,stdio:['ignore','pipe','pipe']}))
const check=()=>run('lake-check',['check','one','two','three','absent'])
const ack=round=>run('lake-check',['ack',round])
const act=(role,op,args={},round)=>run('resident',[role,op,JSON.stringify(args)],round)
try{
 await once(lines,'line')
 for(const role of ['one','two','three','outsider']){
   act(role,'arrive')
   if(role!=='one')act(role,'leave')
 }
 assert.equal(check().baseline,0)
 act('one','wave')
 assert.equal(check().changed,false)
 const design={slot:1,title:'Tidal bells',line:'A bell for each wave.',parts:[{kind:'bell',x:0,z:0}],hue:'gold',open:true,pattern:['dance','wave']}
 act('one','build',design)
 const first=check()
 assert.deepEqual(first.roles,['two','three'])
 assert.equal(check().changed,false)
 assert.throws(()=>act('one','arrive',{},first.round))
 act('two','arrive',{},first.round)
 act('two','extend',{slot:1,revision:1,parts:[{kind:'orb',x:2,z:0}]},first.round)
 assert.equal(act('two','visit',{slot:1},first.round).world.here.parts.length,2)
 act('two','play',{slot:1,step:'dance'},first.round)
 act('two','leave',{},first.round)
 assert.deepEqual(ack(first.round),{acknowledged:true,ownChanges:2,pending:false})
 assert.equal(check().changed,false)
 assert.throws(()=>ack(first.round))
 act('one','leave')
 act('outsider','arrive')
 act('outsider','float',{line:'Stars across the sky',hue:'jade'})
 const next=check()
 assert.deepEqual(next.roles,['one','two'])
 act('outsider','say',{line:'A new contribution in the middle of a visit'})
 act('outsider','leave')
 assert.equal(ack(next.round).pending,true)
 const last=check()
 assert.deepEqual(last.roles,['three','one'])
 assert.equal(ack(last.round).pending,false)
 assert.equal(check().changed,false)
 console.log('Shared check passed. Quiet lake, gated visits, active role skip, rotation, own edits and concurrent outside changes verified.')
}finally{
 server.kill()
 rmSync(env.EIM_HOME,{force:true,recursive:true})
}
