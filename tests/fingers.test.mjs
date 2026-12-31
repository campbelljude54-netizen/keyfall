// node tests/fingers.test.mjs   Published fingerings (scales: faculty.evansville.edu/gu2/Scales.htm) against ours.
import * as A from '../js/arrange.js';import {STARTERS} from '../js/songs.js';import assert from 'assert';
const M=[0,2,4,5,7,9,11,12,14,16,17,19,21,23,24],seq=(ps,h,gap=.3)=>A.addFingers(ps.map((p,i)=>({t:i*gap,d:gap*.95,p,v:.7,h}))).map(n=>n.f).join('');
const R={C:[60,'123123412312345'],G:[55,'123123412312345'],D:[62,'123123412312345'],A:[57,'123123412312345'],E:[64,'123123412312345'],F:[65,'123412312341234'],B:[59,'123123412312345'],Bb:[58,'412312341231234'],Eb:[63,'312341231234123'],Ab:[56,'341231234123123'],Db:[61,'231231234123123']};
const L={C:[48,'543213214321321'],G:[43,'543213214321321'],D:[50,'543213214321321'],A:[45,'543213214321321'],E:[40,'543213214321321'],F:[41,'543213214321321'],B:[47,'432143213214321'],Bb:[46,'321432132143213'],Eb:[51,'321432132143213'],Ab:[44,'321432132143213'],Db:[49,'321432132143213']};
let same=0,all=0;
for(const [h,T] of [[1,R],[0,L]])for(const k in T){const [b,want]=T[k],got=seq(M.map(x=>b+x),h),n=[...got].filter((c,i)=>c===want[i]).length;same+=n;all+=15;console.log(h?'RH':'LH',k.padEnd(2),got,want,n)}
console.log('scales agree',(100*same/all).toFixed(0)+'%');assert(same/all>.85);
const chord=(ps,h)=>{const ns=A.addFingers(ps.map(p=>({t:0,d:1,p,v:.7,h})));return ns.map(n=>n.f).join('')};
for(const [ps,r,l] of [[[60,64,67],'135','531'],[[64,67,72],'125','531'],[[67,72,76],'135','521'],[[60,64,67,70],'1235','5321'],[[60,72],'15','51'],[[60,64,67,72],'1235','5321|5421']])console.log(ps.join(),chord(ps,1),r,chord(ps,0),l);
console.log('arp C',seq([60,64,67,72,76,79,84],1),'1231235',seq([48,52,55,60,64,67,72],0),'5421421');
for(const s of STARTERS){const ns=A.addFingers(s.notes.map(n=>({...n})));for(const h of [1,0])console.log(s.title,h?'RH':'LH',A.clusters(ns.filter(n=>n.h===h)).slice(0,26).map(c=>c.notes.map(n=>n.f).join('+')).join(' '))}
// nobody is asked for a stretch a hand cannot make
export function check(ns){
  let bad=0,tot=0;for(const h of [0,1]){const cs=A.clusters(ns.filter(n=>n.h===h&&n.f));
    cs.forEach((c,i)=>{const ps=c.notes.map(n=>n.p),fs=c.notes.map(n=>n.f);tot++;assert(new Set(fs).size===new Set(ps).size,'one finger, one key');assert(Math.max(...ps)-Math.min(...ps)<=16);
      const q=cs[i-1];if(!q||c.t-q.t>.3)return;if(q.notes.some(a=>c.notes.some(b=>!A.reachable(a.f,a.p,b.f,b.p,h?1:-1))))bad++})}
  let leap=0;for(const h of [0,1]){const cs=A.clusters(ns.filter(n=>n.h===h&&n.f));cs.forEach((c,i)=>{if(!i)return;const r=x=>[Math.min(...x.notes.map(n=>n.p)),Math.max(...x.notes.map(n=>n.p))],[a,z]=r(cs[i-1]),[lo,hi]=r(c),far=Math.max(0,hi-a-15,z-15-lo);if(far>(c.t-cs[i-1].t-.04)*90)leap++})}
  return [bad,leap,tot,ns.filter(n=>n.x).length];
}
if(process.argv[2]){const fs=await import('fs');for(const f of process.argv.slice(2)){const ns=JSON.parse(fs.readFileSync(f)).map(({h,...n})=>({v:.7,...n}));const t=Date.now(),o=A.addFingers(A.splitHands(A.clean(ns)));console.log(f,'moves/impossible leaps/steps/left out',check(o),Date.now()-t,'ms')}}
for(const s of STARTERS)console.log(s.title,check(A.addFingers(s.notes.map(n=>({...n})))));
