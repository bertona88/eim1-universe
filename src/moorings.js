export const pieces=['arch','spire','stone','plank','tree','lantern','sail','bell','flower','orb','roof','column']
export const gestures=['wave','bow','dance']
export const tides=['jade','peach','gold','violet']
export const moorings=Array.from({length:22},(_,i)=>{
 const a=i*Math.PI/11
 return {id:8+i,slot:i+1,name:'Isle '+(i+1),x:32.7*Math.sin(a),z:-32.7*Math.cos(a)}
})

export const visibleParts=d=>d.parts.filter(p=>(p.after??0)<=d.wins&&(p.before==null||p.before>d.wins))
export const milestone=d=>Math.min(...d.parts.flatMap(p=>[p.after,p.before]).filter(n=>n>d.wins))
