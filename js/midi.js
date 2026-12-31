// Reads a MIDI file into notes {t,d,p,v,h?}. Drums are left out. Two tracks with notes means one for each hand.
export function readMidi(buf){
  const b=new DataView(buf);let o=0;const u8=()=>b.getUint8(o++),text=n=>{let s='';while(n--)s+=String.fromCharCode(u8());return s},vlq=()=>{let v=0,c;do{c=u8();v=v<<7|c&127}while(c&128);return v};
  if(text(4)!=='MThd')throw Error('format');o=8;b.getUint16(o);o+=2;const count=b.getUint16(o);o+=2;const div=b.getUint16(o);o+=2;if(div&0x8000)throw Error('format');
  const tempo=[[0,500000]],tracks=[];
  for(let k=0;k<count&&o+8<=b.byteLength;k++){
    const id=text(4),end=o+4+b.getUint32(o);o+=4;if(id!=='MTrk'){o=end;k--;continue}
    let t=0,run=0;const on={},ns=[];
    while(o<end){
      t+=vlq();let s=b.getUint8(o);if(s&128){o++;if(s<0xf0)run=s}else s=run;
      if(s===0xff){const type=u8(),n=vlq();if(type===0x51)tempo.push([t,b.getUint8(o)<<16|b.getUint16(o+1)]);o+=n}
      else if(s>=0xf0)o+=vlq();
      else{
        const a=u8(),kind=s>>4,v=kind===12||kind===13?0:u8(),key=s&15;if(key===9)continue;const id=key*128+a;
        if(kind===9&&v)(on[id]||=[]).push([t,v]);else if((kind===8||kind===9)&&on[id]?.length){const [t0,v0]=on[id].shift();ns.push([t0,t,a,v0])}
      }
    }
    o=end;if(ns.length)tracks.push(ns);
  }
  tempo.sort((a,b)=>a[0]-b[0]);const sec=t=>{let s=0;for(let i=0;i<tempo.length&&tempo[i][0]<t;i++)s+=(Math.min(t,tempo[i+1]?.[0]??Infinity)-tempo[i][0])*tempo[i][1]/1e6/div;return s};
  const mean=ns=>ns.reduce((s,n)=>s+n[2],0)/ns.length,two=tracks.length===2&&Math.abs(mean(tracks[0])-mean(tracks[1]))>5;
  return tracks.flatMap((ns,i)=>ns.map(([a,z,p,v])=>({t:sec(a),d:Math.max(.05,sec(z)-sec(a)),p,v:v/127,...(two?{h:mean(ns)>mean(tracks[1-i])?1:0}:{})}))).filter(n=>n.p>=21&&n.p<=108).sort((a,b)=>a.t-b.t||a.p-b.p);
}
