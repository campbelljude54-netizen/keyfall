// Works out which piece a recording is, by comparing the notes that were heard with the printed notes of every piece in the
// library, then lines the printed notes up with the recording. No sound or notes leave the phone.
let lib;
export const library=()=>lib||=(async()=>{
  const r=await fetch(new URL('../scores/library.bin',import.meta.url));if(!r.ok)throw Error('Could not download the song library');
  return unpack(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
})().catch(e=>{lib=null;throw e});
// Columns, not records, so the file packs small: gap before the note (5 ms), pitch and hand, length (40 ms), loudness.
export function unpack(buf){
  const [h,n]=new Uint32Array(buf,0,2),H=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,8,h))),o=8+h;
  const dt=new Uint16Array(buf,o,n),p=new Uint8Array(buf,o+2*n,n),d=new Uint8Array(buf,o+3*n,n),v=new Uint8Array(buf,o+4*n,n);let at=0;
  return H.pieces.map(([title,by,k,c,s],id)=>{const from=at;at+=k;return {id,title,by,n:k,credit:H.credits[c],src:H.srcs[s],
    notes(){let t=0;return Array.from({length:k},(_,i)=>{const j=from+i;t+=dt[j]/200;return {t,d:Math.max(.08,d[j]/25),p:p[j]&127,h:p[j]>>7,v:v[j]/127}})},
    groups(){let t=0,g=null;const out=[];for(let j=from;j<from+k;j++){t+=dt[j]/200;const q=p[j]&127;if(g&&t-g.t<.03)g.ps.push(q);else out.push(g={t,ps:[q]})}return out}}});
}
// notes that sound together, as {t, ps}
export function group(notes,gap=.045){const out=[];for(const n of notes){const g=out.at(-1);if(g&&n.t-g.t<gap)g.ps.push(n.p);else out.push({t:n.t,ps:[n.p]})}return out}
// Short figures of three notes, written as their two jumps and their rhythm, so key and speed do not matter.
const SPAN=2;
const beat=(a,b)=>Math.round(Math.log2(b/a)*1.6);
const hash=(a,b,c,r)=>((b-a+64)*128+(c-b+64))*32+r+16;
function* figures(gs){
  for(const top of [0,1]){
    const p=gs.map(g=>top?Math.max(...g.ps):Math.min(...g.ps));
    for(let i=0;i<gs.length;i++)for(let j=i+1;j<=i+SPAN&&j<gs.length;j++)for(let k=j+1;k<=j+SPAN&&k<gs.length;k++){
      if(p[i]===p[j]&&p[j]===p[k])continue;const a=gs[j].t-gs[i].t,b=gs[k].t-gs[j].t;if(a>4||b>4)continue;yield [i,p[i],p[j],p[k],beat(a,b)];
    }
  }
}
// The likeliest walk through the printed notes: mostly one step at a time, sometimes skipping, going back for a repeat, or resting on extra notes.
const SKIP=[-.45,0,-.5,-.8,-1.1,-1.4],JUMP=-9;
export function walk(gs,score,shift=0){
  const M=score.length,N=gs.length,sets=score.map(g=>g.ps),has=sets.map(s=>new Set(s));
  let v=new Float32Array(M).fill(0),from=new Uint16Array(M*N);
  // which score moments hold each pitch, so most pairs cost nothing
  const holds=new Map();has.forEach((s,m)=>{for(const p of s)(holds.get(p)||holds.set(p,[]).get(p)).push(m)});
  for(let i=0;i<N;i++){
    const e=new Float32Array(M),ps=gs[i].ps;for(const p of ps)for(const m of holds.get(p-shift)||[])e[m]+=1;
    let top=-1e9,arg=0;for(let m=0;m<M;m++)if(v[m]>top){top=v[m];arg=m}
    const w=new Float32Array(M);
    for(let m=0;m<M;m++){
      let b=top+JUMP,a=arg;if(i)for(let k=0;k<SKIP.length&&k<=m;k++){const x=v[m-k]+SKIP[k];if(x>b){b=x;a=m-k}}else b=0;
      const hit=e[m],n=ps.length,q=sets[m].length;
      w[m]=b+(hit?hit*1.2-(n-hit)*.7-Math.max(0,q-hit)*.25:-1.1*Math.min(3,n));from[i*M+m]=a;
    }
    v=w;
  }
  let best=0;for(let m=1;m<M;m++)if(v[m]>v[best])best=m;
  const at=new Int32Array(N),hits=new Uint8Array(N);let m=best;for(let i=N-1;i>=0;i--){at[i]=m;hits[i]=gs[i].ps.filter(p=>has[m].has(p-shift)).length;m=from[i*M+m]}
  return {score:v[best]/N,at,hits};
}
const sum=a=>a.reduce((x,y)=>x+y,0);
// How well a walk explains the recording: heard notes that are printed there, and whether the rhythm agrees.
function judge(gs,score,w){
  const heard=sum(gs.map(g=>g.ps.length)),right=sum([...w.hits]);let ok=0,all=0,jumps=0;const used=new Set(w.at);
  for(let i=1;i<gs.length;i++){const s=w.at[i]-w.at[i-1];if(s<0||s>5){jumps++;continue}}
  // rhythm: gaps between matched moments, compared over a few steps at a time
  const k=[...gs.keys()].filter(i=>w.hits[i]),r=[];for(let j=1;j<k.length;j++){const a=k[j-1],b=k[j],s=score[w.at[b]].t-score[w.at[a]].t;if(w.at[b]>w.at[a]&&w.at[b]-w.at[a]<6)r.push(Math.log2((gs[b].t-gs[a].t)/s))}
  for(let j=0;j<r.length;j++){const near=r.slice(Math.max(0,j-6),j+7).sort((a,b)=>a-b),m=near[near.length>>1];all++;if(Math.abs(r[j]-m)<.4)ok++}
  return {fit:right/heard,rhythm:all?ok/all:0,jumps,moments:used.size};
}
// The clearest stretch to recognize: the one with the most different moments.
export function identify(notes,lib,{long=220,tries=24}={}){
  const all=group(notes);if(all.length<12)return [];
  const gs=all.length>long?all.slice(all.length-long>>1).slice(0,long):all;
  const want=new Map();for(const [i,a,b,c,r] of figures(gs))for(const e of [-1,0,1]){const h=hash(a,b,c,r+e);(want.get(h)||want.set(h,[]).get(h)).push(i*128+a)}
  const found=[];
  for(const piece of lib){
    const sg=piece.groups(),votes=new Map();
    for(const [i,a,b,c,r] of figures(sg)){const l=want.get(hash(a,b,c,r));if(!l||l.length>60)continue;for(const x of l){const k=(x%128-a+64)*4096+(i>>5);votes.set(k,(votes.get(k)||0)+1/l.length)}}
    // votes from nearby stretches of the same piece, in the same key, count together
    const key=new Map();for(const [k,v] of votes){const s=k>>12;key.set(s,(key.get(s)||0)+v)}
    for(const [s,v] of [...key].sort((a,b)=>b[1]-a[1]).slice(0,2)){let peak=0;for(const [k,x] of votes)if(k>>12===s)peak=Math.max(peak,x+(votes.get(k+1)||0));found.push({piece,sg,shift:s-64,v:peak+v/Math.sqrt(sg.length)})}
  }
  return found.sort((a,b)=>b.v-a.v).slice(0,tries).map(f=>{const w=walk(gs,f.sg,f.shift);return {piece:f.piece,shift:f.shift,...judge(gs,f.sg,w),score:w.score,v:f.v}}).sort((a,b)=>b.score-a.score);
}
// Sure enough to name it? Tuned on hundreds of made-up recordings, so that songs outside the library are not given a wrong name.
export const sure=r=>r&&r.fit>=.6&&r.rhythm>=.6&&r.score>=.4;
export function name(notes,lib){
  const all=group(notes),n=all.length;let best=null; // the middle first, then the start and the end
  for(const at of n>330?[.5,0,1]:[.5]){const from=all[Math.floor(Math.max(0,n-220)*at)]?.t??0,to=all[Math.min(n-1,Math.floor(Math.max(0,n-220)*at)+219)]?.t??0,r=identify(notes.filter(x=>x.t>=from&&x.t<=to+.04),lib)[0];if(sure(r))return r;if(r&&(!best||r.score>best.score))best=r}
  return null;
}
// The printed notes, at the speed they were played in the recording. Stretches that do not follow the print keep what was heard.
export function real(notes,{piece,shift},secs){
  const gs=group(notes),print=piece.notes(),score=[];for(const n of print){const g=score.at(-1);if(g&&n.t-g.t<.03){g.ps.push(n.p);g.ns.push(n)}else score.push({t:n.t,ps:[n.p],ns:[n]})}
  // Moments where the print and the recording agree, cut into runs. Short runs are chance, so they go, and runs that fit together join up.
  const w=walk(gs,score,shift),chain=(ps,least)=>{
    const runs=[],near=[];let run=null,ratio=1;
    for(const x of ps){
      const z=run?.at(-1);if(z&&x.m===z.m)continue;
      if(z){
        const ds=score[x.m].t-score[z.m].t,dt=x.t-z.t,far=x.m-z.m;
        if(far<0||far>5&&(dt<ds*ratio*.6||dt>ds*ratio*1.7+.5))run=null;
        else if(far<=5){near.push(dt/ds);if(near.length>15)near.shift();ratio=[...near].sort((a,b)=>a-b)[near.length>>1]}
      }
      if(!run)runs.push(run=[]);run.push(x);
    }
    return runs.filter(r=>r.length>=least);
  };
  const seen=[...gs.keys()].filter(i=>w.hits[i]&&w.hits[i]*2>=gs[i].ps.length).map(i=>({m:w.at[i],t:gs[i].t}));
  const runs=chain(chain(seen.filter((x,i)=>[-2,-1,1,2].filter(k=>seen[i+k]&&Math.abs(seen[i+k].m-x.m)<=4).length>=2),4).flat(),8);
  const out=[],spans=[],took=new Set();
  runs.forEach((r,q)=>{
    // one note heard at an odd moment must not bend the beat
    r=r.filter((a,i)=>{const b=r[i-1],c=r[i+1];if(!b||!c)return true;const x=b.t+(c.t-b.t)*(score[a.m].t-score[b.m].t)/(score[c.m].t-score[b.m].t);return Math.abs(x-a.t)<Math.max(.07,(c.t-b.t)*.18)});
    if(r.length<8)return;
    const speed=(a,b)=>(b.t-a.t)/(score[b.m].t-score[a.m].t),k=Math.min(8,r.length-1),head=speed(r[0],r[k]),tail=speed(r[r.length-1-k],r.at(-1));
    const when=(s,i)=>{while(i<r.length-2&&score[r[i+1].m].t<=s)i++;const a=r[i],b=r[i+1];return s<score[r[0].m].t?r[0].t-(score[r[0].m].t-s)*head:s>score[r.at(-1).m].t?r.at(-1).t+(s-score[r.at(-1).m].t)*tail:a.t+(s-score[a.m].t)*speed(a,b)};
    const lo=q?r[0].t:Math.max(0,r[0].t-1),hi=q<runs.length-1?r.at(-1).t:Math.min(secs,r.at(-1).t+1);let i=0,made=[];
    for(let m=0;m<score.length;m++){
      if(m<r[0].m&&q||m>r.at(-1).m&&q<runs.length-1)continue;while(i<r.length-2&&r[i+1].m<=m)i++;
      const t=when(score[m].t,i);if(t<lo-1e-6||t>hi+1e-6)continue;
      for(const n of score[m].ns)made.push({t,d:Math.max(.08,when(n.t+n.d,i)-t),p:n.p+shift,h:n.h,v:.55});
    }
    // loudness comes from the recording where the note was heard
    let j=0;for(const n of made){while(j<notes.length&&notes[j].t<n.t-.25)j++;let b=null;for(let x=j;x<notes.length&&notes[x].t<n.t+.25;x++)if(notes[x].p===n.p&&!took.has(x)&&(b===null||Math.abs(notes[x].t-n.t)<Math.abs(notes[b].t-n.t)))b=x;if(b!==null){took.add(b);n.v=notes[b].v;n.heard=1}}
    out.push(...made);spans.push([lo,hi]);
  });
  const kept=notes.filter(n=>!spans.some(([a,b])=>n.t>=a-.1&&n.t<=b+.1)),heard=out.filter(n=>n.heard).length;
  return {notes:[...out.map(({heard,...n})=>n),...kept].filter(n=>n.p>=21&&n.p<=108).sort((a,b)=>a.t-b.t||a.p-b.p),added:out.length-heard,dropped:notes.length-kept.length-heard,kept:kept.length};
}
