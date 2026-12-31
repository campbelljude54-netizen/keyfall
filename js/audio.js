// Piano sound. Samples: Salamander Grand Piano by Alexander Holm, CC BY 3.0.
let ctx,bank={},loading,out;const live=new Map();
const KEYS=[...Array(30)].map((_,i)=>21+i*3).filter(k=>k<=108);
export const session=type=>{try{if(navigator.audioSession)navigator.audioSession.type=type}catch{}};
export function audio(){ // call from a tap, or iPhones stay silent
  if(!ctx){session('playback');ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});out=ctx.createDynamicsCompressor();out.connect(ctx.destination)}
  if(ctx.state!=='running')ctx.resume().catch(()=>{});
  loading||=Promise.all(KEYS.map(async k=>{const r=await fetch(new URL(`../samples/${k}.mp3`,import.meta.url));bank[k]=await ctx.decodeAudioData(await r.arrayBuffer())})).catch(()=>{loading=null});
  return ctx;
}
export const samplesReady=()=>{audio();return loading};
export function play(p,v=.7,d=1.2){
  if(!ctx)return;const k=KEYS.reduce((a,b)=>Math.abs(b-p)<Math.abs(a-p)?b:a);if(!bank[k])return;
  const s=ctx.createBufferSource(),g=ctx.createGain(),t=ctx.currentTime;
  s.buffer=bank[k];s.playbackRate.value=2**((p-k)/12);g.gain.setValueAtTime(.25+v*v*1.1,t);g.gain.setTargetAtTime(0,t+Math.max(.15,d),.12);
  s.connect(g).connect(out);s.start();s.stop(t+d+1.2);live.set(s,g);s.onended=()=>live.delete(s);
}
export const hush=()=>{for(const g of live.values())g.gain.setTargetAtTime(0,ctx.currentTime,.05)};
