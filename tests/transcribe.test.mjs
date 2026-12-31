// node tests/transcribe.test.mjs song.wav truth.json : share of notes found, and extra notes
import {transcribe} from '../js/transcribe.js';import * as ort from '../vendor/ort.wasm.min.mjs';import {execFileSync} from 'child_process';import fs from 'fs';
const here=new URL('../',import.meta.url);ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=new URL('vendor/',here).href;
const m={};for(const k of ['backbone','scorer','heads'])m[k]=await ort.InferenceSession.create(fs.readFileSync(new URL('models/'+k+'.onnx',here)));
const b=execFileSync('ffmpeg',['-v','error','-i',process.argv[2],'-ac','1','-ar','44100','-f','f32le','-'],{maxBuffer:1e9}),pcm=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));
const t=Date.now(),est=await transcribe(ort,m,pcm,()=>{},{bias:+process.argv[4]||0}),truth=JSON.parse(fs.readFileSync(process.argv[3])),used=new Set();
let hit=0;for(const g of truth){const i=est.findIndex((n,i)=>!used.has(i)&&n.p===g.p&&Math.abs(n.t-g.t)<.05);if(i>=0){used.add(i);hit++}}
console.log(process.argv[2].split('/').pop(),'found',(100*hit/truth.length).toFixed(1)+'%','extra',est.length-hit,'time',((Date.now()-t)/1000).toFixed(0)+'s for',(pcm.length/44100).toFixed(0)+'s');
process.exitCode=hit/truth.length>.9?0:1;
