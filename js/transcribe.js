// Sound to piano notes, on the device. Port of Transkun 2.0 (MIT, Yujia Yan): mel features, neural net, best-path search.
import {fft} from './fft.js';
const FS=44100,HOP=1024,WIN=4096,SEG=705600,T=691,STEP=517*HOP,MELS=229,NP=90; // 16 s windows, a new one every 12 s
const FD=HOP/FS,PAD=SEG-12*FS;
const SIGMA=[.23673050105571747,.30765897035598755,.6513311266899109,.336031436920166,.22925055027008057];
const CENTER=[.3427625298500061,.4463801681995392,.49210235476493835,.5828545093536377,.720033586025238];
const WINS=[...Array(6)].map((_,w)=>Float32Array.from({length:WIN},(_,i)=>w?Math.exp(-.5*((i-WIN*CENTER[w-1])/(SIGMA[w-1]*WIN/2))**2):.5-.5*Math.cos(2*Math.PI*i/WIN)));
const toMel=f=>2595*Math.log10(1+f/700),BANK=(()=>{ // triangular mel filters as [first bin, weights]
  const a=toMel(30),b=toMel(8000),pt=[...Array(MELS+2)].map((_,i)=>700*(10**((a+(b-a)*i/(MELS+1))/2595)-1)),out=[];
  for(let m=0;m<MELS;m++){const w=[];let s=-1;for(let k=0;k<=WIN/2;k++){const f=k*FS/WIN,v=Math.min((f-pt[m])/(pt[m+1]-pt[m]),(pt[m+2]-f)/(pt[m+2]-pt[m+1]));if(v>0){if(s<0)s=k;w.push(v)}}out.push([Math.max(s,0),w])}
  return out;
})();
export function features(x){
  const pad=new Float32Array(SEG+WIN*2);pad.set(x,WIN/2);
  let n=T*WIN,sum=0,sq=0;for(let t=0;t<T;t++)for(let i=0,o=t*HOP;i<WIN;i++){const v=pad[o+i];sum+=v;sq+=v*v}
  const mean=sum/n,g=1/(Math.sqrt(Math.max(0,(sq-n*mean*mean)/(n-1)))+1e-8),out=new Float32Array(T*MELS*6),le=Math.log(1e-5);
  const re=new Float64Array(WIN),im=new Float64Array(WIN),P=[new Float64Array(WIN/2+1),new Float64Array(WIN/2+1)];
  for(let t=0;t<T;t++)for(let w=0;w<6;w+=2){ // two real windows per complex FFT
    for(let i=0,o=t*HOP;i<WIN;i++){const v=(pad[o+i]-mean)*g;re[i]=v*WINS[w][i];im[i]=v*WINS[w+1][i]}
    fft(re,im);
    for(let k=0;k<=WIN/2;k++){const j=(WIN-k)%WIN,a=re[k]+re[j],b=im[k]-im[j],c=im[k]+im[j],d=re[j]-re[k];P[0][k]=(a*a+b*b)/4/WIN;P[1][k]=(c*c+d*d)/4/WIN}
    for(let m=0;m<MELS;m++){const [s,ws]=BANK[m];for(let q=0;q<2;q++){let e=0;for(let i=0;i<ws.length;i++)e+=ws[i]*P[q][s+i];out[(t*MELS+m)*6+w+q]=(Math.log(e+1e-5)-le)/-le}}
  }
  return out;
}
// best set of non-overlapping intervals; s[end*T+begin]
function decode(s,d,so,dor,start,bias=0){
  const q=new Float32Array(T),ptr=new Int32Array(T).fill(-1),out=[];q[T-1]=Math.max(0,d[dor+T-1]);
  const best=new Float32Array(T).fill(-1e9),arg=new Int32Array(T);
  // relax row by row (end = e) so memory is read in order
  for(let e=T-1;e>=0;e--){
    if(e<T-1){q[e]=q[e+1];if(best[e]>q[e]){q[e]=best[e];ptr[e]=arg[e]}q[e]+=Math.max(0,d[dor+e])}
    const row=so+e*T,qe=q[e];for(let b=0;b<e;b++){const v=qe+s[row+b]*(e-b)+bias;if(v>=best[b]){best[b]=v;arg[b]=e}}
  }
  let j=start;while(j<T-1){if(d[dor+j]>0)out.push([j,j]);if(ptr[j]<0)j++;else{out.push([j,ptr[j]]);j=ptr[j]}}
  if(d[dor+T-1]>0)out.push([T-1,T-1]);
  return out;
}
const refine=l=>{let p=1/(1+Math.exp(-l));if(Math.abs(p-.5)<1e-3)p=.501;const m=p/(2*p-1)+.5/Math.atanh(1-2*p);return Math.max(-.5,Math.min(.5,(m-.5)/.99))};
// bias: how eagerly quiet notes are taken, per key. Low notes hide under a melody, so they get more: 98 of 98 left-hand notes in tests, up from 90.
export async function transcribe(ort,models,pcm,progress=()=>{},{bias=p=>p<60?4:0}={}){
  const x=new Float32Array(pcm.length+2*PAD);x.set(pcm,PAD);
  const seen=Array.from({length:NP},()=>[]);let start=new Array(NP).fill(Math.floor(PAD/HOP));
  const total=Math.ceil(x.length/STEP);
  for(let c=0;c<total;c++){
    progress(c/total);
    const i=c*STEP,seg=new Float32Array(SEG);seg.set(x.subarray(i,i+SEG));
    const last=new Array(NP).fill(0),began=i/FS-PAD/FS;
    let loud=0;for(const v of seg)loud=Math.max(loud,Math.abs(v));
    if(loud<1e-4){start=last.map((_,k)=>Math.max(0,start[k]-STEP/HOP));continue}
    const {ctx}=await models.backbone.run({x:new ort.Tensor('float32',features(seg),[1,T,MELS,6])}),D=256,I=[];
    for(let a=0;a<NP;a+=10){
      const r=await models.scorer.run({ctx:new ort.Tensor('float32',ctx.data.subarray(a*T*D,(a+10)*T*D),[10,T,D])});
      for(let k=0;k<10;k++)for(const [b,e] of decode(r.s.data,r.d.data,k*T*T,k*T,start[a+k],bias(a+k+19)))I.push([a+k,b,e]);
    }
    if(I.length){
      const A=new Float32Array(I.length*D),B=new Float32Array(I.length*D);
      I.forEach(([k,b,e],n)=>{A.set(ctx.data.subarray((k*T+b)*D,(k*T+b+1)*D),n*D);B.set(ctx.data.subarray((k*T+e)*D,(k*T+e+1)*D),n*D)});
      const r=await models.heads.run({a:new ort.Tensor('float32',A,[I.length,D]),b:new ort.Tensor('float32',B,[I.length,D])}),of=r.of.data,end=new Array(NP).fill(0);
      I.forEach(([k,b,e],n)=>{
        const on=b>0||of[n*4+2]>0,off=e<Math.round(SEG/HOP)||of[n*4+3]>0;
        const t0=Math.max((b+refine(of[n*4]))*FD,end[k]),t1=Math.max((e+refine(of[n*4+1]))*FD,t0+1e-8);end[k]=t1;if(off)last[k]=e;
        const L=seen[k],z=L.at(-1),note={t:Math.max(0,t0+began),e:Math.max(0,t1+began),p:k+19,v:r.vel.data[n]/127,off};
        if(z&&note.t<z.e){if(on)L[L.length-1]=note;else{z.off=off;z.e=Math.max(z.e,note.e)}}
        else if(on)L.push(note);
      });
    }
    start=last.map(k=>Math.max(0,k-STEP/HOP));
  }
  progress(1);
  for(const L of seen){if(L.length)L.at(-1).off=true}
  // the first two tracks are the pedals, which the lesson does not need
  return seen.slice(2).flat().filter(n=>n.off&&n.e>n.t).map(({t,e,p,v})=>({t,d:e-t,p,v})).sort((a,b)=>a.t-b.t||a.p-b.p);
}
