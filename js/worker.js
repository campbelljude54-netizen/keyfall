import * as ort from '../vendor/ort.wasm.min.mjs';
import {transcribe} from './transcribe.js';
import {clean} from './arrange.js';
import {library,name,real} from './match.js';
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
// The recording itself, half the rate and 16 bit, so it can play along with the falling notes.
function wav(x){
  const n=x.length>>1,b=new DataView(new ArrayBuffer(44+n*2)),w=(o,s)=>[...s].forEach((c,i)=>b.setUint8(o+i,c.charCodeAt(0)));let top=.05;for(let i=0;i<x.length;i+=3)top=Math.max(top,Math.abs(x[i]));
  w(0,'RIFF');b.setUint32(4,36+n*2,true);w(8,'WAVEfmt ');b.setUint32(16,16,true);b.setUint16(20,1,true);b.setUint16(22,1,true);b.setUint32(24,FS/2,true);b.setUint32(28,FS,true);b.setUint16(32,2,true);b.setUint16(34,16,true);w(36,'data');b.setUint32(40,n*2,true);
  for(let i=0;i<n;i++)b.setInt16(44+i*2,Math.max(-1,Math.min(1,(x[2*i]+x[2*i+1])/2/top*.9))*32767,true);return new Blob([b],{type:'audio/wav'});
}
onmessage=async({data})=>{
  try{const m=await load(),x=await choose(m,data),notes=await transcribe(ort,m,x,done=>postMessage({stage:'listen',done}));
    postMessage({stage:'name'});let match=null;
    try{const heard=clean(notes),lib=await library(),r=name(heard,lib);if(r){const {title,by,credit,src}=r.piece;match={title,by,credit,src,fit:r.fit,...real(heard,r,x.length/FS)}}}catch(e){console.info('No song library: '+e.message)}
    postMessage({notes,match,gaps:gaps(x,notes),secs:x.length/FS,sound:wav(x)})}
  catch(e){postMessage({error:String(e?.message||e)})}
};
