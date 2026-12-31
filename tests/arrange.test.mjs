// node tests/arrange.test.mjs
import assert from 'assert';import {STARTERS} from '../js/songs.js';import * as A from '../js/arrange.js';
for(const s of STARTERS){
  const bare=s.notes.map(({h,...n})=>n),got=A.splitHands(bare),same=got.filter((n,i)=>n.h===s.notes[i].h).length/got.length;
  console.log(s.title,'hands agree',(100*same).toFixed(0)+'%');assert(same>.85);
  for(let l=0;l<3;l++){
    const ns=A.addFingers(A.atLevel(s.notes.map(n=>({...n})),l)),st=A.lessonSteps(ns);
    assert(ns.length&&ns.every(n=>n.f>=1&&n.f<=5));
    for(const h of [0,1]){const mine=ns.filter(n=>n.h===h);if(!mine.length)continue;const ps=st.filter(x=>x.part!==undefined&&(x.hand===h||x.hand===null)),n=mine.filter(n=>ps.some(p=>n.t>=p.from-.001&&n.t<p.to-.001)).length;assert.equal(n,mine.length,'every note is taught')}
    console.log('  ',A.LEVELS[l],ns.length,'notes',st.length,'steps');
  }
}
const c=A.clean([{t:0,d:.5,p:60,v:.5},{t:.02,d:.6,p:60,v:.6},{t:1,d:.02,p:61,v:.05},{t:2,d:.1,p:62,v:.3}]);assert.deepEqual(c.map(n=>n.p),[60,62]);
assert.deepEqual(A.clean([]),[]);
