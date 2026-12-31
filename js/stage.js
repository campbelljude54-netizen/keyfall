// The lesson picture: falling notes, mist, keyboard and hands on one canvas.
import {clusters,isBlack} from './arrange.js';
import {play} from './audio.js';
export const HAND=[{c:'#ff86bd',deep:'#c23a80',rgb:'255,134,189'},{c:'#4fe6cc',deep:'#128a80',rgb:'79,230,204'}];
const AMBER='255,205,110',RED='255,92,92',NAMES=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
export const noteName=p=>NAMES[p%12];
const calm=matchMedia('(prefers-reduced-motion: reduce)');
const whiteOf=p=>Math.floor(p/12)*7+[0,0,1,1,2,3,3,4,4,5,5,6][p%12],pitchOfWhite=w=>Math.floor(w/7)*12+[0,2,4,5,7,9,11][((w%7)+7)%7];
const puffs={};
function puff(rgb){
  if(puffs[rgb])return puffs[rgb];
  const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);
  r.addColorStop(0,`rgba(${rgb},.75)`);r.addColorStop(.4,`rgba(${rgb},.26)`);r.addColorStop(1,`rgba(${rgb},0)`);g.fillStyle=r;g.fillRect(0,0,64,64);return puffs[rgb]=c;
}
export class Stage{
  constructor(canvas,{keysOnly=false,onKey=()=>{},onHit=()=>{},onWrong=()=>{},onEnd=()=>{},onPick=()=>{}}={}){
    Object.assign(this,{cv:canvas,g:canvas.getContext('2d'),keysOnly,onKey,onHit,onWrong,onEnd,onPick});
    this.notes=[];this.mist=[];this.down=new Map();this.flash=new Map();this.hands=[null,null];this.now=0;this.speed=1;this.playing=false;this.lo=60;this.hi=76;
    new ResizeObserver(()=>this.size()).observe(canvas);this.size();
    canvas.addEventListener('pointerdown',e=>{
      const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,p=this.keyAt(x,y);
      if(p!==null){e.preventDefault();this.down.set(e.pointerId,p);this.onKey(p)}else this.onPick(this.noteAt(x,y));
    });
    for(const t of ['pointerup','pointercancel','pointerleave'])canvas.addEventListener(t,e=>this.down.delete(e.pointerId));
    this.tick=this.tick.bind(this);
  }
  start(){if(!this.raf){this.last=performance.now();this.raf=requestAnimationFrame(this.tick)}}
  stop(){cancelAnimationFrame(this.raf);this.raf=0;this.playing=false}
  size(){
    const r=this.cv.getBoundingClientRect(),d=Math.min(2.5,devicePixelRatio||1);if(!r.width)return;
    this.W=r.width;this.H=r.height;this.cv.width=r.width*d;this.cv.height=r.height*d;this.g.setTransform(d,0,0,d,0,0);this.layout();
  }
  layout(){
    if(!this.W)return;
    const n=whiteOf(this.hi)-whiteOf(this.lo)+1;this.kw=this.W/n;this.w0=whiteOf(this.lo);
    if(this.keysOnly){this.top=this.H*.32;this.kh=this.H*.68;this.apron=0}
    else{this.kh=Math.min(this.H*.25,this.kw*4.6);this.apron=Math.min(this.H*.09,this.kw*1.2);this.top=this.H-this.kh-this.apron}
    this.pps=this.top/(this.W>this.H?2.5:3.4);this.hands=[null,null];
  }
  // show only the keys this song needs, at least two octaves
  range(notes){
    let a=Math.min(...notes.map(n=>n.p)),b=Math.max(...notes.map(n=>n.p));a=pitchOfWhite(whiteOf(a)-1);b=pitchOfWhite(whiteOf(b)+(isBlack(b)?2:1));
    const least=this.W>this.H?17:11;while(whiteOf(b)-whiteOf(a)+1<least){b=pitchOfWhite(whiteOf(b)+1);if(whiteOf(b)-whiteOf(a)+1<least)a=pitchOfWhite(whiteOf(a)-1)}
    this.lo=Math.max(21,a);this.hi=Math.min(108,b);this.layout();
  }
  x(p){const w=(whiteOf(p)-this.w0)*this.kw;return isBlack(p)?w+this.kw:w+this.kw/2}
  keyAt(x,y){
    if(y<this.top||y>this.top+this.kh)return null;
    const w=this.w0+Math.floor(x/this.kw),p=pitchOfWhite(w);
    if(y<this.top+this.kh*.62)for(const q of [p-1,p+1])if(isBlack(q)&&Math.abs(x-this.x(q))<this.kw*.32)return q;
    return p>=this.lo&&p<=this.hi?p:null;
  }
  noteAt(x,y){
    return this.notes.find(n=>{const b=this.y(n.t),t=this.y(n.t+n.d);return Math.abs(x-this.x(n.p))<Math.max(16,this.kw/2)&&y<b+10&&y>t-10})||null;
  }
  y(t){return this.top-(t-this.now)*this.pps}
  // step: {watch,hand,from,to,speed}; notes already have hands and fingers
  load(notes,step,mute=false){
    const inside=n=>step.from===undefined||n.t>=step.from-.001&&n.t<step.to-.001;
    this.notes=notes.filter(inside).map(n=>({...n,src:n,mine:!step.watch&&!n.x&&(step.hand==null||n.h===step.hand),state:0}));
    this.steps=clusters(this.notes.filter(n=>n.mine)).map(c=>({t:c.t,notes:c.notes}));
    this.byHand=[0,1].map(h=>clusters(this.notes.filter(n=>n.h===h&&n.f&&(step.watch||n.mine))).map(c=>({...c,end:Math.max(...c.notes.map(n=>n.t+n.d))})));
    this.mute=mute;this.speed=step.speed;this.i=0;this.waiting=false;this.begin=this.notes[0]?.t||0;this.now=this.begin-1.6;this.finish=Math.max(0,...this.notes.map(n=>n.t+n.d));
    this.range(this.notes.length?this.notes:notes);this.playing=true;this.ended=false;this.mist=[];
  }
  seek(t){this.now=Math.max(this.begin-1.6,Math.min(this.finish,t));for(const n of this.notes)n.state=n.t<this.now?2:0;this.ended=false}
  want(){const s=this.steps?.[this.i];return s&&(this.waiting||s.t-this.now<.45*this.speed)?s.notes.filter(n=>!n.state).map(n=>n.p):null}
  // the player pressed p (screen key or real piano)
  hit(p,octaveOk=false){
    const s=this.steps?.[this.i],soon=s&&(this.waiting||s.t-this.now<.45*this.speed);if(!soon||this.ended)return null;
    const n=s.notes.find(n=>!n.state&&(n.p===p||octaveOk&&n.p%12===p%12));
    if(!n){this.flash.set(p,{at:performance.now(),rgb:RED});this.onWrong(p,s.notes);return false}
    this.land(n);
    if(s.notes.every(n=>n.state)){this.i++;this.waiting=false;this.now=Math.max(this.now,s.t);this.onHit(this.i,this.steps.length)}
    return true;
  }
  land(n){n.state=1;n.at=performance.now();this.flash.set(n.p,{at:n.at,rgb:HAND[n.h].rgb,hold:n.d/this.speed*1000});this.fog(this.x(n.p),this.top,HAND[n.h].rgb,calm.matches?4:13)}
  fog(x,y,rgb,k){
    const s=Math.max(12,this.kw*.8);
    for(let i=0;i<k&&this.mist.length<200;i++)this.mist.push({x:x+(Math.random()-.5)*s,y:y-Math.random()*8,vx:(Math.random()-.5)*46,vy:-18-Math.random()*50,r:s*(.5+Math.random()*.7),age:0,max:.28+Math.random()*.22,rgb});
  }
  tick(ts){
    this.raf=requestAnimationFrame(this.tick);const dt=Math.min(.05,(ts-this.last)/1000);this.last=ts;
    if(this.playing&&!this.ended&&!this.keysOnly){
      const s=this.steps[this.i];
      if(!this.waiting){this.now+=dt*this.speed;if(s&&this.now>=s.t){this.now=s.t;this.waiting=true}}
      for(const n of this.notes)if(!n.state&&!n.mine&&n.t<=this.now){this.land(n);if(!this.mute)play(n.p,n.v,n.d/this.speed)}
      if(!s&&this.now>this.finish+.5){this.ended=true;this.onEnd()}
    }
    this.draw(dt,ts);
  }
  draw(dt,ts){
    const {g,W,H,top}=this;if(!W)return;g.clearRect(0,0,W,H);
    if(!this.keysOnly)this.lanes();
    this.drawMist(dt);              // behind the notes, so it never hides what comes next
    if(!this.keysOnly)this.drawNotes(ts);
    this.keys(ts);
    if(!this.keysOnly)for(const h of [0,1])this.hand(h,dt,ts);
  }
  drawMist(dt){
    const {g}=this;
    g.globalCompositeOperation='lighter';
    for(const m of this.mist){m.age+=dt;m.x+=m.vx*dt;m.y+=m.vy*dt;m.vx*=.97;const k=m.age/m.max;if(k<1){g.globalAlpha=(1-k)*.5;const r=m.r*(1+k*1.3);g.drawImage(puff(m.rgb),m.x-r,m.y-r,r*2,r*2)}}
    this.mist=this.mist.filter(m=>m.age<m.max);g.globalAlpha=1;g.globalCompositeOperation='source-over';
  }
  lanes(){
    const {g,top,kw}=this;
    for(let p=this.lo;p<=this.hi;p++)if(p%12===0||p%12===5){const x=this.x(p)-kw/2;g.fillStyle=p%12?'rgba(190,215,255,.05)':'rgba(190,215,255,.13)';g.fillRect(x-.5,0,1,top)}
    const want=this.waiting?this.steps[this.i].notes:[];
    for(const n of want)if(!n.state){const w=isBlack(n.p)?kw*.6:kw,x=this.x(n.p)-w/2,l=g.createLinearGradient(0,top-this.H*.45,0,top);l.addColorStop(0,`rgba(${AMBER},0)`);l.addColorStop(1,`rgba(${AMBER},.2)`);g.fillStyle=l;g.fillRect(x,0,w,top)}
  }
  drawNotes(ts){
    const {g,top,kw}=this;g.save();g.beginPath();g.rect(0,0,this.W,top);g.clip();
    for(const n of this.notes){
      const b=this.y(n.t),t=this.y(n.t+n.d);if(t>top||b<-20)continue;
      const w=Math.min(46,(isBlack(n.p)?.58:.84)*kw),x=this.x(n.p)-w/2,h=Math.max(b-t-3,15),y=b-h,r=Math.min(w/2,h/2,11),C=HAND[n.h],held=n.state===1&&b>top;
      if(held&&this.playing&&!this.waiting&&!calm.matches&&Math.random()<.4)this.fog(x+w/2,top,C.rgb,1);
      g.globalAlpha=n.state===2?.25:(n.mine||!this.steps.length)?1:.38;
      g.drawImage(puff(C.rgb),x-w*.7,y-w*.5,w*2.4,h+w);
      const f=g.createLinearGradient(0,y,0,b);f.addColorStop(0,C.deep);f.addColorStop(.75,C.c);f.addColorStop(1,'#fff');
      g.fillStyle=f;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
      if(isBlack(n.p)){g.fillStyle='rgba(8,14,44,.32)';g.fill()}
      g.fillStyle='rgba(255,255,255,.35)';g.beginPath();g.roundRect(x+w*.14,y+4,Math.max(2,w*.12),Math.max(2,h-10),3);g.fill();
      if(this.picked===n){g.strokeStyle='#fff';g.lineWidth=3;g.beginPath();g.roundRect(x-3,y-3,w+6,h+6,r+3);g.stroke()}
      if(w>=13&&h>=15){const z=Math.min(17,w*.6,h*.78);g.fillStyle='#07102e';g.font=`900 ${z}px Nunito,system-ui,sans-serif`;g.textAlign='center';g.fillText(noteName(n.p),x+w/2,b-3-Math.min(6,(h-z)/2))}
    }
    g.restore();g.globalAlpha=1;
    const l=g.createLinearGradient(0,top-26,0,top);l.addColorStop(0,'rgba(160,205,255,0)');l.addColorStop(1,'rgba(160,205,255,.2)');g.fillStyle=l;g.fillRect(0,top-26,this.W,26);
  }
  keys(ts){
    const {g,top,kh,kw}=this,wanted=new Set(this.waiting?this.steps[this.i].notes.filter(n=>!n.state).map(n=>n.p):[]),pulse=.5+.5*Math.sin(ts/190);
    const glow=p=>{ // [rgb, strength]
      if(wanted.has(p))return [AMBER,.55+.45*pulse];
      const f=this.flash.get(p);if(f){const a=ts-f.at,k=f.hold?(a<f.hold?1:1-(a-f.hold)/180):1-a/420;if(k>0)return [f.rgb,k];this.flash.delete(p)}
      return [...this.down.values()].includes(p)?['190,220,255',.8]:null;
    };
    if(this.apron){const a=g.createLinearGradient(0,top+kh,0,this.H);a.addColorStop(0,'#1b2350');a.addColorStop(1,'#0b1030');g.fillStyle=a;g.fillRect(0,top+kh,this.W,this.apron+1)}
    g.fillStyle='#050817';g.fillRect(0,top,this.W,kh);
    const glows=[],key=(p,black)=>{
      const w=black?kw*.6:kw-1.5,h=black?kh*.62:kh-2,x=this.x(p)-w/2,G=glow(p),sink=G&&!wanted.has(p)?2:0,f=g.createLinearGradient(0,top,0,top+h);
      if(black){f.addColorStop(0,'#0a0f26');f.addColorStop(.86,'#2a3566');f.addColorStop(1,'#151c40')}else{f.addColorStop(0,'#b9c6ea');f.addColorStop(.12,'#eef3ff');f.addColorStop(1,'#d5def7')}
      g.fillStyle=f;g.beginPath();g.roundRect(x,top+sink,w,h,[0,0,Math.min(6,w/4),Math.min(6,w/4)]);g.fill();
      if(G){const l=g.createLinearGradient(0,top,0,top+h);l.addColorStop(0,`rgba(${G[0]},${G[1]})`);l.addColorStop(1,`rgba(${G[0]},${G[1]*.55})`);g.fillStyle=l;g.fill();
        glows.push([G,x-w*.6,top-w*.9,w*2.2,w*1.8])}
      if(!black&&p%12===0&&kw>13&&!this.keysOnly){g.fillStyle='#4a588f';g.font=`800 ${Math.min(12,kw*.4)}px Nunito,system-ui,sans-serif`;g.textAlign='center';g.fillText('C'+(p/12-1),x+w/2,top+h-6)}
    };
    for(let p=this.lo;p<=this.hi;p++)if(!isBlack(p))key(p,false);
    for(let p=this.lo;p<=this.hi;p++)if(isBlack(p))key(p,true);
    g.globalCompositeOperation='lighter';for(const [G,...box] of glows){g.globalAlpha=G[1]*.6;g.drawImage(puff(G[0]),...box)}g.globalAlpha=1;g.globalCompositeOperation='source-over';
    g.fillStyle='rgba(150,225,255,.9)';g.fillRect(0,top-1.5,this.W,1.5);
  }
  // ---- hands ----
  hand(h,dt,ts){
    const cs=this.byHand?.[h];if(!cs?.length)return;
    let k=0;while(k+1<cs.length&&cs[k+1].t-this.now<=Math.min(.32*this.speed+.06,(cs[k+1].t-cs[k].t)*.45))k++;
    let c=cs[k];if(c.end<this.now&&cs[k+1]&&cs[k+1].t-this.now<2)c=cs[k+1];
    const {kw,kh,top}=this,s=h?1:-1,tips=[],used=c.notes.map(n=>[n.f,this.x(n.p)]);
    // where a finger waits: over the key it plays next if it can reach it from here, else beside the busy ones
    const rest=f=>{
      const near=used.reduce((a,u)=>Math.abs(u[0]-f)<Math.abs(a[0]-f)?u:a);
      for(const q of cs.slice(k+1,k+5)){
        if(q.t-this.now>1.4)break;const n=q.notes.find(n=>n.f===f);if(!n)continue;const x=this.x(n.p);
        if(used.every(([u,ux])=>{const d=s*(x-ux)*Math.sign(f-u);return d>kw*.4&&d<Math.abs(f-u)*kw*1.8}))return [x,isBlack(n.p)];break;
      }
      const lo=used.filter(u=>u[0]<f).sort((a,b)=>b[0]-a[0])[0],hi=used.filter(u=>u[0]>f).sort((a,b)=>a[0]-b[0])[0];
      return [lo&&hi?lo[1]+(hi[1]-lo[1])*(f-lo[0])/(hi[0]-lo[0]):near[1]+s*kw*(f-near[0])*.96,false];
    };
    for(let f=1;f<=5;f++){
      const n=c.notes.find(n=>n.f===f),[x,black]=n?[this.x(n.p),isBlack(n.p)]:rest(f);
      const on=n&&(n.state===1&&this.now<n.t+n.d||this.waiting&&!n.state&&this.steps[this.i].notes.includes(n));
      // while waiting, the finger taps the key to show the way
      const press=on?(n.state===1?1:.5+.5*Math.sin(ts/190)):0;
      tips.push({x,y:top+kh*(black?.44:f===1?.86:.74)-(1-press)*kh*.05,press,f,use:!!n});
    }
    const st=this.hands[h]||={tips:tips.map(t=>({...t})),px:null},e=1-Math.exp(-dt*(calm.matches?60:24));
    tips.forEach((t,i)=>{const o=st.tips[i];o.x+=(t.x-o.x)*e;o.y+=(t.y-o.y)*e;o.press+=(t.press-o.press)*(1-Math.exp(-dt*30));o.f=t.f;o.use=t.use});
    const mid=st.tips.slice(1).reduce((a,t)=>a+t.x,0)/4;st.px=st.px===null?mid:st.px+(mid-st.px)*e;
    this.drawHand(h,st,s);
  }
  drawHand(h,{tips,px},s){
    const {g,kw,kh,top}=this,C=HAND[h],u=Math.min(kw*1.04,kh*.5),py=top+kh+u*.75,cx=px-s*u*.1,skin=g.createLinearGradient(0,top+kh*.4,0,py+u*1.6);
    skin.addColorStop(0,'#fff1e8');skin.addColorStop(.5,'#f3cfbf');skin.addColorStop(1,'#a9748c');
    const back=new Path2D(),X=k=>cx+s*u*k;
    back.moveTo(X(-1.72),py+u*.35);back.bezierCurveTo(X(-1.6),py-u*.35,X(-1.25),py-u*.62,X(-.7),py-u*.66);back.bezierCurveTo(X(.2),py-u*.78,X(1.1),py-u*.66,X(1.62),py-u*.3);
    back.bezierCurveTo(X(2),py+u*.3,X(1.5),py+u*1.5,X(1.35),py+u*4);back.lineTo(X(-1.3),py+u*4);back.bezierCurveTo(X(-1.35),py+u*1.8,X(-1.9),py+u*1.2,X(-1.72),py+u*.35);
    const fingers=tips.map(t=>{
      const thumb=t.f===1,bx=thumb?X(-1.2):X((t.f-3.42)*.8),by=thumb?py+u*.7:py-u*[0,0,.16,.26,.2,-.02][t.f];
      const mx=(bx+t.x)/2+(thumb?-s*u*.42:(t.x-bx)*.12),my=(by+t.y)/2-(thumb?-u*.05:u*.2*(1-t.press)),r0=u*(thumb?.46:.43),r1=u*(thumb?.35:.3),L=[],R=[];
      for(let i=0;i<=14;i++){const k=i/14,q=1-k,x=q*q*bx+2*q*k*mx+k*k*t.x,y=q*q*by+2*q*k*my+k*k*t.y,dx=2*q*(mx-bx)+2*k*(t.x-mx),dy=2*q*(my-by)+2*k*(t.y-my),l=Math.hypot(dx,dy)||1,r=r0+(r1-r0)*k+u*.025*Math.sin(k*9.4);L.push([x-dy/l*r,y+dx/l*r]);R.unshift([x+dy/l*r,y-dx/l*r])}
      const a=Math.atan2(t.y-my,t.x-mx),path=new Path2D(),edge=new Path2D();
      for(const P of [path,edge]){L.forEach(([x,y],i)=>i?P.lineTo(x,y):P.moveTo(x,y));P.arc(t.x,t.y,r1,a+Math.PI/2,a-Math.PI/2,true);R.forEach(([x,y])=>P.lineTo(x,y))}
      path.arc(bx,by,r0,a-Math.PI/2,a+Math.PI/2,true);path.closePath();return {t,path,edge,bx,by,r1};
    });
    g.save();g.fillStyle=skin;
    g.shadowColor='rgba(4,8,30,.6)';g.shadowBlur=13;g.shadowOffsetY=5;g.fill(back);for(const f of fingers)g.fill(f.path);
    g.shadowColor='transparent';
    for(const {t,path,edge,bx,by,r1} of fingers){
      g.fillStyle=skin;g.fill(path);
      const e=g.createLinearGradient(bx,by,t.x,t.y);e.addColorStop(.05,'rgba(130,62,95,0)');e.addColorStop(.75,'rgba(130,62,95,.5)');g.strokeStyle=e;g.lineWidth=1.2;g.stroke(edge);
    }
    // the back of the hand covers the finger roots so they grow out of it
    g.fillStyle=skin;g.fill(back);
    for(const {t,bx,by} of fingers)if(t.f>1){const k=g.createRadialGradient(bx,by+u*.12,0,bx,by+u*.12,u*.36);k.addColorStop(0,'rgba(255,246,238,.28)');k.addColorStop(1,'rgba(255,246,238,0)');g.fillStyle=k;g.fillRect(bx-u,by-u,u*2,u*2)}
    for(const {t,r1} of fingers){ // numbered fingertips in the hand's colour
      g.fillStyle=t.use?C.c:'#fff7f1';g.strokeStyle=C.c;g.lineWidth=1.5;g.beginPath();g.arc(t.x,t.y,r1*.76,0,7);g.fill();g.stroke();
      if(r1>5.5){g.fillStyle='#0a1236';g.font=`900 ${r1*1.12}px Nunito,system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(t.f,t.x,t.y+.5);g.textBaseline='alphabetic'}
    }
    g.restore();
  }
}
