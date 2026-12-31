// The lesson picture: falling notes, mist, keyboard and hands on one canvas.
import {clusters,isBlack} from './arrange.js';
import {play} from './audio.js';
import {drawHand,spread} from './hands.js';
export const HAND=[{c:'#ff8d63',rgb:'255,141,99'},{c:'#46eaec',rgb:'70,234,236'}],look={tone:0,numbers:true};
const INK='#1b1a1f',PAPER='#fbfaf6',RED='255,77,87',FONT='"Shantell Sans",sans-serif',NAMES=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const wob=(p,k)=>Math.sin(p*12.9+k*78.2)*.9; // the same small unevenness every time, so lines look drawn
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
  constructor(canvas,{onKey=()=>{},onHit=()=>{},onWrong=()=>{},onEnd=()=>{},onPick=()=>{}}={}){
    Object.assign(this,{cv:canvas,g:canvas.getContext('2d'),onKey,onHit,onWrong,onEnd,onPick});
    this.notes=[];this.mist=[];this.stars=[...Array(46)].map((_,i)=>[(i*.618034)%1,(i*.754878+.13)%1,i%9?.7+(i*7%5)*.22:2.6,i]);this.down=new Map();this.flash=new Map();this.hands=[null,null];this.now=0;this.speed=1;this.playing=false;this.lo=60;this.hi=76;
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
  layout(){
    if(!this.W)return;
    const n=whiteOf(this.hi)-whiteOf(this.lo)+1;this.kw=this.W/n;this.w0=whiteOf(this.lo);
    this.kh=Math.min(this.H*(this.W>this.H?.31:.25),this.kw*5.3);this.apron=Math.min(this.H*.2,this.kw*3.3);this.top=this.H-this.kh-this.apron;
    this.pps=this.top/(this.W>this.H?2:3.4);this.hands=[null,null];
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
    if(this.playing&&!this.ended){
      const s=this.steps[this.i];
      if(!this.waiting){this.now+=dt*this.speed;if(s&&this.now>=s.t){this.now=s.t;this.waiting=true}}
      for(const n of this.notes)if(!n.state&&!n.mine&&n.t<=this.now){this.land(n);if(!this.mute)play(n.p,n.v,n.d/this.speed)}
      if(!s&&this.now>this.finish+.5){this.ended=true;this.onEnd()}
    }
    this.draw(dt,ts);
  }
  draw(dt,ts){
    const {g,W,H,top}=this;if(!W)return;g.fillStyle='#121016';g.fillRect(0,0,W,H);
    for(const [x,y,r,i] of this.stars){g.globalAlpha=calm.matches?.7:.55+.35*Math.sin(ts/900+i*2.4);g.fillStyle='#fff';g.beginPath();g.arc(x*W,y*H,r,0,7);g.fill()}g.globalAlpha=1;
    
    this.lanes();
    this.drawMist(dt);              // behind the notes, so it never hides what comes next
    this.drawNotes(ts);
    this.keys(ts);
    for(const h of [0,1])this.hand(h,dt,ts);
  }
  drawMist(dt){
    const {g}=this;
    g.globalCompositeOperation='lighter';
    for(const m of this.mist){m.age+=dt;m.x+=m.vx*dt;m.y+=m.vy*dt;m.vx*=.97;const k=m.age/m.max;if(k<1){g.globalAlpha=(1-k)*.5;const r=m.r*(1+k*1.3);g.drawImage(puff(m.rgb),m.x-r,m.y-r,r*2,r*2)}}
    this.mist=this.mist.filter(m=>m.age<m.max);g.globalAlpha=1;g.globalCompositeOperation='source-over';
  }
  lanes(){ // a quiet band above the keys the player should press now
    const {g,top,kw}=this;if(!this.waiting)return;
    for(const n of this.steps[this.i].notes)if(!n.state){const w=isBlack(n.p)?kw*.6:kw,x=this.x(n.p)-w/2;g.fillStyle=`rgba(${HAND[n.h].rgb},.13)`;g.fillRect(x,0,w,top)}
  }
  drawNotes(){
    const {g,top,kw}=this;g.save();g.beginPath();g.rect(0,0,this.W,top);g.clip();g.lineJoin='round';g.textAlign='center';
    const lw=Math.max(1.5,Math.min(3,kw*.09)),last=[];
    for(const n of this.notes){
      const b=this.y(n.t),t=this.y(n.t+n.d);if(t>top||b<-20)continue;
      const w=Math.min(54,(isBlack(n.p)?.62:.86)*kw),x=this.x(n.p)-w/2,h=Math.max(b-t-3,16),y=b-h,C=HAND[n.h],held=n.state===1&&b>top,e=Math.min(1.6,w*.05)*Math.min(1,h/110);
      if(held&&this.playing&&!this.waiting&&!calm.matches&&Math.random()<.35)this.fog(x+w/2,top,C.rgb,1);
      g.globalAlpha=n.state===2?.28:(n.mine||!this.steps.length)?1:.36;
      g.beginPath();g.moveTo(x+wob(n.p,1)*e,y);g.lineTo(x+w+wob(n.p,2)*e,y);g.lineTo(x+w+wob(n.p,3)*e,b);g.lineTo(x+wob(n.p,4)*e,b);g.closePath();
      g.fillStyle=C.c;g.fill();if(isBlack(n.p)){g.fillStyle='rgba(27,26,31,.28)';g.fill()}
      g.strokeStyle=this.picked===n?PAPER:INK;g.lineWidth=this.picked===n?lw*1.6:lw;g.stroke();
      const z=Math.min(24,w*.72,Math.max(11,h*.98));let side=false;
      if(w>=11&&h>=z*.9){
        g.fillStyle=INK;g.font=`700 ${noteName(n.p).length>1?z*.78:z}px ${FONT}`;g.fillText(noteName(n.p),x+w/2,b-Math.max(3,Math.min(7,(h-z*.7)/2)));
        if(look.numbers&&n.f&&h>z*2.5&&z>10){const c=b-z*1.62-4;g.beginPath();g.arc(x+w/2,c,z*.47,0,7);g.fill();g.fillStyle=C.c;g.font=`800 ${z*.7}px ${FONT}`;g.fillText(n.f,x+w/2,c+z*.25)}
        else if(look.numbers&&n.f&&kw>13)side=true;
      }else side=look.numbers&&n.f&&kw>13;
      if(side)last.push(()=>{g.globalAlpha=n.state===2?.28:1;g.fillStyle=C.c;g.font=`800 ${Math.max(12,Math.min(17,kw*.5))}px ${FONT}`;g.textAlign='left';g.fillText(n.f,x+w+4,b-Math.max(2,h/2-6));g.textAlign='center'});
    }
    for(const f of last)f();
    g.restore();g.globalAlpha=1;
  }
  keys(ts){
    const {g,top,kh,kw}=this,wanted=new Map(this.waiting?this.steps[this.i].notes.filter(n=>!n.state).map(n=>[n.p,HAND[n.h].rgb]):[]),pulse=calm.matches?1:.5+.5*Math.sin(ts/230),lw=Math.max(1.2,Math.min(3,kw*.075));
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
      else if(kw>15&&p%12===0){g.fillStyle='#5b5762';g.font=`600 ${Math.min(17,kw*.42)}px ${FONT}`;g.textAlign='center';g.fillText('C'+(p/12-1),x+w/2,top+h-Math.max(6,kh*.045))}
    };
    for(let p=this.lo;p<=this.hi;p++)if(!isBlack(p))key(p,false);
    for(let p=this.lo;p<=this.hi;p++)if(isBlack(p))key(p,true);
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
        if(used.every(([u,ux])=>{const d=s*(x-ux)*Math.sign(f-u);return d>kw*.4&&d<Math.abs(f-u)*kw*1.35}))return [x,isBlack(n.p)];break;
      }
      const lo=used.filter(u=>u[0]<f).sort((a,b)=>b[0]-a[0])[0],hi=used.filter(u=>u[0]>f).sort((a,b)=>a[0]-b[0])[0];
      return [lo&&hi?lo[1]+(hi[1]-lo[1])*(f-lo[0])/(hi[0]-lo[0]):near[1]+s*kw*(f-near[0])*.96,false];
    };
    for(let f=1;f<=5;f++){
      const n=c.notes.find(n=>n.f===f),[x,black]=n?[this.x(n.p),isBlack(n.p)]:rest(f);
      const on=n&&(n.state===1&&this.now<n.t+n.d||this.waiting&&!n.state&&this.steps[this.i].notes.includes(n));
      // while waiting, the finger taps the key to show the way
      const press=on?(n.state===1?1:.5+.5*Math.sin(ts/190)):0;
      tips.push({x,y:top+kh*(black?(f===1?.52:.45):f===1?.85:f===5?.8:.75)-(1-press)*kh*.045*(n?1:1.6),press,f,use:!!n});
    }
    // idle fingers never share a spot with a neighbor
    for(const go of [1,-1])for(let i=go>0?1:3;i>=0&&i<5;i+=go){const a=tips[i-go],t=tips[i],d=s*go*(t.x-a.x);if(!t.use&&d<kw*.78&&(i||a.use||d>-kw))t.x=a.x+s*go*kw*.78}
    const st=this.hands[h]||={tips:tips.map(t=>({...t})),px:null},e=1-Math.exp(-dt*(calm.matches?60:24));
    tips.forEach((t,i)=>{const o=st.tips[i];o.x+=(t.x-o.x)*e;o.y+=(t.y-o.y)*e;o.press+=(t.press-o.press)*(1-Math.exp(-dt*30));o.f=t.f;o.use=t.use});
    // the palm follows the four long fingers, and leans in when they reach for black keys
    const u=Math.min(kw*1.02,kh*.23),px=st.tips.slice(1).reduce((a,t)=>a+t.x-s*u*spread(t.f),0)/4,deep=st.tips.slice(1).reduce((a,t)=>a+t.y,0)/4-(top+kh*.75),py=top+kh*.75+u*2.62+deep*.55,q=1-Math.exp(-dt*(calm.matches?60:18));
    st.px=st.px===null?px:st.px+(px-st.px)*q;st.py=st.py===undefined?py:st.py+(py-st.py)*q;
    drawHand(this.g,{tips:st.tips,palm:{x:st.px,y:st.py},s,u,tone:look.tone,color:HAND[h].c,numbers:look.numbers,top,bottom:this.H,dpr:this.dpr,W:this.W,fade:!this.icon});
  }
}
