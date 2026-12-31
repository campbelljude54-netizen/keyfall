// Gets the sound out of whatever the phone hands over. Resolves to 44.1 kHz mono, or throws an Error whose message is
// none (no sound track), silent (a sound track with nothing in it), cloud (the phone could not hand the file over) or format.
import {Input,BlobSource,MP4,QTFF,WEBM,MATROSKA,AudioSampleSink,EncodedPacketSink} from '../vendor/media.min.mjs';
const FS=44100,TRIES=[tracks,whole];
const mono=b=>{const x=new Float32Array(b.length);for(let c=0;c<b.numberOfChannels;c++){const y=b.getChannelData(c);for(let i=0;i<x.length;i++)x[i]+=y[i]/b.numberOfChannels}return x};
const level=x=>{let s=0;for(let i=0;i<x.length;i+=5)s+=x[i]*x[i];return Math.sqrt(s/(x.length/5||1))};
async function whole(file){return mono(await new OfflineAudioContext(1,1,FS).decodeAudioData(await file.arrayBuffer()))}
async function resample(x,rate){
  if(rate===FS||!x.length)return x;
  const c=new OfflineAudioContext(1,Math.ceil(x.length*FS/rate),FS),b=c.createBuffer(1,x.length,rate),s=c.createBufferSource();
  b.copyToChannel(x,0);s.buffer=b;s.connect(c.destination);s.start();return (await c.startRendering()).getChannelData(0);
}
// iPhone screen recordings can hold two sound tracks (the phone and the microphone), which the built-in decoder trips over.
// Read every track and keep the one that carries the music.
async function tracks(file,progress){
  const input=new Input({source:new BlobSource(file),formats:[MP4,QTFF,WEBM,MATROSKA]});
  if(!await input.canRead())return null;
  const all=await input.getAudioTracks(),dur=await input.computeDuration();if(!all.length)throw Error('none');
  let best=null,loud=-1;
  for(const [i,t] of all.entries()){
    const step=k=>progress((i+Math.min(1,k/dur))/all.length);let x=null;
    try{x=await t.canDecode()?await samples(t,step):t.codec==='aac'?await adts(t):null}catch(e){if(e.message==='stopped')throw e;try{if(t.codec==='aac')x=await adts(t)}catch{}}
    if(x&&level(x)>loud){loud=level(x);best=x}
  }
  return best;
}
async function samples(t,step){
  const rate=await t.getSampleRate();let x=new Float32Array(Math.ceil((await t.computeDuration()+1)*rate)),end=0,tmp=new Float32Array(0);
  for await(const s of new AudioSampleSink(t).samples()){
    const n=s.numberOfFrames,at=Math.max(0,Math.round(s.timestamp*rate));if(tmp.length!==n)tmp=new Float32Array(n);
    if(at+n>x.length){const y=new Float32Array((at+n)*1.5|0);y.set(x);x=y}
    for(let c=0;c<s.numberOfChannels;c++){s.copyTo(tmp,{planeIndex:c,format:'f32-planar'});for(let i=0;i<n;i++)x[at+i]+=tmp[i]/s.numberOfChannels}
    end=Math.max(end,at+n);step(s.timestamp);s.close();
  }
  return resample(x.subarray(0,end),rate);
}
// Older iPhones have no track decoder, so wrap the track as a plain sound file that they do open.
async function adts(t){
  const d=new Uint8Array((await t.getDecoderConfig()).description),type=Math.min(4,d[0]>>3),sf=(d[0]&7)<<1|d[1]>>7,ch=d[1]>>3&15,out=[];
  for await(const {data} of new EncodedPacketSink(t).packets()){
    const n=data.length+7;out.push(new Uint8Array([255,241,type-1<<6|sf<<2|ch>>2,(ch&3)<<6|n>>11,n>>3&255,(n&7)<<5|31,252]),data);
  }
  return whole(new Blob(out));
}
export async function sound(file,progress=()=>{}){
  try{await file.slice(0,16).arrayBuffer()}catch{throw Error('cloud')}
  if(!file.size)throw Error('cloud');
  let quiet=false;
  for(const go of TRIES){
    try{const x=await go(file,progress);if(x?.length&&level(x)>2e-4)return x;if(x)quiet=true}
    catch(e){if(['none','stopped'].includes(e.message))throw e}
  }
  throw Error(quiet?'silent':'format');
}
