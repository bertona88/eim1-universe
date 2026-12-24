export const INTRO = [
  ['Lian', 'Bell keeper', 'I saved the first lantern for you. Every year, we write a wish on seven scraps of silk and give it to the river. Will you carry ours?', 'Choose a wish for the valley.', 'A wish'],
  ['Yue', 'Weaver', 'I can give you silk, if you help untangle it. The evening breeze has mixed up all three threads.', 'Touch the spools from palest to darkest.', 'Moon silk'],
  ['Shu', 'Scribe', 'Each line I write fades as the sun moves across the wall. Put these words in order before I forget the poem.', 'Begin with the moon. End in the water.', 'A verse'],
  ['An', 'Stargazer', 'Last night three lights passed through the gate. If we remember the pattern, the sky will share a little fire.', 'Watch the lights, then repeat their order.', 'Star fire'],
  ['Sen', 'Tea host', 'Tea keeps a conversation warm. Take the pot off the heat while the needle is inside the gold band.', 'Stop the needle in the gold band.', 'A cup of tea'],
  ['Feng', 'Kite maker', 'One string for you. One for me. I can feel the wind changing. Can you follow it?', 'Match four turns of the wind.', 'A kite tail'],
  ['Jin', 'Lamplighter', 'We have silk, ink, fire and two steady hands. Help me fold this wish into a lantern. Everyone is coming to see it fly.', 'Fold the paper from the outside in.', 'The lantern']
]
export const MOTIFS=['May we find each other again','May we be brave enough to change','May the river remember our names']
export const PEOPLE=[
  ...INTRO.map(p=>[p[0],p[1]]),
  ['Lin','Flute carver'],['Yun','Ferry pilot'],['Yu','Cloud reader'],['Tao','Potter'],['Mei','Florist'],['Qiu','Post runner'],['Bao','Archivist'],['Xia','Boatwright'],['Ren','Dancer'],['Hua','Gardener']
]
export const LINES=[
  'That sound between the bells? It’s the whole valley holding its breath.',
  'A red knot at the end of a blue thread means I’ll be coming home.',
  'There’s room for one more line on my sleeve. I’m saving it for a friend.',
  'Look through the gate at dusk. For a moment the lake holds two skies.',
  'I always set out an extra cup. Someone always comes.',
  'A broken kite taught me more about flying than a hundred perfect ones.',
  'Think how many hands a single light has passed through.',
  'The first thing I carve into a flute is a little silence.',
  'I used to take people across. Now half of them fly, and the rest come for the stories.',
  'Yesterday the clouds looked like fish. Today the fish look like clouds.',
  'I leave a thumbprint in every cup so you know where to put yours.',
  'My grandmother grew these blossoms. They’re older than the bridge.',
  'I once delivered a letter to myself, a dozen years late.',
  'I count the years by the color of the wood under my feet.',
  'A boat needs a name before it needs a sail.',
  'When you dance, give the next person a little room to join in.',
  'When I was small, the trees were small too. Look at us now.'
]
export const GIFTS=['a silk knot','a paper crane','a little star','a tea charm','a wind chime','a tiny lantern']
export const PALETTES=[
  ['River jade',null],['Orchid dusk',['#825689','#472851','#f8c789']],['Porcelain',['#e9ebdb','#467695','#bd4a3b']],['Midnight',['#223354','#54668d','#efb669']],['Tea leaf',['#7b9750','#2c4a35','#f4e3a9']],['Peach blossom',['#ef9686','#9b333d','#ffd883']],['Festival gold',['#c14832','#832434','#ffce54']],
  ['Silver pine',['#558774','#1a4742','#c9ccdc']],['Amber mist',['#ebb769','#865541','#e9c6a9']],['Blue hour',['#4360a5','#282142','#8ddfd4']],['First snow',['#fff5de','#9dc6d7','#dc5e64']],['Star river',['#6e3763','#00a4a9','#ffffa0']]
]
export const SEASONS=['Spring','Summer','Autumn','Winter']
const paths={
  book:'<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14M5 8l4 .5M5 11l4 .5M15 8.5l4-.5M15 11.5l4-.5"/>',
  robe:'<path d="M9 3 2 6l1 7 4-2v9h10v-9l4 2 1-7-7-3-3 4zM7 12h10M15 3l-5 9M9 3l3 5M8 15h8"/>',
  map:'<path d="M2 5l7-2 6 3 7-2v15l-7 2-6-3-7 2zM9 3v15m6-12v15"/>',
  close:'<path d="M5 5l14 14m0-14L5 19"/>',
  play:'<path d="M7 4v16l12-8z"/>',
  mute:'<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',
  sound:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3v.1"/>',
  menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
  lantern:'<path d="M9 4V2h6v2M8 5h8C23 7 22 15 16 17H8C2 15 1 7 8 5ZM8 17h8v2H8zM12 19v4M10 5C7 8 7 14 10 17m4-12c3 3 3 9 0 12M12 5v12"/>',
  dance:'<circle cx="13" cy="4" r="2"/><path d="M3 4Q6 10 12 9t9-6M12 9l-2 6m-5 6 5-6 7 3 3-4"/>',
  jump:'<path d="M12 19V5c-3 6-7 8-10 8l3 4 7 2 7-2 3-4c-3 0-7-2-10-8zm-3-6 3 6 3-6"/>',
  eye:'<path d="M2 12Q12 -3 22 12 12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  talk:'<path d="M11 3a9 8 0 1 1-3 15l-5 2 1-5a9 8 0 0 1 7-12zM7 9h10m-10 4h6"/>',
  gift:'<path d="M3 8h18v4H3zm2 4v9h14v-9M12 8v13M12 8C1 7 7-3 12 8 17-3 23 7 12 8Z"/>',
  seal:'<path d="M12 1C6 8 6 16 12 21 18 16 18 8 12 1Zm0 20C3 20 1 13 1 7c5 1 10 6 11 14Zm0 0c9-1 11-8 11-14-5 1-10 6-11 14ZM3 22q9-2 18 0"/>',
  star:'<path d="M12 1 15 9l7 3-7 3-3 8-3-8-7-3 7-3z"/><path d="M12 7v10M7 12h10"/>',
  flag:'<path d="M5 22V2m1 2q4-3 8-1t7-1v10q-4 3-8 1t-7 1"/>',
  check:'<path d="m3 12 6 6L21 5"/>',
  time:'<circle cx="12" cy="12" r="9"/><path d="M12 5v7l5 3"/>',
  pin:'<path d="M12 22c2-3 7-8 7-13A7 7 0 0 0 5 9c0 5 5 10 7 13z"/><circle cx="12" cy="9" r="2.3"/>'
}
export const ico=name=>'<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[name]+'</svg>'

export const CHAPTERS=[
 [1,'The second spring','Yue found a knot of thread inside the bell. You tied it when this bridge was young. It still fits around your wrist. A fresh crop of blossoms fills the orchard.'],
 [3,'The ferry returns','Yun reaches the old wharf after three lifetimes away. A little tree has taken root in the bow of the ferry. She brings you its first amber leaf. New stars bloom above the lake.'],
 [6,'A sky in the water','An has spent six lifetimes mapping the stars. Tonight, under the arch, the water goes perfectly still. You can read the entire map in the luminous trails at your feet.'],
 [12,'The auburn veil','The valley has turned to gold. A white cloth has been growing on Yue’s loom for seven hundred winters. She folds it around your shoulders. It smells of plum blossoms.'],
 [24,'When the river remembers','Snow touches the orchard. The lamp Jin lit so many years ago comes drifting back. A thousand travelers have signed the silk. There, under all their names, is your first wish.']
]
