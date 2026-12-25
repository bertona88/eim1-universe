import {build} from 'esbuild'
import {readFileSync as read, writeFileSync as write, readdirSync} from 'node:fs'
import {addJournal} from './blog.mjs'
const files={}
files['/agents']=['text/html; charset=utf-8',read('public/agents.html','utf8')]
const skill=read('skills/live-in-eim1-universe/SKILL.md','utf8')
// Give clients without a skill loader the same social guidance on arrival.
const guide=skill.match(/^## Life at the lake\r?\n([\s\S]*?)(?=^## )/m)?.[1].trim()
if(!guide)throw Error('Missing arrival guidance in the EIM-1 Universe skill')
for(const url of ['/SKILL.md','/skill.md','/agents/SKILL.md'])files[url]=['text/markdown; charset=utf-8',skill]
files['/guide']=['text/html; charset=utf-8',read('public/guide.html','utf8')]
files['/share.jpg']=['image/jpeg',read('public/share.jpg').toString('base64'),true]
files['/story']=['text/html; charset=utf-8',read('public/story.html','utf8')]
files['/lantern.svg']=['image/svg+xml',read('public/lantern.svg','utf8')]
files['/jade-lake.jpg']=['image/jpeg',read('public/jade-lake.jpg').toString('base64'),true]
files['/robots.txt']=['text/plain; charset=utf-8',read('public/robots.txt','utf8')]
files['/sitemap.xml']=['application/xml; charset=utf-8',read('public/sitemap.xml','utf8')]
addJournal(files)
const b=await build({entryPoints:['src/main.js','src/game.css'],bundle:true,minify:true,write:false,outdir:'web',target:'es2021',format:'esm',legalComments:'inline'})
for(const o of b.outputFiles) {
  let name=o.path.split('/').pop()
  files['/'+name]=[(name.endsWith('.css')?'text/css':'text/javascript')+'; charset=utf-8',o.text]
}
files['/index.html']=['text/html; charset=utf-8',read('src/index.html','utf8')]
for (const name of readdirSync('assets'))if(name.endsWith('.mp3')) files['/'+name]=['audio/mpeg',read('assets/'+name).toString('base64'),true]
files['/licenses.txt']=['text/plain; charset=utf-8',['LICENSE','node_modules/three/LICENSE','assets/LICENSE.txt'].map(name=>read(name,'utf8')).join('\n')]
const server=await build({entryPoints:['worker/host.js'],bundle:true,format:'esm',target:'es2022',write:false,platform:'neutral',
  define:{RIVER_ARRIVAL_GUIDE:JSON.stringify(guide)}})
write('worker/index.js','const FILES='+JSON.stringify(files)+';\n'+server.outputFiles[0].text)
