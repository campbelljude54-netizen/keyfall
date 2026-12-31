// The lesson picture: falling notes, mist, keyboard and hands on one canvas.
import {clusters,isBlack} from './arrange.js';
import {play} from './audio.js';
import {drawHand,spread} from './hands.js';
import {plan,pose,whiteOf,keyX} from './pose.js';
export const HAND=[{c:'#ff8d63',rgb:'255,141,99'},{c:'#46eaec',rgb:'70,234,236'}],look={tone:0,numbers:true,names:true};
const INK='#1b1a1f',PAPER='#fbfaf6',RED='255,77,87',FONT='"Shantell Sans",sans-serif',NAMES=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const wob=(p,k)=>Math.sin(p*12.9+k*78.2)*.9; // the same small unevenness every time, so lines look drawn
export const noteName=p=>NAMES[p%12];
const calm=matchMedia('(prefers-reduced-motion: reduce)');
const pitchOfWhite=w=>Math.floor(w/7)*12+[0,2,4,5,7,9,11][((w%7)+7)%7];
const puffs={};
function puff(rgb){
  if(puffs[rgb])return puffs[rgb];
  const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);
  r.addColorStop(0,`rgba(${rgb},.75)`);r.addColorStop(.4,`rgba(${rgb},.26)`);r.addColorStop(1,`rgba(${rgb},0)`);g.fillStyle=r;g.fillRect(0,0,64,64);return puffs[rgb]=c;
}
export class Stage{
  constructor(canvas,{onKey=()=>{},onHit=()=>{},onWrong=()=>{},onEnd=()=>{},onPick=()=>{},onHint=()=>{}}={}){
    Object.assign(this,{cv:canvas,g:canvas.getContext('2d'),onKey,onHit,onWrong,onEnd,onPick,onHint});
    this.notes=this.framed=[];this.ticks=[];this.mist=[];this.stars=[...Array(46)].map((_,i)=>[(i*.618034)%1,(i*.754878+.13)%1,i%9?.7+(i*7%5)*.22:2.6,i]);this.down=new Map();this.flash=new Map();this.plans=[];this.now=0;this.speed=1;this.playing=false;this.w0=whiteOf(60);this.n=10;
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
    this.dpr=d;this.W=r.width;this.H=r.height;this.cv.width=r.width*d;this.cv.height=r.height*d;this.g.setTransform(d,0,0,d,0,0);this.layout();
  }
  // One key size for the whole step: as big as it can be while the next notes still fit. The view slides when it must.
  // Keys keep the shape of real ones (about five times as long as wide), and the falling notes get the rest of the screen.
  layout(){
    if(!this.W)return;const wide=this.W>this.H;this.ahead=wide?1.9:2.7;this.zoom();
    const s=this.cv.closest('.screen'),all=s?.id==='lesson'?s.clientHeight:this.H;
    this.kh=Math.min(this.kw*5,all*(wide?.36:.32));this.apron=Math.min(this.kw*1.5,all*.08);this.top=this.H-this.kh-this.apron;this.pps=this.top/this.ahead;
  }
  zoom(){
    const ns=this.framed,wide=this.W>this.H,least=wide?18:9.5;let need=least;
    for(let i=0,j=0;i<ns.length;i++){j=Math.max(i,j);while(j+1<ns.length&&ns[j+1].t<=ns[i].t+this.ahead*.5)j++;let a=1e9,b=0;for(let k=i;k<=j;k++){const x=keyX(ns[k].p);a=Math.min(a,x);b=Math.max(b,x)}need=Math.max(need,b-a+2.6)}
    // Hands far apart would make tiny keys, so past this size the view follows the music instead. Notes played together always fit.
    let span=0;for(let i=0;i<ns.length;i++){let a=1e9,b=0;for(let j=i;j<ns.length&&ns[j].t<ns[i].t+.25;j++){const x=keyX(ns[j].p);a=Math.min(a,x);b=Math.max(b,x)}span=Math.max(span,b-a+2.6)}
    this.n=Math.min(52,need,Math.max(span,wide?26:14));this.kw=this.W/this.n;this.slide(0,true);
  }
  slide(dt,now){
    let a=1e9,b=-1e9;for(const n of this.framed){if(n.t<this.now-.15||n.state===2)continue;if(n.t>this.now+this.ahead*.55&&b>0)break;const x=keyX(n.p),l=Math.min(a,x-1.3),r=Math.max(b,x+1.3);if(b>0&&r-l>this.n+.01)break;a=l;b=r}
    if(b<0)return;
    if(now)this.aim=(a+b-this.n)/2;else if(b-a<this.n+.01){if(a<this.aim)this.aim=a;if(b>this.aim+this.n)this.aim=b-this.n}else this.aim=(a+b-this.n)/2;
    this.aim=Math.max(whiteOf(21),Math.min(whiteOf(108)+1-this.n,this.aim));
    this.w0=now||calm.matches?this.aim:this.w0+(this.aim-this.w0)*(1-Math.exp(-dt*5));
  }
  x(p){return (keyX(p)-this.w0)*this.kw}
  keyAt(x,y){
    if(y<this.top||y>this.top+this.kh)return null;
    const p=pitchOfWhite(Math.floor(this.w0+x/this.kw));
    if(y<this.top+this.kh*.62)for(const q of [p-1,p+1])if(isBlack(q)&&Math.abs(x-this.x(q))<this.kw*.32)return q;
    return p>=21&&p<=108?p:null;
  }
  noteAt(x,y){
    return this.notes.find(n=>{const b=this.y(n.t),t=this.y(n.t+n.d);return Math.abs(x-this.x(n.p))<Math.max(16,this.kw/2)&&y<b+10&&y>t-10})||null;
  }
  y(t){return this.top-(t-this.now)*this.pps}
  // step: {watch,hand,from,to,speed}; notes already have hands and fingers
  load(notes,step,mute=false){
    const inside=n=>step.from===undefined||n.t>=step.from-.001&&n.t<step.to-.001;
    this.notes=notes.filter(inside).map(n=>({...n,src:n,mine:!step.watch&&!n.x&&(step.hand==null||n.h===step.hand),state:0}));
    this.framed=step.hand==null?this.notes:this.notes.filter(n=>n.h===step.hand); // learning one hand: only its keys need to fit
    this.steps=clusters(this.notes.filter(n=>n.mine)).map(c=>({t:c.t,notes:c.notes}));
    this.byHand=[0,1].map(h=>clusters(this.notes.filter(n=>n.h===h&&n.f&&(step.watch||n.mine))));
    this.plans=this.byHand.map((cs,h)=>plan(cs,h?1:-1));
    this.mute=mute;this.watching=!!step.watch;this.speed=step.speed;this.i=0;this.help=step.help||0;this.hint=false;this.waiting=false;this.begin=this.notes[0]?.t||0;this.now=this.begin-1.6;this.finish=Math.max(0,...this.notes.map(n=>n.t+n.d));
    this.layout();this.playing=true;this.ended=false;this.mist=[];this.ticks=[];
  }
  // step.help: 0 shows everything, 1 no lit keys, 2 no letters or hands either, 3 nothing at all. A miss or a long wait brings help back for that one note.
  show(k){return this.help<k||this.hint}
  seek(t){this.now=Math.max(this.begin-1.6,Math.min(this.finish,t));for(const n of this.notes)n.state=n.t<this.now?2:0;this.ended=false;this.slide(0,true)}
  want(){const s=this.steps?.[this.i];return s&&(this.waiting||this.help>2||s.t-this.now<.45*this.speed)?s.notes.filter(n=>!n.state).map(n=>n.p):null}
  // the player pressed p (screen key or real piano)
  hit(p,octaveOk=false){
    const s=this.steps?.[this.i],soon=s&&(this.waiting||this.help>2||s.t-this.now<.45*this.speed);if(!soon||this.ended)return null;
    const n=s.notes.find(n=>!n.state&&(n.p===p||octaveOk&&n.p%12===p%12));
    if(!n){this.flash.set(p,{at:performance.now(),rgb:RED});this.hint=true;this.since=performance.now();this.onWrong(p,s.notes);return false}
    this.land(n);
    if(s.notes.every(n=>n.state)){this.i++;this.waiting=this.hint=false;this.now=Math.max(this.now,s.t);this.onHit(this.i,this.steps.length)}
    return true;
  }
  land(n){n.state=1;n.at=performance.now();if(n.mine)this.ticks.push(n);this.flash.set(n.p,{at:n.at,rgb:HAND[n.h].rgb,hold:n.d/this.speed*1000});this.fog(this.x(n.p),this.top,HAND[n.h].rgb,calm.matches?4:13)}
  fog(x,y,rgb,k){
    const s=Math.max(12,this.kw*.8);
    for(let i=0;i<k&&this.mist.length<200;i++)this.mist.push({x:x+(Math.random()-.5)*s,y:y-Math.random()*8,vx:(Math.random()-.5)*46,vy:-18-Math.random()*50,r:s*(.5+Math.random()*.7),age:0,max:.28+Math.random()*.22,rgb});
  }
  tick(ts){
    this.raf=requestAnimationFrame(this.tick);const dt=Math.min(.05,(ts-this.last)/1000);this.last=ts;
    if(this.playing&&!this.ended){
      const s=this.steps[this.i];
      if(!this.waiting){this.now+=dt*this.speed;if(s&&this.now>=s.t){this.now=s.t;this.waiting=true;this.since=ts}}
      else if(ts-this.since>4000){this.since=ts+3000;this.hint=true;for(const n of s.notes)if(!n.state)this.onHint(n.p)} // stuck? let them hear it
      for(const n of this.notes)if(!n.state&&!n.mine&&n.t<=this.now){this.land(n);if(!this.mute)play(n.p,n.v,n.d/this.speed)}
      if(!s&&this.now>this.finish+.5){this.ended=true;this.onEnd()}
    }
    this.slide(dt);this.draw(dt,ts);
  }
  draw(dt,ts){
    const {g,W,H,top}=this;if(!W)return;g.fillStyle='#121016';g.fillRect(0,0,W,H);
    for(const [x,y,r,i] of this.stars){g.globalAlpha=calm.matches?.7:.55+.35*Math.sin(ts/900+i*2.4);g.fillStyle='#fff';g.beginPath();g.arc(x*W,y*H,r,0,7);g.fill()}g.globalAlpha=1;
    
    this.lanes();
    this.drawMist(dt);              // behind the notes, so it never hides what comes next
    this.drawNotes(ts);
    this.keys(ts);
    for(const h of [0,1])this.hand(h,dt,ts);
    this.praise(ts);
  }
  praise(ts){ // a tick floats up from every key the player gets right
    const {g}=this,r=Math.max(11,Math.min(17,this.kw*.42));this.ticks=this.ticks.filter(n=>ts-n.at<650);g.lineCap=g.lineJoin='round';
    for(const n of this.ticks){const k=(ts-n.at)/650,x=this.x(n.p),y=this.top-r*1.6-(calm.matches?0:k*34);g.globalAlpha=Math.min(1,(1-k)*2.5);g.fillStyle=PAPER;g.strokeStyle=INK;g.lineWidth=2;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.stroke();g.lineWidth=r*.26;g.beginPath();g.moveTo(x-r*.42,y+r*.02);g.lineTo(x-r*.1,y+r*.34);g.lineTo(x+r*.45,y-r*.34);g.stroke()}
    g.globalAlpha=1;g.lineCap='butt';
  }
  drawMist(dt){
    const {g}=this;
    g.globalCompositeOperation='lighter';
    for(const m of this.mist){m.age+=dt;m.x+=m.vx*dt;m.y+=m.vy*dt;m.vx*=.97;const k=m.age/m.max;if(k<1){g.globalAlpha=(1-k)*.5;const r=m.r*(1+k*1.3);g.drawImage(puff(m.rgb),m.x-r,m.y-r,r*2,r*2)}}
    this.mist=this.mist.filter(m=>m.age<m.max);g.globalAlpha=1;g.globalCompositeOperation='source-over';
  }
  lanes(){ // a quiet band above the keys the player should press now
    const {g,top,kw}=this;if(!this.waiting||!this.show(1))return;
    for(const n of this.steps[this.i].notes)if(!n.state){const w=isBlack(n.p)?kw*.6:kw,x=this.x(n.p)-w/2;g.fillStyle=`rgba(${HAND[n.h].rgb},.13)`;g.fillRect(x,0,w,top)}
  }
  drawNotes(){
    const {g,top,kw}=this;g.save();g.beginPath();g.rect(0,0,this.W,top);g.clip();g.lineJoin='round';g.textAlign='center';
    const lw=Math.max(1.5,Math.min(3,kw*.09)),last=[],text=this.show(2),now=this.steps[this.i]?.notes;
    for(const n of this.notes){
      const b=this.y(n.t),t=this.y(n.t+n.d);if(t>top||b<-20||this.help>2&&!n.state&&!(this.hint&&now?.includes(n)))continue;
      const w=Math.min(54,(isBlack(n.p)?.62:.86)*kw),x=this.x(n.p)-w/2,h=Math.max(b-t-3,16),y=b-h,C=HAND[n.h],held=n.state===1&&b>top,e=Math.min(1.6,w*.05)*Math.min(1,h/110);
      if(held&&this.playing&&!this.waiting&&!calm.matches&&Math.random()<.35)this.fog(x+w/2,top,C.rgb,1);
      g.globalAlpha=n.state===2?.28:(n.mine||!this.steps.length)?1:.36;
      g.beginPath();g.moveTo(x+wob(n.p,1)*e,y);g.lineTo(x+w+wob(n.p,2)*e,y);g.lineTo(x+w+wob(n.p,3)*e,b);g.lineTo(x+wob(n.p,4)*e,b);g.closePath();
      g.fillStyle=C.c;g.fill();if(isBlack(n.p)){g.fillStyle='rgba(27,26,31,.28)';g.fill()}
      g.strokeStyle=this.picked===n?PAPER:INK;g.lineWidth=this.picked===n?lw*1.6:lw;g.stroke();
      const z=Math.min(24,w*.72,Math.max(11,h*.98));let side=false;
      if(text&&w>=11&&h>=z*.9){
        g.fillStyle=INK;g.font=`700 ${noteName(n.p).length>1?Math.min(z*.78,w*.56):z}px ${FONT}`;g.fillText(noteName(n.p),x+w/2,b-Math.max(3,Math.min(7,(h-z*.7)/2)));
        if(look.numbers&&n.f&&h>z*2.5&&z>10){const c=b-z*1.62-4;g.beginPath();g.arc(x+w/2,c,z*.47,0,7);g.fill();g.fillStyle=C.c;g.font=`800 ${z*.7}px ${FONT}`;g.fillText(n.f,x+w/2,c+z*.25)}
        else if(look.numbers&&n.f&&kw>13)side=true;
      }else side=text&&look.numbers&&n.f&&kw>13;
      if(side)last.push(()=>{g.globalAlpha=n.state===2?.28:1;g.fillStyle=C.c;g.font=`800 ${Math.max(12,Math.min(17,kw*.5))}px ${FONT}`;g.textAlign='left';g.fillText(n.f,x+w+4,b-Math.max(2,h/2-6));g.textAlign='center'});
    }
    for(const f of last)f();
    g.restore();g.globalAlpha=1;
  }
  keys(ts){
    const {g,top,kh,kw}=this,ahead=new Map(this.show(1)&&!this.watching&&this.playing&&this.steps?.[this.i+(this.waiting?1:0)]?this.steps[this.i+(this.waiting?1:0)].notes.map(n=>[n.p,HAND[n.h].c]):[]),wanted=new Map(this.waiting&&this.show(1)?this.steps[this.i].notes.filter(n=>!n.state).map(n=>[n.p,HAND[n.h].rgb]):[]),pulse=calm.matches?1:.5+.5*Math.sin(ts/230),lw=Math.max(1.2,Math.min(3,kw*.075));
    const tint=p=>{ // [rgb, strength]
      if(wanted.has(p))return [wanted.get(p),.45+.55*pulse];
      const f=this.flash.get(p);if(f){const a=ts-f.at,k=f.hold?(a<f.hold?1:1-(a-f.hold)/180):1-a/420;if(k>0)return [f.rgb,k];this.flash.delete(p)}
      return [...this.down.values()].includes(p)?['170,165,181',.7]:null;
    };
    g.fillStyle=INK;g.fillRect(0,top-lw,this.W,kh+lw*2);g.lineJoin='round';
    const key=(p,black)=>{
      const w=black?kw*.6:kw,h=black?kh*.62:kh,x=this.x(p)-w/2,G=tint(p),sink=G&&!wanted.has(p)?Math.min(3,kh*.02):0,r=Math.min(7,w*.2),e=Math.min(1.2,kw*.035);
      g.beginPath();g.moveTo(x+wob(p,1)*e,top);g.lineTo(x+w+wob(p+1,1)*e,top);g.lineTo(x+w+wob(p,2)*e,top+h-r+sink);g.quadraticCurveTo(x+w,top+h+sink,x+w-r,top+h+sink+wob(p,3)*e);g.lineTo(x+r,top+h+sink+wob(p,4)*e);g.quadraticCurveTo(x,top+h+sink,x+wob(p,5)*e,top+h-r+sink);g.closePath();
      g.fillStyle=black?INK:PAPER;g.fill();if(G){g.fillStyle=`rgba(${G[0]},${G[1]})`;g.fill()}
      g.strokeStyle=INK;g.lineWidth=lw;g.stroke();
      if(black){g.strokeStyle='rgba(251,250,246,.2)';g.lineWidth=Math.max(1,lw*.5);g.beginPath();g.moveTo(x+w*.24,top+h*.08);g.lineTo(x+w*.22,top+h*.8);g.stroke()}
      else if(kw>15&&(p%12===0||look.names&&kw>20&&this.show(2))){g.fillStyle=p%12?'#8d8894':'#37343d';g.font=`600 ${Math.min(19,kw*.44)}px ${FONT}`;g.textAlign='center';g.fillText(p%12?noteName(p):'C'+(p/12-1),x+w/2,top+h-Math.max(6,kh*.035))}
      // the key after this one, so the next move is never a surprise
      if(ahead.has(p)&&!wanted.has(p)){const y=black?top+h*.62:top+h*.7,q=Math.max(3,w*.17);g.fillStyle=ahead.get(p);g.strokeStyle=INK;g.lineWidth=lw*.8;g.beginPath();g.arc(x+w/2,y,q,0,7);g.fill();g.stroke()}
    };
    const lo=Math.max(21,pitchOfWhite(Math.floor(this.w0))-1),hi=Math.min(108,pitchOfWhite(Math.ceil(this.w0+this.n))+1);
    for(let p=lo;p<=hi;p++)if(!isBlack(p))key(p,false);
    for(let p=lo;p<=hi;p++)if(isBlack(p))key(p,true);
  }
  // ---- hands ----
  hand(h,dt,ts){
    if(!this.show(2))return;
    const wait=this.waiting?this.steps[this.i].notes.filter(n=>!n.state):null,fs=pose(this.plans[h],this.now,wait,calm.matches?1:.5+.5*Math.sin(ts/230));if(!fs)return;
    const {kw,kh,top}=this,s=h?1:-1,u=Math.min(kw*1.02,kh*.25);
    // fingertips rest near the front of the white keys, further in for black ones; the thumb plays on the very edge
    const white={1:.89,2:.7,3:.66,4:.69,5:.78},dark={1:.56,2:.44,3:.42,4:.44,5:.5};
    const tips=fs.map(({f,x,black,down,lift,use})=>({f,x:(x-this.w0)*kw,y:top+kh*(white[f]+(dark[f]-white[f])*black)+(1-down)*u*.13+lift*u*.16,press:down,use}));
    // the palm sits behind the four long fingers and leans in with them
    const long=tips.slice(1),px=long.reduce((a,t)=>a+t.x-s*u*spread(t.f),0)/4,deep=long.reduce((a,t)=>a+t.y-(top+kh*white[t.f]),0)/4,py=top+kh*.7+u*2.62+deep*.6;
    this.tips||=[];this.tips[h]=tips;
    drawHand(this.g,{tips,palm:{x:px,y:py},s,u,tone:look.tone,color:HAND[h].c,numbers:look.numbers,top,bottom:this.H,dpr:this.dpr,W:this.W,fade:!this.icon});
  }
}
