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
onmessage=async({data})=>{
  try{const m=await load();const notes=await transcribe(ort,m,data,done=>postMessage({stage:'listen',done}));postMessage({notes})}
  catch(e){postMessage({error:String(e?.message||e)})}
};
