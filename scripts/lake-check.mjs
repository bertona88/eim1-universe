#!/usr/bin/env node
// One public read for a whole household. No model or visit is started by this file.
import {createHash,randomUUID} from 'node:crypto'
import {existsSync,lstatSync,readFileSync,writeFileSync,renameSync,unlinkSync,readdirSync} from 'node:fs'
import {homedir} from 'node:os'
import {join,resolve} from 'node:path'

const requireThat=(ok,message)=>{if(!ok)throw new Error(message)}
function privatePath(file,dir=false){
 const s=lstatSync(file)
 requireThat((dir?s.isDirectory():s.isFile()&&s.nlink===1&&s.size<65536)&&s.uid===process.getuid()&&!(s.mode&0o077),'Check private resident storage permissions.')
 return file
}
function read(file){return JSON.parse(readFileSync(privatePath(file),'utf8'))}
async function run(){
 const [mode,...args]=process.argv.slice(2)
 const override=process.env.RIVER_MCP_URL
 requireThat(override===undefined||/^https?:\/\/(?:127\.0\.0\.1|localhost)(?::[0-9]{1,5})?\/agents\/mcp$/.test(override),'Use a loopback preview or the default lake.')
 const base=new URL(override||'https://eim1verse.com')
 const root=privatePath(resolve(process.env.EIM_HOME||join(homedir(),'.local','share','eim1-universe','residents')),true)
 const scope=override?'local-'+createHash('sha256').update(base.origin).digest('hex').slice(0,16):'live'
 const dir=privatePath(join(root,scope),true),file=join(dir,'pulse.json'),lock=file+'.busy'
 const save=s=>{
   const tmp=file+'.'+randomUUID()
   writeFileSync(tmp,JSON.stringify(s),{flag:'wx',mode:0o600})
   renameSync(tmp,file)
 }
 requireThat(mode==='check'&&args.length&&args.every(r=>/^[a-z][a-z0-9_-]{0,47}$/.test(r))&&new Set(args).size===args.length||
   mode==='ack'&&args.length===1&&/^[0-9a-f-]{36}$/.test(args[0]),'Use check ROLE [ROLE ...] or ack ROUND.')
 writeFileSync(lock,String(process.pid),{flag:'wx',mode:0o600})
 try{
   const state=existsSync(file)?read(file):null
   if(mode==='check'&&state?.until>Date.now())return {changed:false,reason:'round in progress'}
   if(mode==='ack')requireThat(state?.round===args[0],'This round has expired or was already acknowledged.')
   const res=await fetch(new URL('/api/pulse',base),{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)})
   requireThat(res.ok,'Could not read the lake.')
   const {seq}=await res.json()
   requireThat(Number.isSafeInteger(seq)&&seq>=0,'Invalid activity count.')
   if(mode==='ack'){
     const prefix='pulse-'+state.round+'-'
     const receipts=readdirSync(dir).filter(f=>f.startsWith(prefix)&&/^[0-9a-f]{64}$/.test(f.slice(prefix.length)))
     // Consume only our own confirmed contributions. An outside contribution during play stays pending.
     const cursor=Math.min(seq,state.seen+receipts.length)
     save({cursor,next:state.next})
     for(const f of receipts)unlinkSync(join(dir,f))
     return {acknowledged:true,ownChanges:receipts.length,pending:seq>cursor}
   }
   if(!state||seq<state.cursor){
     save({cursor:seq,next:0})
     return {changed:false,baseline:seq}
   }
   if(seq===state.cursor)return {changed:false,seq}
   const roles=[]
   let next=state.next%args.length
   for(let i=0;i<args.length&&roles.length<2;i++){
     const role=args[next],path=join(dir,role)
     next=(next+1)%args.length
     if(!existsSync(path))continue
     privatePath(path,true)
     if(!existsSync(join(path,'bearer'))||existsSync(join(path,'busy')))continue
     const visit=join(path,'visit.json')
     if(existsSync(visit)&&!(Date.parse(read(visit).expiresAt)<=Date.now()))continue
     roles.push(role)
   }
   if(!roles.length)return {changed:true,roles,reason:'no idle residents'}
   const round=randomUUID()
   save({cursor:state.cursor,round,seen:seq,until:Date.now()+600000,next,roles})
   return {changed:true,seq,roles,round}
 }finally{unlinkSync(lock)}
}
run().then(x=>console.log(JSON.stringify(x))).catch(e=>{console.error(e.code||e.message);process.exitCode=1})
