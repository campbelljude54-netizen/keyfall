// Piano sound. Samples: Salamander Grand Piano by Alexander Holm, CC BY 3.0.
let ctx,bank={},loading,out,loop,muted=false;const live=new Map();
const KEYS=[...Array(30)].map((_,i)=>21+i*3).filter(k=>k<=108);
// "playback" is how music apps ask an iPhone to ignore the silent switch
export const session=type=>{try{if(navigator.audioSession)navigator.audioSession.type=type}catch{}};
session('playback');
// Older iPhones only ignore the switch while a normal sound is playing, so keep a silent one going there.
function hold(){
  if(navigator.audioSession||!/iP(hone|ad|od)/.test(navigator.userAgent))return;
  if(!loop){const n=8000,b=new DataView(new ArrayBuffer(44+n)),w=(o,s)=>[...s].forEach((c,i)=>b.setUint8(o+i,c.charCodeAt(0)));
    w(0,'RIFF');b.setUint32(4,36+n,true);w(8,'WAVEfmt ');b.setUint32(16,16,true);b.setUint16(20,1,true);b.setUint16(22,1,true);b.setUint32(24,8000,true);b.setUint32(28,8000,true);b.setUint16(32,1,true);b.setUint16(34,8,true);w(36,'data');b.setUint32(40,n,true);for(let i=0;i<n;i++)b.setUint8(44+i,128);
    loop=new Audio(URL.createObjectURL(new Blob([b],{type:'audio/wav'})));loop.loop=true}
  loop.play().catch(()=>{});
}
export function audio(){ // call from a tap, or iPhones stay silent
  if(!ctx||ctx.state==='closed'){
    ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
    out=ctx.createGain();out.gain.value=muted?0:2.2;const c=ctx.createDynamicsCompressor();c.threshold.value=-14;c.ratio.value=8;out.connect(c).connect(ctx.destination);
  }
  if(ctx.state!=='running')ctx.resume().catch(()=>{});
  loading||=Promise.all(KEYS.map(async k=>{const r=await fetch(new URL(`../samples/${k}.mp3`,import.meta.url));bank[k]=await ctx.decodeAudioData(await r.arrayBuffer())})).catch(()=>{loading=null});
  return ctx;
}
// A call, a Reel or the lock screen can put the sound to sleep. Any finished tap wakes it again.
for(const t of ['touchend','click','keydown'])addEventListener(t,()=>{hold();if(ctx&&ctx.state!=='running')audio()},{capture:true,passive:true});
export const samplesReady=()=>{audio();return loading};
export const mute=on=>{muted=on;if(out)out.gain.value=on?0:2.2};
export const state=()=>ctx?.state;
export function play(p,v=.7,d=1.2){
  if(!ctx)return;const k=KEYS.reduce((a,b)=>Math.abs(b-p)<Math.abs(a-p)?b:a);if(!bank[k])return;
  const s=ctx.createBufferSource(),g=ctx.createGain(),t=ctx.currentTime;
  s.buffer=bank[k];s.playbackRate.value=2**((p-k)/12);g.gain.setValueAtTime(.25+v*v*1.1,t);g.gain.setTargetAtTime(0,t+Math.max(.15,d),.12);
  s.connect(g).connect(out);s.start();s.stop(t+d+1.2);live.set(s,g);s.onended=()=>live.delete(s);
}
export const hush=()=>{for(const g of live.values())g.gain.setTargetAtTime(0,ctx.currentTime,.05)};
