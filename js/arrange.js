// Turns a flat list of notes {t,d,p,v,h?} into something a beginner can play: hands, fingers, parts, lesson steps.
export const LEVELS=['Melody','Both hands','All notes'];
export const isBlack=p=>[1,3,6,8,10].includes(p%12);
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;

export function clean(notes){
  const last={},out=[];
  for(const n of [...notes].sort((a,b)=>a.t-b.t)){
    if(n.v<.1&&n.d<.05)continue;
    const z=last[n.p];
    if(z&&n.t-z.t<.035){z.d=Math.max(z.t+z.d,n.t+n.d)-z.t;z.v=Math.max(z.v,n.v);continue}
    if(z&&z.t+z.d>n.t)z.d=n.t-z.t;
    out.push(last[n.p]={...n,d:Math.max(.08,n.d)});
  }
  return out;
}
export function clusters(notes,gap=.06){
  const out=[];for(const n of notes){const c=out.at(-1);if(c&&n.t-c.t<=gap)c.notes.push(n);else out.push({t:n.t,notes:[n]})}
  return out;
}
// Share the notes between two hands a person could really use. Each hand takes at most five keys within an octave and needs
// time to travel. Notes no hand can get to are marked x: the app plays them and nobody is asked to.
const SPAN=12,EASY=9,COVER=12,FULL=5;
export function splitHands(notes){
  if(notes.every(n=>n.h===0||n.h===1))return notes;
  let beam=[{cost:0,pos:[[46,46,-9],[70,70,-9]],back:null}];
  const cs=clusters(notes).map(c=>({t:c.t,notes:c.notes.sort((a,b)=>a.p-b.p)}));
  for(const c of cs){
    const ps=c.notes.map(n=>n.p),N=ps.length,next=new Map();
    for(const b of beam)for(let i=0;i<=N;i++)for(let j=i;j<=N;j++){
      let cost=b.cost,ok=true;const pos=[b.pos[0],b.pos[1]];
      for(const [h,l,r] of [[0,0,i],[1,j,N]]){
        if(l>=r)continue;const lo=ps[l],hi=ps[r-1],[a,z,t]=pos[h],dt=Math.max(.02,c.t-t);
        if(r-l>FULL||hi-lo>SPAN){ok=false;break}
        cost+=Math.max(0,hi-lo-EASY)*3+Math.max(0,r-l-4)*2;
        // how far the hand must slide from the keys it was covering (it can cover an octave without sliding)
        const u=Math.max(z,a+COVER),d=Math.min(a,z-COVER),far=Math.max(0,hi-u,d-lo),away=Math.abs((lo+hi)/2-(a+z)/2);
        cost+=away*.12+far*.5+Math.max(0,far-(dt-.06)*70)*4+Math.max(0,h?55-lo:hi-64)*.35;
        // keys covered stay remembered for a moment, so quick figures count as one position
        pos[h]=dt<.45&&Math.max(hi,z)-Math.min(lo,a)<=COVER?[Math.min(lo,a),Math.max(hi,z),c.t]:[lo,hi,c.t];
      }
      if(!ok)continue;
      for(let k=i;k<j;k++)cost+=22+c.notes[k].v*10+(k===N-1||k===0?14:0);      // leaving a note out is the last resort
      const [L,R]=pos;cost+=Math.max(0,L[1]-R[0])*(c.t-Math.min(L[2],R[2])<.6?1.5:.2);      // hands should not tangle
      const key=pos.map(x=>x.slice(0,2)).join('/');const old=next.get(key);if(!old||cost<old.cost)next.set(key,{cost,pos,back:b,i,j});
    }
    beam=[...next.values()].sort((a,b)=>a.cost-b.cost).slice(0,60);
  }
  let b=beam[0];for(let k=cs.length-1;k>=0;k--){cs[k].notes.forEach((n,q)=>{n.h=q<b.i?0:q>=b.j?1:n.p<60?0:1;delete n.x;if(q>=b.i&&q<b.j)n.x=1});b=b.back}
  return notes;
}
// Level 0 is the tune alone, 1 adds a calm left hand, 2 is everything.
const TUNE_LEAP=11,CALM=.38;
export function atLevel(notes,level){
  if(level===2)return notes;
  let top=[];
  for(const c of clusters(notes.filter(n=>n.h===1&&!n.x))){
    const n=c.notes.reduce((a,b)=>b.p>a.p?b:a),over=top.at(-1)&&top.slice(-4).some(m=>m.p>n.p+1&&m.t+m.d>n.t+Math.min(.15,n.d*.5)); // filling-in under a tune note that still sounds
    if(!over)top.push(n);
  }
  // a lone note far under its neighbors belongs to the harmony, not the tune
  top=top.filter((n,i)=>{const a=top[i-1],b=top[i+1];return !(a&&b&&b.t-a.t<1.2&&Math.min(a.p,b.p)-n.p>=TUNE_LEAP)});
  const keep=new Set(top);
  if(level||!top.length){
    let last=-9;for(const c of clusters(notes.filter(n=>n.h===0&&!n.x)))if(c.t-last>=CALM){last=c.t;keep.add(c.notes.reduce((a,b)=>b.p<a.p?b:a))}
  }
  return keep.size?notes.filter(n=>keep.has(n)):notes;
}
// Fingering: the cheapest way through the whole hand part, using the reach table and rules of Parncutt et al. (1997),
// "An ergonomic model of keyboard fingering", and the wider chord limits of Balliauw et al.,
// with the top of each reach pulled in, because this is for learners and the easiest way wins. Distances are in half steps.
//               [practical low, comfortable low, relaxed low, relaxed high, comfortable high, practical high]
const MELODY={12:[-5,-3,1,5,7,9],13:[-4,-2,3,7,9,11],14:[-3,-1,5,9,10,12],15:[-1,1,7,10,12,13],23:[1,1,1,2,3,5],24:[1,1,3,4,5,7],25:[2,2,5,6,8,10],34:[1,1,1,2,2,4],35:[1,1,3,4,5,7],45:[1,1,1,2,3,5]};
const CHORDS={12:[1,1,1,6,9,11],13:[2,2,3,9,13,15],14:[3,3,5,11,14,16],15:[4,5,7,12,16,17],23:[1,1,1,2,5,7],24:[2,2,3,4,6,8],25:[3,3,5,6,10,12],34:[1,1,1,2,2,4],35:[2,2,3,4,6,8],45:[1,1,1,2,4,6]};
const over=(d,[a,b,c,e,f,g],thumb)=>Math.max(0,b-d,d-f)*2+(Math.max(0,c-d)*W.low+Math.max(0,d-e)*W.wide)*(thumb?1:2)+Math.max(0,a-d,d-g)*5;
// how much each habit counts, set so the result matches published scale, arpeggio and chord fingerings (tests/fingers.test.mjs)
const white=p=>Math.floor(p/12)*7+[0,.5,1,1.5,2,3,3.5,4,4.5,5,5.5,6][p%12];
export const W={rest:.7,w4:.1,w5:.05,t34:.5,b34:.3,pass:9,pass2:14,pass4:.6,black:16,move:1.2,shift:.1,size:.05,weak3:.1,tb:12,tbn:6,fb:2,swap:15,wide:.8,low:.9};
const pick=(n,k)=>{const out=[],go=(at,s)=>{if(s.length===k)return out.push(s);for(let f=at;f<=n;f++)go(f+1,[...s,f])};go(1,[]);return out},SETS=[0,1,2,3,4,5].map(k=>pick(5,k));
const step=(f,p,g,q,s,hop=1)=>{ // one finger after another; s is 1 for the right hand and -1 for the left; hop is how rushed a jump on one finger is
  const d=(q-p)*s;if(f===g)return d?(24+Math.abs(d)*.5)*hop:0;
  const up=f<g,k=up?f*10+g:g*10+f,keys=(white(q)-white(p))*s; // one finger for each white key is what a resting hand does
  return d?over(up?d:-d,MELODY[k],k<20)+((g-f)*keys>0?Math.min(3,Math.abs(keys-(g-f)))*W.rest:0):W.swap;
};
export function reachable(f,p,g,q,s){if(f===g)return p===q;const m=(f<g?q-p:p-q)*s,[lo,,,,,hi]=MELODY[Math.min(f,g)*10+Math.max(f,g)];return p===q||m>=lo&&m<=hi}
function shape(ps,fs,s){ // holding a chord
  let c=0;for(let i=0;i<fs.length;i++)for(let j=i+1;j<fs.length;j++){const k=fs[i]*10+fs[j];c+=over(Math.abs(ps[j]-ps[i]),CHORDS[k],k<20)*(j===i+1||j-i===fs.length-1?1:.4)}
  if(fs.length>1)fs.forEach((f,i)=>{if(isBlack(ps[i]))c+=f===1?1.5:0;if(f===4)c+=1});
  return c;
}
function triple(a,f,b,g,c,h,s){ // three single notes in a row: does the hand have to move, and is the thumb used well?
  let x=0;const d=(c-a)*s,k=Math.min(f,h)*10+Math.max(f,h),m=f===h?null:MELODY[k],e=f<h?d:-d;
  if(m&&(e<m[1]||e>m[4])){const mid=(b-a)*(c-b)>0;x+=(g===1&&mid&&(e<m[0]||e>m[5])?W.move:W.shift)+Math.min(8,Math.max(m[1]-e,e-m[4]))*W.size}
  else if(f===h&&a!==c)x+=2+Math.min(8,Math.abs(d))*.5;
  if(new Set([f,g,h]).size===3&&f>2&&g>2&&h>2)x+=W.weak3;
  if(g===1&&isBlack(b))x+=W.tb+(isBlack(a)?0:W.tbn)+(isBlack(c)?0:W.tbn);
  if(g===5&&isBlack(b))x+=(isBlack(a)?0:W.fb)+(isBlack(c)?0:W.fb);
  return x;
}
export function addFingers(notes){
  for(const n of notes)n.f=0;
  for(const h of [0,1]){
    const s=h?1:-1,cs=clusters(notes.filter(n=>n.h===h&&!n.x)).map(c=>({t:c.t,ns:[...new Map(c.notes.map(n=>[n.p,n])).values()].sort((a,b)=>(a.p-b.p)*s).slice(0,5),all:c.notes}));
    let old=null; // cost[previous choice][this choice], so three notes in a row can be judged together
    const trail=[];
    cs.forEach((c,i)=>{
      const ps=c.ns.map(n=>n.p),opts=SETS[ps.length],own=opts.map(fs=>shape(ps,fs,s)+fs.reduce((a,f)=>a+(f===4?W.w4:f===5?W.w5:0),0)/fs.length);
      const p=cs[i-1],q=cs[i-2];c.opts=opts;
      if(!p){old=[own];trail.push(null);return}
      const calm=1/(1+Math.max(0,c.t-Math.max(...p.ns.map(n=>n.t+Math.min(n.d,1)))-.15)*3),pp=p.ns.map(n=>n.p); // a rest gives the hand time to move
      const rest=c.t-Math.max(...p.ns.map(n=>n.t+n.d)),hop=Math.min(1,Math.max(.3,.45/(c.t-p.t)))*(rest>.12?.35:1);
      const now=p.opts.map(()=>opts.map(()=>1e9)),from=p.opts.map(()=>opts.map(()=>0));
      p.opts.forEach((g,a)=>opts.forEach((f,b)=>{
        let m=0;for(let x=0;x<g.length;x++)for(let y=0;y<f.length;y++)m+=step(g[x],pp[x],f[y],ps[y],s,hop);m/=Math.max(g.length,f.length);
        if(g.length===1&&f.length===1){
          if(g[0]===3&&f[0]===4||g[0]===4&&f[0]===3)m+=W.t34+(isBlack(g[0]===4?pp[0]:ps[0])&&!isBlack(g[0]===3?pp[0]:ps[0])?W.b34:0);
          const d=(ps[0]-pp[0])*s;if(f[0]===1&&g[0]>1&&d>0||g[0]===1&&f[0]>1&&d<0){const T=f[0]===1?ps[0]:pp[0],O=f[0]===1?pp[0]:ps[0];const o=g[0]+f[0]-1;m+=(isBlack(T)?W.black*(isBlack(O)?.5:1):isBlack(O)?W.pass*.5:W.pass)+(o===2?W.pass2:o===4?W.pass4:o===5?12:0)}
        }
        // a key still held down keeps its finger
        p.ns.forEach((n,x)=>{if(n.t+n.d>c.t+.12&&f.includes(g[x])&&ps[f.indexOf(g[x])]!==n.p)m+=2});
        old.forEach((row,z)=>{const e=q?.opts[z],v=row[a]+own[b]+calm*(m+(e?.length===1&&g.length===1&&f.length===1?triple(q.ns[0].p,e[0],pp[0],g[0],ps[0],f[0],s):0));if(v<now[a][b]){now[a][b]=v;from[a][b]=z}});
      }));
      old=now;trail.push(from);
    });
    if(!cs.length)continue;
    let A=0,B=0,best=1e18;old.forEach((r,a)=>r.forEach((v,b)=>{if(v<best){best=v;A=a;B=b}}));
    for(let i=cs.length-1;i>=0;i--){const c=cs[i],fs=c.opts[B];for(const n of c.all)n.f=fs[c.ns.findIndex(m=>m.p===n.p)]||0;if(i){const z=trail[i][A][B];B=A;A=z}}
  }
  return notes;
}
// Short parts that end at a natural breath.
export function parts(notes){
  const cs=clusters(notes),out=[];let cur=[];
  const gaps=cs.slice(1).map((c,i)=>c.t-cs[i].t).sort((a,b)=>a-b),mid=gaps[gaps.length>>1]||.5;
  cs.forEach((c,i)=>{
    cur.push(c);const gap=cs[i+1]?cs[i+1].t-c.t:1e9;
    const len=c.t-cur[0].t;if((cur.length>=7&&len>=3.5&&gap>mid*1.4)||(cur.length>=14&&len>=3)||cur.length>=24||gap>4){out.push(cur);cur=[]}
  });
  if(cur.length)out.push(cur);
  for(let i=out.length-1;i>0;i--)if(out[i].length<3)out[i-1].push(...out.splice(i,1)[0]);
  return out.map((p,i)=>({from:p[0].t,to:out[i+1]?out[i+1][0].t:p.at(-1).t+9}));
}
export function lessonSteps(notes){
  const both=notes.some(n=>n.h===0)&&notes.some(n=>n.h===1),ps=parts(notes),out=[{id:'watch',name:'Watch',watch:true,speed:1}];
  ps.forEach((p,i)=>{
    const has=h=>notes.some(n=>n.h===h&&n.t>=p.from-.001&&n.t<p.to-.001),k=`Part ${i+1}`;
    const add=(id,name,hand)=>out.push({id:`${i}${id}`,part:i,name,title:`${k}: ${name.toLowerCase()}`,hand,speed:.6,...p});
    if(!both)return add('n',has(1)?'Right hand':'Left hand',null);
    if(has(1))add('r','Right hand',1);if(has(0))add('l','Left hand',0);if(has(0)&&has(1))add('b','Both hands',null);
  });
  if(ps.length>1||both)out.push(...[[.5,'Slow'],[.75,'¾ speed'],[1,'Full speed']].map(([speed,name],i)=>({id:'w'+i,whole:true,name,title:`Whole song: ${name.toLowerCase()}`,hand:null,speed})));
  return out;
}
