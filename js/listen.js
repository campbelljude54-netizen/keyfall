// Decides whether the piano note we are waiting for was just played.
// We know what to expect, so this checks harmonics rather than transcribing everything.
import {fft} from './fft.js';
const hz=p=>440*2**((p-69)/12);
export class Detector{
  constructor(rate,tuned={}){this.rate=rate;this.tuned=tuned;this.past=[];this.level=0;this.floor=1e-3;this.reset()}
  reset(){this.t0=-1e9;this.pre=null;this.prev=[];this.hits=new Map();this.told=true;this.rms=[]}
  spectrum(buf,n){
    const re=new Float64Array(n),im=new Float64Array(n),o=buf.length-n;
    for(let i=0;i<n;i++)re[i]=buf[o+i]*(.5-.5*Math.cos(2*Math.PI*i/n));
    fft(re,im);const m=new Float32Array(n/2);for(let i=0;i<n/2;i++)m[i]=Math.hypot(re[i],im[i])*4/n;return m;
  }
  // buf: newest 16384 samples; now: ms; want: MIDI pitches. Returns {ok, hit:[pitches], wrong:pitch|null}
  push(buf,now,want){
    let e=0;const w=1024;for(let i=buf.length-w;i<buf.length;i++)e+=buf[i]*buf[i];e=Math.sqrt(e/w);
    this.level=e;this.top=Math.max(e,(this.top||0)*.985); // top notes shimmer as they fade, which can look like a new strike
    this.floor=Math.min(this.floor*1.002+1e-7,Math.max(e,1e-4));
    const n=Math.min(...want)<48?16384:8192,spec=this.spectrum(buf,n);
    // onset: the high-resolution recent spectrum gains energy quickly
    const s=this.spectrum(buf,2048),old=this.prev.find(x=>now-x.now<=75&&x.n===n);
    let up=0,tot=0;if(old)for(let i=3;i<400;i++){up+=Math.max(0,s[i]-old.s[i]);tot+=old.s[i]}
    if(old&&e>.003&&e>this.floor*3&&up>.35*tot+.002&&now-this.t0>90&&(now-this.t0>260||up>1.2*tot)&&e>Math.min(...this.prev.filter(x=>now-x.now<=75).map(x=>x.e))*1.12
      &&!(Math.min(...want)>84&&e<this.top*.4)){
      this.t0=now;this.pre=old.spec;this.told=false;
    }
    // Remember how one key alone sounds on this piano, a moment after it was struck.
    const mid=n===8192?spec:this.spectrum(buf,8192),old8=this.past.find(x=>now-x.now<=75)?.mid;if(this.t0===now)this.pre8=old8;this.past=[...this.past.filter(x=>now-x.now<120),{now,mid}];
    this.late=now-this.t0>=200&&this.pre8?this.strength(mid,this.pre8):null;
    if(this.solo&&this.solo.t0!==this.t0)this.solo=null;
    if(this.solo&&this.late){const p=this.solo.p,a=this.partialsDb(p),b=this.tuned[p];this.tuned[p]=b?b.map((x,i)=>(x+a[i])/2):a;this.solo=null}
    this.prev=[...this.prev.filter(x=>now-x.now<120),{now,n,s,spec,e}];
    const res={ok:false,hit:[],wrong:null,unclear:false},age=now-this.t0;
    if(age>=(want.length>1?130:35)&&age<620&&this.pre?.length===spec.length){
      const d=new Float32Array(spec.length);let top=0;
      for(let i=2;i<d.length;i++){d[i]=Math.max(0,spec[i]-.9*this.pre[i]);if(i*this.rate/n<4000)top=Math.max(top,d[i])}
      let sum=0,a=200*n/this.rate|0,b=4000*n/this.rate|0;for(let i=a;i<b;i++)sum+=d[i];
      if(top>4e-4&&sum/(b-a)<.14*top){ // claps and knocks spread evenly, notes do not
        const at=f=>this.peak(d,f,n)/top;
        for(const p of want)if(!this.hits.has(p)&&this.has(p,want,at))this.hits.set(p,now);
        if(!this.told&&age>300){this.told=true;if(top>1.5e-3)
          if(![...this.hits.values()].some(t=>t>=this.t0)){const b=this.best(at);if(b&&!want.includes(b))res.wrong=b;else res.unclear=true}
          else if(want.some(p=>!this.hits.has(p)))res.unclear=true}
      }
    }
    for(const [p,t] of this.hits)if(now-t>1500||!want.includes(p))this.hits.delete(p); // chords may be rolled
    res.hit=[...this.hits.keys()];res.ok=want.every(p=>this.hits.has(p));
    if(res.ok&&want.length===1)this.solo={p:want[0],t0:this.t0};
    if(res.ok){this.hits.clear();this.pre=null;this.told=true} // one strike, one step
    return res;
  }
  strength(a,b){const d=new Float32Array(a.length);for(let i=2;i<d.length;i++)d[i]=Math.max(0,a[i]-.9*b[i]);return d}
  partialsDb(p){return [1,2,3,4,5,6,7].map(h=>20*Math.log10(this.peak(this.late,hz(p)*h*Math.sqrt(1+4e-4*h*h),8192)+1e-6))}
  // One key or an octave? The upper key only changes every second overtone of the lower one, so compare with how the lower key sounds
  // alone on this piano. Never heard it alone: give the player the benefit of the doubt.
  octave(p){
    const b=this.tuned[p];if(!b)return true;if(!this.late)return false;if(this.oct?.t0===this.t0)return this.oct.yes; // one look at each strike
    return (this.oct={t0:this.t0,yes:this.compare(p,b)}).yes;
  }
  compare(p,b){
    const a=this.partialsDb(p),top=Math.max(...b),ok=h=>b[h-1]>top-40,odd=[1,3,5,7].filter(ok),even=[2,4,6].filter(ok);if(odd.length<2||!even.length)return true;
    const d=h=>a[h-1]-b[h-1],mx=odd.reduce((s,h)=>s+h,0)/odd.length,my=odd.reduce((s,h)=>s+d(h),0)/odd.length,v=odd.reduce((s,h)=>s+(h-mx)**2,0),k=odd.length>2?odd.reduce((s,h)=>s+(h-mx)*(d(h)-my),0)/v:0;
    return Math.max(...even.map(h=>Math.abs(d(h)-my-k*(h-mx))))>=4;
  }
  peak(d,f,n){const c=f*n/this.rate,r=Math.max(1,c*(f>1000?.02:.014));let m=0;for(let i=Math.max(1,Math.round(c-r));i<=Math.round(c+r)&&i<d.length;i++)m=Math.max(m,d[i]);return m}
  partials(p,at,k=6){const f=hz(p),a=[];for(let h=1;h<=k&&h*f<5000;h++)a.push(Math.sqrt(at(h*f*Math.sqrt(1+4e-4*h*h))));return a}
  score(p,at){const a=this.partials(p,at);let s=0;a.forEach((x,i)=>s+=x*(hz(p)*(i+1)<120?.3:1)/Math.sqrt(i+1));return s}
  // total overtone strength a pitch would explain
  explains(p,at){const f=hz(p);let s=0;for(let h=1;h<=10&&h*f<4500;h++)s+=at(h*f*Math.sqrt(1+4e-4*h*h));return s}
  has(p,want,at){
    const f=hz(p),a=this.partials(p,at),chord=want.length>1;
    // judge a chord note only by overtones the other chord notes cannot produce
    const shared=g=>want.some(q=>{if(q===p)return false;const h=Math.round(g/hz(q));return h>=1&&Math.abs(1200*Math.log2(g/hz(q)/h))<45});
    const own=a.filter((x,i)=>!shared(f*(i+1)));
    if(!own.length){const low=want.find(q=>q<p&&(p-q)%12===0&&this.hits.has(q))??want.find(q=>q<p&&this.hits.has(q));return low!==undefined&&(want.length>2||p-low!==12||this.octave(low))} // upper note of an octave hides inside the lower one
    if(Math.max(...own.slice(0,3))<(chord?.24:.3))return false;
    const s=this.score(p,at);
    for(const o of [-2,-1,1,2])if(!want.includes(p+o)&&this.score(p+o,at)>s*(chord?1.02:.92))return false;
    if(!chord){
      const mine=this.explains(p,at);
      for(const o of [-24,-19,-12,-7,-5,-4,-3,3,4,5,7,12])if(this.explains(p+o,at)>mine*(o>0?1.1:f<140?1.08:1.25))return false;
      // an octave (or twelfth) too high was played: our in-between overtones are missing
      const lo=f<140?2:0,odd=Math.max(a[lo]||0,a[lo+2]||0),even=Math.max(a[1]||0,a[3]||0);
      if(odd<(f<140?.55:.42)*even)return false;
      if(Math.max(f<140?0:a[0],a[1]||0,a[4]||0)<.35*(a[2]||0))return false;
    }
    return true;
  }
  best(at){let b=null,s=1.5;for(let p=28;p<=96;p++){const v=this.has(p,[p],at)?this.score(p,at):0;if(v>s){s=v;b=p}}return b}
}
