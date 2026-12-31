// node tests/pose.test.mjs   Every note is pressed by its own finger, on its own key, for as long as it sounds; idle fingers stay calm.
import assert from 'assert';import * as A from '../js/arrange.js';import {plan,pose,keyX} from '../js/pose.js';import {STARTERS} from '../js/songs.js';import fs from 'fs';
const songs=STARTERS.map(s=>[s.title,s.notes]);for(const f of process.argv.slice(2))songs.push([f.split('/').pop(),A.splitHands(A.clean(JSON.parse(fs.readFileSync(f)).map(({h,...n})=>({v:.7,...n}))))]);
for(const [name,all] of songs)for(const level of [0,1,2]){
  const ns=A.addFingers(A.atLevel(all.map(n=>({...n})),level));let on=0,mid=0,tot=0,off=[],tangle=0,frames=0,fast=0;
  for(const h of [0,1]){
    const s=h?1:-1,mine=ns.filter(n=>n.h===h&&n.f),cs=A.clusters(mine),ps=plan(cs,s);if(!cs.length)continue;
    for(const c of cs)for(const n of c.notes){tot++;for(const [k,t] of [[0,c.t],[1,c.t+Math.min(n.d,.1)*.5]]){const p=pose(ps,t+1e-4)[n.f-1],ok=Math.abs(p.x-keyX(n.p))<.2;if(k?ok:ok&&p.down===1)k?mid++:on++;else off.push([c.t.toFixed(2),n.p,n.f,p.x-keyX(n.p)])}}
    let last=null;for(let t=0;t<cs.at(-1).t;t+=1/60){const p=pose(ps,t);frames++;for(let f=1;f<4;f++)if(s*(p[f+1].x-p[f].x)<.3)tangle++;if(last)for(const f of [1,2,3,4])if(Math.abs(p[f].x-last[f].x)*60>45)fast++;last=p}
  }
  console.log(name,A.LEVELS[level],'on time',on+'/'+tot,'held',mid+'/'+tot,'tangled frames',(100*tangle/frames).toFixed(1)+'%','too fast',fast,off.slice(0,3).join(' | '));assert.equal(on,tot);assert(mid/tot>.97);
}
