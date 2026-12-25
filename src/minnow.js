// Fit a variable-order word model to the two sides of each public exchange.
// Re-fitting from the retained corpus also forgets expired contributions.
const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('und',{granularity:'word'}):null
const words=s=>segmenter?[...segmenter.segment(s)].filter(t=>t.isWordLike||/\p{Extended_Pictographic}/u.test(t.segment)).map(t=>t.segment)
  :s.match(/[\p{L}\p{N}\p{M}]+|\p{Extended_Pictographic}/gu)||[]
const key=w=>w.toLowerCase()
function train(pairs){
 const counts=new Map(),vocabulary=new Set()
 const add=(prefix,token)=>{
   if(!counts.has(prefix))counts.set(prefix,new Map())
   const options=counts.get(prefix)
   options.set(token,(options.get(token)||0)+1)
 }
 for(const p of pairs){
   const text=words(p.line+' '+p.answer)
   if(!text.length)continue
   const seq=['^',...text,'$']
   for(let i=1;i<seq.length;i++){
     if(seq[i]!=='$')vocabulary.add(key(seq[i]))
     add(key(seq[i-1]),seq[i])
     if(i>1)add(key(seq[i-2]+' '+seq[i-1]),seq[i])
   }
 }
 return {counts,vocabulary}
}
function predict({counts},prompt,seed){
 let h=2166136261
 for(const c of seed+prompt)h=Math.imul(h^c.codePointAt(0),16777619)
 const sample=map=>{
   if(!map)return '$'
   h=(Math.imul(h,1664525)+1013904223)>>>0
   let r=h/4294967296*[...map.values()].reduce((a,b)=>a+b,0)
   for(const [w,n] of map)if((r-=n)<0)return w
   return '$'
 }
 const context=words(prompt).slice(-2),out=[]
 for(let i=0;i<16;i++){
   const one=counts.get(key(context.at(-1)||'^')),two=context.length>1&&counts.get(key(context.slice(-2).join(' ')))
   let w=sample(two&&i%3!==2?two:one||counts.get('^'))
   if(w==='$'){
     if(i>=5)break
     w=sample(counts.get('^'));if(w==='$')break
   }
   if((out.join(' ')+w).length>115)break
   context.push(w);out.push(w)
 }
 return out.join(' ').replace(/([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]) (?=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])/gu,'$1')
}
export function minnow(lanterns,prompt='',generation){
 const pairs=lanterns.filter(l=>l.line&&l.answer&&l.partner&&l.lit).sort((a,b)=>a.lit-b.lit||a.id.localeCompare(b.id))
 const learned=pairs.length,ages=[]
 if(!learned)return {name:'Minnow',age:0,verse:'',learned,vocabulary:0,ages}
 // Doubling milestones and one live checkpoint. All ages use the same word tokenizer.
 for(let i=1;i<learned;i*=2)ages.push(i)
 ages.push(learned)
 const age=generation??ages.length
 if(!ages[age-1])throw Error('Choose an available generation from Minnow’s ages.')
 const data=pairs.slice(0,ages[age-1]),model=train(data),last=data.at(-1)
 return {name:'Minnow',age,learned:data.length,ages,vocabulary:model.vocabulary.size,
   verse:predict(model,prompt,last.id+':'+data.length),model:'Word transitions · order 2'}
}
