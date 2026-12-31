// Where every finger is at any moment. Positions are in white-key widths across the whole piano, so nothing here depends
// on the screen. A finger is exactly on its key when the note sounds, stays until the note ends, and only then travels.
import {isBlack} from './arrange.js';
export const whiteOf=p=>Math.floor(p/12)*7+[0,0,1,1,2,3,3,4,4,5,5,6][p%12];
export const keyX=p=>whiteOf(p)+(isBlack(p)?1:.5);
const smooth=k=>k<=0?0:k>=1?1:k*k*(3-2*k),band=n=>[n*.8,n*1.22];
// cs: one hand's notes in groups [{t,notes}], s: 1 right hand, -1 left
export function plan(cs,s){
  let prev=null;
  return cs.map((c,i)=>{
    const busy=new Map();for(const n of c.notes)busy.set(n.f,{x:keyX(n.p),black:isBlack(n.p),t:c.t,end:n.t+n.d,n});
    // a key still held from before keeps its finger
    if(prev)for(const [f,b] of prev.busy)if(!busy.has(f)&&b.end>c.t+.12&&[...busy].every(([g,o])=>{const d=s*(b.x-o.x)*Math.sign(f-g);return d>.5&&d<Math.abs(f-g)*1.8}))busy.set(f,{...b,held:true});
    const x=[],black=[],at=[...busy];
    for(let f=1;f<=5;f++){
      const b=busy.get(f);if(b){x[f]=b.x;black[f]=b.black;continue}
      // where it would like to wait: over its next key, else where it already is
      let want=null,dark=false;
      for(const q of cs.slice(i+1,i+4)){if(q.t-c.t>1.6)break;const n=q.notes.find(n=>n.f===f);if(n){want=keyX(n.p);dark=isBlack(n.p);break}}
      const near=at.reduce((a,b)=>Math.abs(b[0]-f)<Math.abs(a[0]-f)?b:a);
      if(want===null)want=prev?prev.x[f]:near[1].x+s*(f-near[0]);
      // but never tangled with, or stretched away from, the fingers that are playing
      let lo=-1e9,hi=1e9;for(const [g,o] of at){let [a,b]=band(Math.abs(f-g));if(f===1||g===1)b+=.5;const e=[o.x+s*Math.sign(f-g)*a,o.x+s*Math.sign(f-g)*b].sort((p,q)=>p-q);lo=Math.max(lo,e[0]);hi=Math.min(hi,e[1])}
      const go=lo<=hi?Math.max(lo,Math.min(hi,want)):(lo+hi)/2;
      x[f]=go;black[f]=dark&&Math.abs(go-want)<.05;
    }
    // idle neighbors keep their distance from each other
    for(let k=0;k<12;k++)for(let f=1;f<5;f++){const d=.78-s*(x[f+1]-x[f]);if(d>0){const a=busy.has(f),b=busy.has(f+1);if(a&&b)continue;if(!a)x[f]-=s*d*(b?1:.5);if(!b)x[f+1]+=s*d*(a?1:.5)}}
    return prev={t:c.t,busy,x,black,end:Math.max(...c.notes.map(n=>n.t+n.d))};
  });
}
// The hand at a moment: [{f,x,black,down,lift}] for fingers 1 to 5. waiting: the notes the lesson is stopped at.
export function pose(ps,now,waiting,pulse=1){
  if(!ps?.length)return null;
  let k=0;while(k+1<ps.length&&ps[k+1].t<=now+1e-6)k++;
  const a=ps[k],b=ps[k+1],out=[];
  for(let f=1;f<=5;f++){
    let x=a.x[f],black=+a.black[f],lift=0;const u=a.busy.get(f);
    if(b){
      const far=Math.abs(b.x[f]-a.x[f]),due=b.t-Math.min(.05,(b.t-a.t)*.2),need=Math.min((b.t-a.t)*.55,.12+.035*far),free=u?u.end:Math.min(a.end,a.t+.25),from=Math.max(a.t,Math.min(free,due-need)),to=Math.min(due,Math.max(from+need,from+.34)),e=smooth((now-from)/(to-from));
      x+=(b.x[f]-x)*e;black+=(+b.black[f]-black)*e;lift=Math.sin(Math.PI*e)*Math.min(1,far);
    }
    let down=u&&now>=u.t-1e-6&&now<u.end?1:0;
    if(u&&!u.held&&waiting?.includes(u.n))down=.35+.65*pulse;
    const c=b?.busy.get(f);if(c&&!c.held&&!down)down=Math.max(0,1-(c.t-now)/.06);
    out.push({f,x,black,down,lift,use:!!(u&&(now<u.end||waiting?.includes(u.n)))||!!(!waiting&&c&&c.t-now<.35),n:u?.n});
  }
  return out;
}
