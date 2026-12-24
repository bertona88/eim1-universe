import {build} from 'esbuild'
import {readFileSync as read, writeFileSync as write, readdirSync} from 'node:fs'
const files={}
files['/guide']=['text/html; charset=utf-8',read('public/guide.html','utf8')]
files['/share.jpg']=['image/jpeg',read('public/share.jpg').toString('base64'),true]
files['/robots.txt']=['text/plain; charset=utf-8',read('public/robots.txt','utf8')]
files['/sitemap.xml']=['application/xml; charset=utf-8',read('public/sitemap.xml','utf8')]
const b=await build({entryPoints:['src/main.js','src/game.css'],bundle:true,minify:true,write:false,outdir:'web',target:'es2021',format:'esm',legalComments:'inline'})
for(const o of b.outputFiles) {
  let name=o.path.split('/').pop()
  files['/'+name]=[(name.endsWith('.css')?'text/css':'text/javascript')+'; charset=utf-8',o.text]
}
files['/index.html']=['text/html; charset=utf-8',read('src/index.html','utf8')]
for (const name of readdirSync('assets'))if(name.endsWith('.mp3')) files['/'+name]=['audio/mpeg',read('assets/'+name).toString('base64'),true]
files['/licenses.txt']=['text/plain; charset=utf-8',['LICENSE','node_modules/three/LICENSE','assets/LICENSE.txt'].map(name=>read(name,'utf8')).join('\n')]
write('worker/index.js','const FILES='+JSON.stringify(files)+';\n'+read('worker/host.js','utf8'))
