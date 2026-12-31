// Starter songs (all public domain). Notation: "pitch:beats", "+" joins a chord, "r" is a rest.
const N={c:0,d:2,e:4,f:5,g:7,a:9,b:11};
export const pitchOf=s=>{const m=/^([a-g])([#b]?)(\d)$/.exec(s);return 12*(+m[3]+1)+N[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0)};
function line(txt,spb,hand,v){
  const out=[];let b=0,d=1;
  for(const tok of txt.trim().split(/\s+/)){
    if(tok==='|')continue;
    const [p,len]=tok.split(':');if(len)d=+len;
    if(p!=='r')for(const q of p.split('+'))out.push({t:b*spb,d:d*spb*.94,p:pitchOf(q),v,h:hand});
    b+=d;
  }
  return out;
}
const song=(id,title,by,bpm,r,l)=>({id,title,by,starter:true,bpm,notes:[...line(r,60/bpm,1,.75),...line(l,60/bpm,0,.55)].sort((a,b)=>a.t-b.t||a.p-b.p)});
const rep=(s,n)=>Array(n).fill(s).join(' ');
const bach=[['c4','e4','g4','c5','e5'],['c4','d4','a4','d5','f5'],['b3','d4','g4','d5','f5'],['c4','e4','g4','c5','e5'],['c4','e4','a4','e5','a5'],['c4','d4','f#4','a4','d5'],['b3','d4','g4','d5','g5'],['b3','c4','e4','g4','c5']];
export const STARTERS=[
 song('ode','Ode to Joy','Beethoven',92,
  'e4:1 e4 f4 g4 g4 f4 e4 d4 c4 c4 d4 e4 e4:1.5 d4:.5 d4:2 e4:1 e4 f4 g4 g4 f4 e4 d4 c4 c4 d4 e4 d4:1.5 c4:.5 c4:2',
  'c3:4 g2 c3 g2 c3 g2 c3 g2:2 c3:2'),
 song('twinkle','Twinkle, Twinkle','Traditional',96,
  'c4:1 c4 g4 g4 a4 a4 g4:2 f4:1 f4 e4 e4 d4 d4 c4:2 g4:1 g4 f4 f4 e4 e4 d4:2 g4:1 g4 f4 f4 e4 e4 d4:2 c4:1 c4 g4 g4 a4 a4 g4:2 f4:1 f4 e4 e4 d4 d4 c4:2',
  'c3:2 e3 f3 e3 d3 c3 g2 c3 e3 d3 c3 g2 e3 d3 c3 g2 c3 e3 f3 e3 d3 c3 g2 c3'),
 song('elise','Für Elise','Beethoven',72,
  'e5:.25 d#5 | e5 d#5 e5 b4 d5 c5 a4:.5 r:.25 c4 e4 a4 b4:.5 r:.25 e4 g#4 b4 c5:.5 r:.25 e4 e5 d#5 e5 d#5 e5 b4 d5 c5 a4:.5 r:.25 c4 e4 a4 b4:.5 r:.25 e4 c5 b4 a4:1',
  'r:.5 r:1.5 a2:.25 e3 a3 r:.75 e2:.25 e3 g#3 r:.75 a2:.25 e3 a3 r:.75 r:1.5 a2:.25 e3 a3 r:.75 e2:.25 e3 g#3 r:.75 a2:.25 e3 a3:.5'),
 song('prelude','Prelude in C','Bach',66,
  bach.map(b=>rep(`r:.5 ${b[2]}:.25 ${b[3]} ${b[4]} ${b[2]} ${b[3]} ${b[4]}`,2)).join(' ')+' c4+e4+g4+c5:3',
  bach.map(b=>rep(`${b[0]}:.25 ${b[1]}:1.75`,2)).join(' ')+' c3:3')
];
