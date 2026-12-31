// Gets the sound out of whatever the phone hands over. Resolves to a list of 44.1 kHz mono sounds, loudest first (usually one), or throws an Error whose message is
// none (no sound track), silent (a sound track with nothing in it), cloud (the phone could not hand the file over) or format.
import {Input,BlobSource,MP4,QTFF,WEBM,MATROSKA,AudioSampleSink,EncodedPacketSink} from '../vendor/media.min.mjs';
const FS=44100,TRIES=[tracks,whole];
const mono=b=>{const x=new Float32Array(b.length);for(let c=0;c<b.numberOfChannels;c++){const y=b.getChannelData(c);for(let i=0;i<x.length;i++)x[i]+=y[i]/b.numberOfChannels}return x};
const level=x=>{let s=0;for(let i=0;i<x.length;i+=5)s+=x[i]*x[i];return Math.sqrt(s/(x.length/5||1))};
async function whole(file){return [mono(await new OfflineAudioContext(1,1,FS).decodeAudioData(await file.arrayBuffer()))]}
async function resample(x,rate){
  if(rate===FS||!x.length)return x;
  const c=new OfflineAudioContext(1,Math.ceil(x.length*FS/rate),FS),b=c.createBuffer(1,x.length,rate),s=c.createBufferSource();
  b.copyToChannel(x,0);s.buffer=b;s.connect(c.destination);s.start();return (await c.startRendering()).getChannelData(0);
}
// iPhone screen recordings can hold two sound tracks: the phone itself and the microphone. The microphone one often has
// only scraps of the music, so hand every track back and let the note finder judge which one is the song.
async function tracks(file,progress){
  const input=new Input({source:new BlobSource(file),formats:[MP4,QTFF,WEBM,MATROSKA]});
  if(!await input.canRead())return null;
  const all=await input.getAudioTracks(),dur=await input.computeDuration(),out=[];if(!all.length)throw Error('none');
  for(const [i,t] of all.entries()){
    const step=k=>progress((i+Math.min(1,k/dur))/all.length);let x=null;
    try{x=await t.canDecode()?await samples(t,step):t.codec==='aac'?await adts(t):null}catch(e){if(e.message==='stopped')throw e;try{if(t.codec==='aac')x=await adts(t)}catch{}}
    if(x)out.push(x);
  }
  return out;
}
// Lays decoded pieces on one timeline. A piece knows its own rate (compressed sound can come out at double the rate the
// file claims, and recordings can change rate halfway), so pieces are grouped into runs of one rate and each run is resampled.
export async function timeline(pieces){
  const runs=[];
  for await(const {x,rate,at} of pieces){
    const r=runs.at(-1);if(r&&r.rate===rate&&Math.abs(at-(r.at+r.n/rate))<.03){r.parts.push(x);r.n+=x.length}else runs.push({rate,at,parts:[x],n:x.length});
  }
  if(!runs.length)return new Float32Array(0);
  const first=Math.min(0,...runs.map(r=>r.at)),out=new Float32Array(Math.ceil(Math.max(...runs.map(r=>r.at-first+r.n/r.rate))*FS)+1);
  for(const r of runs){
    const x=new Float32Array(r.n);let o=0;for(const p of r.parts){x.set(p,o);o+=p.length}
    const y=await resample(x,r.rate),at=Math.round((r.at-first)*FS);out.set(y.subarray(0,out.length-at),at);
  }
  return out;
}
const samples=(t,step)=>timeline((async function*(){
  for await(const s of new AudioSampleSink(t).samples()){
    const n=s.numberOfFrames,x=new Float32Array(n),c=new Float32Array(n);
    for(let k=0;k<s.numberOfChannels;k++){s.copyTo(c,{planeIndex:k,format:'f32-planar'});for(let i=0;i<n;i++)x[i]+=c[i]/s.numberOfChannels}
    yield {x,rate:s.sampleRate,at:s.timestamp};step(s.timestamp);s.close();
  }
})());
// Older iPhones have no track decoder, so wrap the track as a plain sound file that they do open.
async function adts(t){
  const d=new Uint8Array((await t.getDecoderConfig()).description),type=Math.min(4,d[0]>>3),sf=(d[0]&7)<<1|d[1]>>7,ch=d[1]>>3&15,out=[];
  for await(const {data} of new EncodedPacketSink(t).packets()){
    const n=data.length+7;out.push(new Uint8Array([255,241,type-1<<6|sf<<2|ch>>2,(ch&3)<<6|n>>11,n>>3&255,(n&7)<<5|31,252]),data);
  }
  return (await whole(new Blob(out)))[0];
}
export async function sound(file,progress=()=>{}){
  try{await file.slice(0,16).arrayBuffer()}catch{throw Error('cloud')}
  if(!file.size)throw Error('cloud');
  let quiet=false;
  for(const go of TRIES){
    try{const all=await go(file,progress),good=(all||[]).filter(x=>x.length&&level(x)>2e-4).sort((a,b)=>level(b)-level(a));if(good.length)return good;if(all?.length)quiet=true}
    catch(e){if(['none','stopped'].includes(e.message))throw e}
  }
  throw Error(quiet?'silent':'format');
}
