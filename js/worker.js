import * as ort from '../vendor/ort.wasm.min.mjs';
import {transcribe} from './transcribe.js';
const url=p=>new URL('../'+p,import.meta.url).href;
ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=url('vendor/');
const FILES=[['backbone','models/backbone.onnx',25.6],['scorer','models/scorer.onnx',.3],['heads','models/heads.onnx',1.7]];
let ready;
const load=()=>ready||=(async()=>{
  const models={};let got=0;
  for(const [k,f] of FILES){
    const r=await fetch(url(f));if(!r.ok)throw Error('Could not download the note finder ('+r.status+')');
    const parts=[],rd=r.body.getReader();for(let c;!(c=await rd.read()).done;){parts.push(c.value);got+=c.value.length;postMessage({stage:'load',done:Math.min(1,got/27.6e6)})}
    models[k]=await ort.InferenceSession.create(new Uint8Array(await new Blob(parts).arrayBuffer()),{executionProviders:['wasm']});
  }
  return models;
})().catch(e=>{ready=null;throw e});
const FS=44100;
// With more than one sound track, try the note finder on the busiest 16 seconds of each. The one with music in it has notes all the way through.
async function choose(m,all){
  if(all.length<2)return all[0];
  const L=16*FS,n=Math.max(...all.map(x=>x.length)),sum=[];for(let i=0;i<n;i+=FS/2){let e=0;for(const x of all)for(let k=i;k<i+FS/2&&k<x.length;k+=9)e+=Math.abs(x[k]);sum.push(e)}
  let at=0,top=-1;for(let i=0;i<Math.max(1,sum.length-31);i+=8){let e=0;for(let k=i;k<i+32;k++)e+=sum[k]||0;if(e>top){top=e;at=i*FS/2}}
  let best=all[0],most=-1;
  for(const [i,x] of all.entries()){
    postMessage({stage:'choose',done:i/all.length});
    const ns=await transcribe(ort,m,x.slice(at,at+L)),score=new Set(ns.map(n=>n.t|0)).size+ns.length*.02;if(score>most){most=score;best=x}
  }
  return best;
}
// Seconds in the middle of the song where the recording itself goes quiet, and where there is sound but no notes were found.
function gaps(x,notes){
  const W=FS/2,e=[];for(let i=0;i<x.length;i+=W){let s=0,c=0;for(let k=i;k<i+W&&k<x.length;k+=7){s+=x[k]*x[k];c++}e.push(Math.sqrt(s/c))}
  const loud=[...e].sort((a,b)=>a-b)[e.length*.9|0]||1,on=e.map(()=>false);for(const n of notes)for(let k=n.t*2|0;k<=(n.t+n.d)*2;k++)on[k]=true;
  const run=(ok,least)=>{let t=0,r=0;const a=e.findIndex(v=>v>loud*.1);let b=e.length-1;while(b>a&&e[b]<loud*.1)b--;for(let i=a;i<=b+1;i++){if(i<=b&&ok(i))r++;else{if(r>=least)t+=r;r=0}}return t/2};
  return {quiet:run(i=>e[i]<loud*.04,4),missed:run(i=>!on[i]&&e[i]>loud*.2,8)};
}
onmessage=async({data})=>{
  try{const m=await load(),x=await choose(m,data),notes=await transcribe(ort,m,x,done=>postMessage({stage:'listen',done}));postMessage({notes,gaps:gaps(x,notes),secs:x.length/FS})}
  catch(e){postMessage({error:String(e?.message||e)})}
};
