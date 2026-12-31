// node tests/match.test.mjs [seed] : names pieces from half-heard, unsteady playing, never names strangers, and restores their notes.
import assert from 'assert';import fs from 'fs';import zlib from 'zlib';import {unpack,name,real} from '../js/match.js';import {readMidi} from '../js/midi.js';
const z=zlib.gunzipSync(fs.readFileSync(new URL('../scores/library.bin',import.meta.url))),lib=unpack(z.buffer.slice(z.byteOffset,z.byteOffset+z.length));
let seed=+process.argv[2]||3;const R=()=>(seed=(seed*16807)%2147483647)/2147483647,N=()=>R()+R()+R()+R()-2,pool=lib.filter(p=>p.n>300&&p.n<4000&&p.by!=='Traditional');
let named=0,wrong=0,before=0,after=0,all=0;const found=(e,truth)=>{const u=new Set();let h=0;for(const g of truth){const k=e.findIndex((n,i)=>!u.has(i)&&n.p===g.p&&Math.abs(n.t-g.t)<.15);if(k>=0){u.add(k);h++}}return h};
for(let i=0;i<8;i++){
  const p=pool[R()*pool.length|0],truth=[];let t=.5,w=1,last=0;for(const n of p.notes()){w=Math.max(.8,Math.min(1.25,w+N()*.015));t+=(n.t-last)*w;last=n.t;if(t>40)break;truth.push({...n,t})}
  const heard=truth.filter(n=>R()>.4&&!(n.t>15&&n.t<20)).map(n=>({...n,t:n.t+N()*.015}));for(let k=truth.length*.1|0;k--;)heard.push({t:R()*t,p:30+R()*60|0,d:.2,v:.3});heard.sort((a,b)=>a.t-b.t);
  const r=name(heard,lib);if(r){named++;all+=truth.length;before+=found(heard,truth);after+=found(real(heard,r,40).notes,truth)}
  if(name(heard,lib.filter(x=>x.by!==p.by)))wrong++;
}
console.log(`named ${named}/8, strangers named ${wrong}/8, right notes ${(100*before/all).toFixed(0)}% -> ${(100*after/all).toFixed(0)}%`);
assert(named>=6&&wrong===0&&after/all>.85);
const midi=Uint8Array.from([0x4d,0x54,0x68,0x64,0,0,0,6,0,0,0,1,0,96,0x4d,0x54,0x72,0x6b,0,0,0,18,0,0x90,60,100,96,60,0,0,64,80,96,0x80,64,0,0,0xff,0x2f,0]);
assert.deepEqual(readMidi(midi.buffer).map(n=>[n.t,n.d,n.p]),[[0,.5,60],[.5,.5,64]]);
