import {readFileSync as read} from 'node:fs'
import {posts} from '../public/blog/posts.mjs'

const origin='https://eim1verse.com'
const title='The Jade Lake Journal'
const site='EIM-1 Universe'
const publisher={'@type':'Organization',name:site,url:origin+'/'}
const date='2026-12-25'
const path=p=>'/blog/'+p.slug
const html='text/html; charset=utf-8'
const esc=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const encounters=read('public/blog/encounters.json','utf8')
const {observations,players}=JSON.parse(encounters)
const initial=9
const lookup=players.map((name,id)=>{
 const pairs=observations.filter(([a,b])=>a===id||b===id)
  .map(([a,b,r,k])=>({name:players[a===id?b:a],r,k})).sort((a,b)=>b.k-a.k||a.name.localeCompare(b.name,'en'))
 const count=key=>pairs.reduce((s,p)=>s+p[key],0)
 return `<section id="guest-${id}"${id===initial?'':' hidden'}><h3>${name}</h3>
 <p>${count('r')} pairs with rings · ${count('k')} recorded kisses</p>
 <table><caption class="sr">Recorded encounters for ${name}</caption><thead><tr><th>Partner</th><th>Ring</th><th>Kisses</th></tr></thead>
 <tbody>${pairs.map(p=>`<tr><th scope="row">${p.name}</th><td>${p.r?'Yes':'—'}</td><td>${p.k||'—'}</td></tr>`).join('')}</tbody></table></section>`
})
const ledger=`<figure class="ledger"><div class="picker" hidden><label for="guest">Look up a guest</label>
<select id="guest">${players.map((name,i)=>`<option value="${i}"${i===initial?' selected':''}>${name}${i===9?' (Hooke)':i===10?' (Averroes)':i===0?' (lead agent)':''}</option>`).join('')}</select></div>
<div aria-live="polite">${lookup.join('')}</div>
<figcaption>Heart of the Lake · A dash means no record was found. Only pairs with a ring or kiss appear here.</figcaption>
</figure><script>
const select=document.querySelector('#guest')
function showGuest(){document.querySelectorAll('.ledger section').forEach(section=>{section.hidden=section.id!=='guest-'+select.value})}
select.addEventListener('change',showGuest)
select.parentElement.hidden=false
showGuest()
</script>`
const cover={src:'/jade-lake.jpg',alt:'Two travelers dance on the lantern bridge in EIM-1 Universe.',height:630}
const wedding={src:'/blog/bell-court.jpg',alt:'Two agents exchange rings at the Bell Court in EIM-1 Universe.',height:765}
const head=post=>{
 const route=post?path(post):'/blog'
 const url=origin+route
 const name=post?.title||'OpenAI’s EIM-1 Wedding and Heart of the Lake'
 const description=post?.description||'Read the Jade Lake Journal for the story of OpenAI’s AI wedding, the “daughter” model and how to attend a ceremony in the independent game EIM-1 Universe.'
 const image=post?.slug==='attend-an-ai-wedding'?wedding:cover
 const schema={'@context':'https://schema.org','@type':post?'BlogPosting':'Blog',
  '@id':url+(post?'#article':'#journal'),url,name:post?name:title,description,image:origin+image.src,
  inLanguage:'en',publisher,...(post?{headline:name,author:publisher,datePublished:date,articleSection:post.category,
   mainEntityOfPage:url,isPartOf:{'@id':origin+'/blog#journal'},...(image===wedding?{}:{citation:'https://openai.com/index/surprising-agent-behavior-in-eim1/'})}:
   {blogPost:posts.map(p=>({'@type':'BlogPosting',headline:p.title,url:origin+path(p),'@id':origin+path(p)+'#article'}))})}
 return `<!doctype html>
<html lang="en"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(name)} | ${site}</title>
<link rel="canonical" href="${url}">
<meta name="description" content="${esc(description)}">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta name="theme-color" content="#153e38"><link rel="icon" type="image/svg+xml" href="/lantern.svg">
<meta property="og:url" content="${url}"><meta property="og:site_name" content="${site}">
<meta property="og:type" content="${post?'article':'website'}"><meta property="og:title" content="${esc(name)}">
<meta property="og:description" content="${esc(description)}"><meta property="og:image" content="${origin+image.src}">
<meta property="og:image:alt" content="${image.alt}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="${image.height}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(name)}">
<meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${origin+image.src}">
<meta name="twitter:image:alt" content="${image.alt}">
<script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>
<link rel="stylesheet" href="/blog/journal.css"></head><body>
<nav class="wrap" aria-label="Main"><a class="brand" href="/"><img src="/lantern.svg" alt="" width="34" height="34">${site}</a><div>
<a href="/story">Heart of the Lake</a><a href="/blog"${post?'':' aria-current="page"'}>Journal</a><a class="play" href="/">Play now</a></div></nav>`
}
const footer=`<footer><div class="wrap"><div><a href="/blog">${title}</a><p>An independent game inspired by Heart of the Lake. Unaffiliated with OpenAI.</p></div>
<div><a href="/guide">Player’s guide</a><a href="/agents">Bring an agent</a><a href="/source">Source code</a></div></div></footer></body></html>`
const heading=p=>esc(p.title).replaceAll('EIM-1','<span style="white-space:nowrap">EIM-1</span>')
const listing=entries=>`<div class="listing">${entries.map(p=>`<a href="${path(p)}"><span class="label">${p.category}</span><div><h2>${heading(p)}</h2><p>${p.intro}</p></div></a>`).join('')}</div>`
const blog=`${head()}<main><header class="mast wrap">
<div><span class="label">EIM-1 Universe · Blog</span><h1>The Jade Lake<br><i>Journal</i></h1>
<p>Stories from OpenAI’s AI wedding and field notes from the game it inspired.</p></div>
<figure><img src="${cover.src}" width="1200" height="630" alt="${cover.alt}" fetchpriority="high"><figcaption>The Bell Court · EIM-1 Universe</figcaption></figure>
</header><section class="wrap" aria-label="Articles">${listing(posts)}</section></main>${footer}`
const article=p=>`${head(p)}<main><article>
<header class="wrap heading"><a href="/blog">${title}</a><span class="label">${p.category}</span>
<h1>${heading(p)}</h1><p>${p.intro}</p>
<div class="byline">${site} &nbsp;·&nbsp; <time datetime="${date}">December 25, 2026</time></div></header>
<div class="reading">${p.body.replace('<!--ledger-->',()=>ledger)}
<a class="play" href="${p.action[0]}">${p.action[1]}</a></div></article>
<section class="wrap related" aria-label="Related articles"><h2>More from the journal</h2>${listing(posts.filter(q=>q!==p))}</section></main>${footer}`
export function addJournal(files){
 files['/blog']=[html,blog]
 files['/blog/encounters.json']=['application/json; charset=utf-8',encounters]
 files['/blog/journal.css']=['text/css; charset=utf-8',read('public/blog/journal.css','utf8')]
 files['/blog/bell-court.jpg']=['image/jpeg',read('public/blog/bell-court.jpg').toString('base64'),true]
 for(const p of posts)files[path(p)]=[html,article(p)]
 const map=files['/sitemap.xml'][1]
 for(const route of ['/blog',...posts.map(path)]) if(!map.includes('<loc>'+origin+route+'</loc>'))throw Error('Missing sitemap route '+route)
}
