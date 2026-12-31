// Turns a flat list of notes {t,d,p,v,h?} into something a beginner can play: hands, fingers, parts, lesson steps.
export const LEVELS=['Melody','Add left hand','Every note'];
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
export function clusters(notes,gap=.05){
  const out=[];for(const n of notes){const c=out.at(-1);if(c&&n.t-c.t<=gap)c.notes.push(n);else out.push({t:n.t,notes:[n]})}
  return out;
}
// Walk through the song and share each group of notes between two hands that prefer to stay where they are.
export function splitHands(notes){
  if(notes.every(n=>n.h===0||n.h===1))return notes;
  let L=46,R=70;
  for(const c of clusters(notes)){
    const ns=[...c.notes].sort((a,b)=>a.p-b.p),ps=ns.map(n=>n.p);let best=1e9,cut=0;
    for(let k=0;k<=ps.length;k++){
      const l=ps.slice(0,k),r=ps.slice(k);let s=0;
      for(const p of l)s+=Math.abs(p-L)+Math.max(0,p-60)*1.5;
      for(const p of r)s+=Math.abs(p-R)+Math.max(0,57-p)*1.5;
      for(const g of [l,r])if(g.length)s+=Math.max(0,g.at(-1)-g[0]-12)*12+Math.max(0,g.length-5)*30;
      if(s<best){best=s;cut=k}
    }
    ns.forEach((n,i)=>n.h=i<cut?0:1);
    if(cut)L+=(mean(ps.slice(0,cut))-L)*.3;
    if(cut<ps.length)R+=(mean(ps.slice(cut))-R)*.3;
    L+=(46-L)*.02;R+=(70-R)*.02;
  }
  return notes;
}
export function atLevel(notes,level){
  if(level===2)return notes;
  const top=new Set();
  for(const h of level?[1,0]:[1]){
    for(const c of clusters(notes.filter(n=>n.h===h)))top.add(c.notes.reduce((a,b)=>(h?b.p>a.p:b.p<a.p)?b:a));
  }
  return top.size?notes.filter(n=>top.has(n)):notes;   // a song with only a left hand still gets a lesson
}
// Five-finger positions: keep the hand still while the next notes fit under it, otherwise move it once.
const REACH=[1,2,2,3,3,4,4,5,5],CHORD=[,[1],[1,3],[1,3,5],[1,2,3,5],[1,2,3,4,5]];
export function addFingers(notes){
  for(const h of [0,1]){
    const cs=clusters(notes.filter(n=>n.h===h)),s=h?1:-1;let a=null;
    cs.forEach((c,i)=>{
      const ns=[...c.notes].sort((x,y)=>(x.p-y.p)*s),lo=ns[0].p*s,hi=ns.at(-1).p*s;
      if(a===null||lo<a||hi>a+8){
        let min=lo,max=hi;
        for(const f of cs.slice(i+1,i+9)){const q=f.notes.map(n=>n.p*s),x=Math.min(min,...q),y=Math.max(max,...q);if(y-x>8)break;min=x;max=y}
        a=max-min>8?lo:min;
      }
      c.anchor=a*s;
      if(ns.length===1)ns[0].f=REACH[Math.max(0,Math.min(8,lo-a))];
      else ns.forEach((n,j)=>n.f=(CHORD[ns.length]||[])[j]||Math.min(5,j+1));
      for(const n of c.notes)n.anchor=c.anchor;
    });
  }
  return notes;
}
// Short parts that end at a natural breath.
export function parts(notes){
  const cs=clusters(notes),out=[];let cur=[];
  const gaps=cs.slice(1).map((c,i)=>c.t-cs[i].t).sort((a,b)=>a-b),mid=gaps[gaps.length>>1]||.5;
  cs.forEach((c,i)=>{
    cur.push(c);const gap=cs[i+1]?cs[i+1].t-c.t:1e9;
    if((cur.length>=7&&gap>mid*1.4)||cur.length>=14||gap>4){out.push(cur);cur=[]}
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
  if(ps.length>1||both)out.push(...[[.5,'Slow'],[.75,'Faster'],[1,'Full speed']].map(([speed,name],i)=>({id:'w'+i,whole:true,name,title:`Whole song: ${name.toLowerCase()}`,hand:null,speed})));
  return out;
}
