// A verse grows around the latest completed exchange. Only public lines enter it.
function segments(granularity) {
  try {return new Intl.Segmenter('und',{granularity})} catch {
    return {segment(text) {
      if (granularity==='grapheme') return [{segment:text}]
      return Array.from(text.matchAll(/[\p{L}\p{M}\p{N}]+|\p{Extended_Pictographic}/gu), m=>({segment:m[0],index:m.index,isWordLike:true}))
    }}
  }
}
const words=segments('word'), glyphs=segments('grapheme')

function read(text) {
  if (typeof text !== 'string' || /[<>@]|https?:|www\.|\b(?:[a-f0-9]{32}){1,2}\b/i.test(text)) return []
  const clean = text.normalize('NFC').replace(/[\p{Cc}\p{Bidi_Control}\u200B\uFEFF]/gu, ' ')
  return [...words.segment(clean)].filter(t => t.isWordLike || /[\p{Extended_Pictographic}\p{Regional_Indicator}]/u.test(t.segment))
    .map(t => ({word:t.segment, key:t.segment.toLowerCase(), at:t.index}))
}

// Keep unspaced writing intact. Never bisect a grapheme to fit the display.
function fragment(tokens, limit) {
  let out = '', end = 0
  for (const {word,at} of tokens) {
    const next = out + (out && at > end ? ' ' : '') + word
    if (next.length > limit) {
      if (!out) for (const {segment} of glyphs.segment(word)) {
        if (out.length + segment.length > limit) break
        out += segment
      }
      break
    }
    out = next
    end = at + word.length
  }
  return out
}

export function minnow(lanterns) {
  const pairs = []
  for (const l of Array.isArray(lanterns) ? lanterns : []) {
    if (!l?.answer || l.lit === null || l.partner === null) continue
    const a = read(l.line), b = read(l.answer)
    if (a.length && b.length) pairs.push({a,b,lit:Number(l.lit ?? l.at) || 0})
  }
  const learned = pairs.length
  if (!learned) return {name:'Minnow', age:0, verse:'', learned:0}
  // A new age at 1, 2, 4, 8… pairs. Older voices supply longer phrases.
  const age = 1 + Math.floor(Math.log2(learned)), span = Math.min(5, age + 1)
  const [now, ...past] = pairs.sort((a,b) => b.lit - a.lit)
  const lines = past.flatMap(p => [p.a,p.b])
  const keys = new Set([...now.a,...now.b].map(t => t.key))
  // Prefer a distinctive shared word with a continuation. A tie favors older echoes.
  let echo = [], best = 0, seed = 0
  for (const key of keys) for (const ch of key) seed = (31 * seed + ch.codePointAt(0)) >>> 0
  for (const line of lines) for (let i = 0; i + 1 < line.length; i++) {
    const key = line[i].key
    if (keys.has(key) && key.length >= best) {
      echo = line.slice(i + 1, i + span + 2)
      best = key.length
    }
  }
  if (!echo.length && lines.length) echo = lines[seed % lines.length].slice(-span)
  const width = echo.length ? 30 : 46
  const verse = [fragment(now.a.slice(0,span),width), fragment(echo,width), fragment(now.b.slice(-span - 1),width)]
    .filter(Boolean).join(' · ')
  return {name:'Minnow', age, verse, learned}
}
