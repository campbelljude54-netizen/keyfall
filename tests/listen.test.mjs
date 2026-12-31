// node tests/listen.test.mjs : plays real piano samples through the listener.
import {Detector} from '../js/listen.js';import {execFileSync} from 'child_process';import fs from 'fs';
const dir=new URL('../samples/',import.meta.url).pathname,SR=48000,bank={};
for(const f of fs.readdirSync(dir)){if(!f.endsWith('.mp3'))continue;const b=execFileSync('ffmpeg',['-v','error','-i',dir+f,'-ac','1','-ar',''+SR,'-t','4','-f','f32le','-'],{maxBuffer:1e8});bank[parseInt(f)]=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))}
const ks=Object.keys(bank).map(Number);let seed=3;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
export function mix(notes,len,{hp=0,cents=0,noise=.0006}={}){
  const o=new Float32Array(len*SR);for(let i=0;i<o.length;i++)o[i]=(rnd()-.5)*noise;
  for(const [t,p,v=.5,d=9] of notes){const k=ks.reduce((a,b)=>Math.abs(b-p)<Math.abs(a-p)?b:a),r=2**((p-k+cents/100)/12),s=bank[k],a=t*SR|0;
    for(let i=0;a+i<o.length;i++){const x=i*r,j=x|0;if(j+1>=s.length)break;o[a+i]+=v*(s[j]+(s[j+1]-s[j])*(x-j))*(i>d*SR?Math.exp(-(i-d*SR)/2500):1)}}
  if(hp){const a=1/(1+2*Math.PI*hp/SR);for(let pass=0;pass<2;pass++){let y=0,x0=0;for(let i=0;i<o.length;i++){y=a*(y+o[i]-x0);x0=o[i];o[i]=y}}}
  return o;
}
export function run(audio,steps){ // returns times at which each step was accepted
  const d=new Detector(SR),buf=new Float32Array(16384),hop=960,ok=[],wrong=[];
  for(let i=hop;i<=audio.length;i+=hop){buf.copyWithin(0,hop);buf.set(audio.subarray(i-hop,i),16384-hop);
    if(ok.length>=steps.length)break;const r=d.push(buf,i/SR*1000,steps[ok.length]);if(r.ok)ok.push(i/SR);if(r.wrong)wrong.push(r.wrong)}
  return {ok,wrong};
}
const T={};const tally=(k,good,info)=>{(T[k]||=[0,0,[]])[good?0:1]++;if(!good)T[k][2].push(info)};
const phone={hp:150};
const only=process.argv[2];
// 0 to 3: a quarter of the keys each, for running side by side. edges: only the hardest keys, lowest and highest.
if(only!=='chords'&&only!=='octaves')for(let p=33+(only|0);p<=93;p+=only>=0?4:1){if(only==='edges'&&p>50&&p<86)continue;
  for(const v of [.12,.7])tally('right note heard '+v,run(mix([[.6,p,v]],1.6,phone),[[p]]).ok.length===1,p);
  for(const o of [-12,-2,-1,1,2,12,7,-7,4])if(p+o>=30&&p+o<=96)tally('wrong key rejected '+(Math.abs(o)===12?'octave':'other'),run(mix([[.6,p+o,.5]],1.6,phone),[[p]]).ok.length===0,p+':'+o);
  tally('repeat = one strike one step',run(mix([[.6,p,.5]],2.2,phone),[[p],[p]]).ok.length===1,p);
  tally('repeat = two strikes two steps',run(mix([[.6,p,.5,.35],[1.1,p,.5]],2.2,phone),[[p],[p]]).ok.length===2,p);
  tally('repeat with pedal',run(mix([[.6,p,.5],[1.4,p,.5]],2.4,phone),[[p],[p]]).ok.length===2,p);
  tally('scale over ringing notes',run(mix([[.6,p,.5],[1,p+2,.5],[1.4,p+4,.5],[1.8,p+5,.5]],2.6,phone),[[p],[p+2],[p+4],[p+5]]).ok.length===4,p);
  tally('20 cents out of tune',run(mix([[.6,p,.5]],1.6,{...phone,cents:20}),[[p]]).ok.length===1,p);
}
if(only===undefined||only==='chords')for(let p=48;p<=74;p++)for(const c of [[0,4,7],[0,3,7],[0,5,9],[0,7],[0,12],[0,4,7,12]]){
  const ch=c.map(x=>x+p);tally('chord heard',run(mix(ch.map((q,i)=>[.6+i*.015,q,.4]),1.8,phone),[ch]).ok.length===1,ch.join());
  if(!c.includes(12))tally('chord missing a note rejected',run(mix(ch.slice(0,-1).map(q=>[.6,q,.4]),1.8,phone),[ch]).ok.length===0,ch.join());
}
if(only===undefined||only==='octaves')for(let p=30;p<=74;p+=2)for(const v of [.3,.6]){ // after hearing the lower key alone once
  tally('octave heard',run(mix([[.6,p,.5,.8],[2.2,p,v],[2.2,p+12,v*.8]],3.4,phone),[[p],[p,p+12]]).ok.length===2,p+':'+v);
  tally('octave played with one key rejected',run(mix([[.6,p,.5,.8],[2.2,p,v]],3.4,phone),[[p],[p,p+12]]).ok.length===1,p+':'+v);
}
tally('silence and claps',run(mix([],3,{noise:.004}),[[60]]).ok.length===0);
{const a=mix([],3);for(const t of [.7,1.5,2.2])for(let i=0;i<2000;i++)a[(t*SR|0)+i]+=(rnd()-.5)*Math.exp(-i/400);const r=run(a,[[60]]);tally('silence and claps',!r.ok.length&&!r.wrong.length,JSON.stringify(r))}
let bad=0;for(const [k,[g,b,i]] of Object.entries(T)){const pc=100*g/(g+b);console.log(pc.toFixed(1).padStart(6)+'%',k,g+'/'+(g+b),i.slice(0,14).join(' '));if(pc<85)bad++}
process.exitCode=bad?1:0;
