// The drawn hands. Each finger is a chain of joints seen from above: knuckle, middle joint, end joint, fingertip.
// Lengths are in hand units (u), about one white key wide.
export const SKINS=[
  {name:'Fair',skin:'#f6dfc2',shade:'#cfa794',tip:'#dcb5a2'},
  {name:'Tan',skin:'#dfae80',shade:'#ab7658',tip:'#bd886a'},
  {name:'Brown',skin:'#a86f49',shade:'#77472f',tip:'#8a563a'},
  {name:'Deep',skin:'#6f4630',shade:'#4a2b1e',tip:'#593625'}];
const INK='#1b1a1f';
//            across, up from the wrist line, length, half widths at knuckle, middle joint, end joint, tip
const F={2:[-1.36,.06,2.62,.45,.375,.33,.27],3:[-.42,.3,2.95,.45,.385,.34,.285],4:[.5,.2,2.75,.44,.37,.325,.27],5:[1.36,-.2,2.15,.385,.315,.28,.235]};
export const spread=f=>f===1?-2.5:F[f][0];
const lerp=(a,b,k)=>a+(b-a)*k;
const bez=(p,q,r,k)=>{const m=1-k;return [m*m*p[0]+2*m*k*q[0]+k*k*r[0],m*m*p[1]+2*m*k*q[1]+k*k*r[1]]};
// a tube with a changing width around a curved line, closed with a round fingertip
function limb(p,q,r,ws,own=.3,steps=16){
  const L=[],R=[],mid=[];
  for(let i=0;i<=steps;i++){
    const k=i/steps,a=bez(p,q,r,k),b=bez(p,q,r,Math.min(1,k+.01)),c=bez(p,q,r,Math.max(0,k-.01)),l=Math.hypot(b[0]-c[0],b[1]-c[1])||1,nx=-(b[1]-c[1])/l,ny=(b[0]-c[0])/l;
    let j=0;while(j<ws.length-2&&k>ws[j+1][0])j++;const t=Math.min(1,(k-ws[j][0])/(ws[j+1][0]-ws[j][0])),e=t*t*(3-2*t),w=lerp(ws[j][1],ws[j+1][1],e);
    mid.push({x:a[0],y:a[1],nx,ny,w});L.push([a[0]+nx*w,a[1]+ny*w]);R.push([a[0]-nx*w,a[1]-ny*w]);
  }
  const e=mid[steps],ang=Math.atan2(e.ny,e.nx),shape=new Path2D(),line=new Path2D(),from=Math.floor(steps*own);
  const cap=P=>P.ellipse(e.x,e.y,e.w,e.w*1.12,ang,0,Math.PI,true);
  L.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));cap(shape);R.reverse().forEach(([x,y])=>shape.lineTo(x,y));shape.closePath();
  L.slice(from).forEach(([x,y],i)=>i?line.lineTo(x,y):line.moveTo(x,y));cap(line);R.slice(0,steps+1-from).forEach(([x,y])=>line.lineTo(x,y));
  // the side away from the light: a strip along the right edge
  const right=(mid[0].nx>0?1:-1),dark=new Path2D();
  const lit=mid.slice(own>.3?from:0);lit.forEach((m,i)=>{const x=m.x+m.nx*right*m.w*1.1,y=m.y+m.ny*right*m.w*1.1;i?dark.lineTo(x,y):dark.moveTo(x,y)});
  dark.lineTo(e.x+(e.x-mid[steps-1].x)*3,e.y+(e.y-mid[steps-1].y)*3);
  lit.reverse().forEach((m,i)=>{const k=lerp(.2,.5,i/steps);dark.lineTo(m.x+m.nx*right*m.w*k,m.y+m.ny*right*m.w*k)});dark.closePath();
  return {shape,line,dark,mid,at:k=>mid[Math.round(k*steps)]};
}
const crease=(g,m,span,bow)=>{const ax=m.x-m.nx*m.w*span,ay=m.y-m.ny*m.w*span,bx=m.x+m.nx*m.w*span,by=m.y+m.ny*m.w*span,s=m.nx>0?1:-1;g.beginPath();g.moveTo(ax,ay);g.quadraticCurveTo(m.x+m.ny*bow*s,m.y-m.nx*bow*s,bx,by);g.stroke()};
let layer;
// tips: [{x,y,press,f,use}] for fingers 1 to 5; palm: {x,y} where the knuckle line sits; s: 1 right hand, -1 left
export function drawHand(out,{tips,palm,s,u,tone,color,bottom,top,numbers,dpr,W,fade=true}){
  layer||=document.createElement('canvas');
  const x0=Math.max(0,Math.floor(Math.min(palm.x-3*u,...tips.map(t=>t.x-u)))),x1=Math.min(W,Math.ceil(Math.max(palm.x+3*u,...tips.map(t=>t.x+u))+u)),y0=Math.floor(Math.min(...tips.map(t=>t.y))-u),wd=x1-x0,ht=bottom-y0;
  if(wd<2||ht<2)return;
  const pw=Math.ceil(wd*dpr),ph=Math.ceil(ht*dpr);if(layer.width<pw||layer.height<ph){layer.width=Math.max(pw,layer.width);layer.height=Math.max(ph,layer.height)}
  const g=layer.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,layer.width,layer.height);g.setTransform(dpr,0,0,dpr,-x0*dpr,-y0*dpr);g.lineJoin=g.lineCap='round';
  const T=SKINS[tone]||SKINS[0],P=(a,b)=>[palm.x+s*u*a,palm.y-u*b],lw=Math.max(1,Math.min(2.2,u*.065));
  const long=tips.slice(1).map(t=>{
    const [a,b,len,w0,w1,w2,w3]=F[t.f],p=P(a,b-.35),r=[t.x,t.y],d=Math.hypot(r[0]-p[0],r[1]-p[1])/u,fold=Math.max(0,Math.min(1,1-(d-.35)/len));
    // a folded finger looks shorter past its middle joint, and leans the way its knuckle points
    const q=[lerp(p[0],r[0],.42)+s*u*a*.1,lerp(p[1],r[1],.5)-u*.1],j1=lerp(.5,.62,fold+t.press*.12),j2=lerp(.76,.84,fold+t.press*.2);
    return {t,j1,j2,...limb(p,q,r,[[0,w0*u],[j1-.2,w1*.96*u],[j1,w1*u*1.03],[(j1+j2)/2,w2*u*.99],[j2,w2*u*1.02],[1,w3*u]])};
  });
  // the thumb is its own shape: shorter, thicker, set low on the side of the hand and hooked back toward the fingers
  const th=tips[0],tp=P(-.98,-2.1),tr=[th.x,th.y],away=s*(P(-1.36,0)[0]-th.x)/u,under=away<-.1,out1=under?.12:Math.max(.18,.62-away*.16);
  const thumb={t:th,j1:.5,j2:.76,...limb(tp,[lerp(tp[0],tr[0],.7)-s*u*out1,lerp(tp[1],tr[1],.5)],tr,[[0,u*.74],[.28,u*.6],[.5,u*.52],[.64,u*.43],[.78,u*.5],[.9,u*.47],[1,u*.37]],.5)};
  const back=new Path2D(),B=(...a)=>back.bezierCurveTo(...P(a[0],a[1]),...P(a[2],a[3]),...P(a[4],a[5]));
  back.moveTo(...P(-1.8,-.35));B(-1.75,.05,-1.5,.12,-1.2,.0);B(-.6,.3,.3,.35,.9,.02);B(1.3,-.1,1.62,-.25,1.74,-.55);
  B(1.86,-1.3,1.78,-2.1,1.5,-2.9);B(1.32,-3.5,1.26,-4.2,1.26,-5.4);back.lineTo(...P(-1.1,-5.4));B(-1.12,-4,-1.35,-3.4,-1.62,-2.7);B(-1.98,-1.9,-1.92,-1,-1.8,-.35);back.closePath();
  const parts=[back,...long.map(l=>l.shape)],shade=l=>{
    g.save();g.clip(l.shape);
    g.fillStyle=T.tip;const m=l.at(Math.min(1,l.j2-.02)),e=l.at(1);g.beginPath();const bow=m.w*.5,sg=m.nx>0?1:-1;
    g.moveTo(m.x-m.nx*m.w*1.3,m.y-m.ny*m.w*1.3);g.quadraticCurveTo(m.x+m.ny*bow*sg,m.y-m.nx*bow*sg,m.x+m.nx*m.w*1.3,m.y+m.ny*m.w*1.3);const ox=(e.x-m.x)*2.4,oy=(e.y-m.y)*2.4;g.lineTo(m.x+m.nx*m.w*1.6+ox,m.y+m.ny*m.w*1.6+oy);g.lineTo(m.x-m.nx*m.w*1.6+ox,m.y-m.ny*m.w*1.6+oy);g.fill();
    g.fillStyle=T.shade;g.globalAlpha=.8;g.fill(l.dark);g.globalAlpha=1;g.restore();
  };
  const detail=l=>{
    g.strokeStyle=INK;g.lineWidth=lw*1.15;g.stroke(l.line);
    g.lineWidth=lw*.7;g.globalAlpha=.62;const a=l.at(l.j1),b=l.at(l.j2);crease(g,a,.62,l.t.f===1?u*.1:u*.16);if(l.t.f>1&&u>15){const c=l.at(Math.max(0,l.j1-.06));crease(g,c,.38,u*.12)}crease(g,b,.6,u*.13);
    // nail
    const e=l.at(1),k=l.at(1-1/16),dx=e.x-k.x,dy=e.y-k.y,n=Math.hypot(dx,dy)||1,an=Math.atan2(dy,dx)+Math.PI/2;
    const tb=l.t.f===1,ox=tb?-s*e.w*.34:0;g.globalAlpha=1;g.beginPath();g.ellipse(e.x+dx/n*e.w*.28+ox,e.y+dy/n*e.w*.28+(tb?e.w*.1:0),e.w*(tb?.5:.52),e.w*(tb?.82:.68),an+(tb?-s*.12:0),0,7);g.fillStyle=l.t.use?color:'rgba(255,248,240,.5)';g.fill();g.globalAlpha=.75;g.stroke();g.globalAlpha=1;
  };
  g.strokeStyle=INK;g.lineWidth=lw*2.3;
  if(under){g.stroke(thumb.shape);g.fillStyle=T.skin;g.fill(thumb.shape);shade(thumb);detail(thumb)}
  g.lineWidth=lw*2.3;for(const p of under?parts:[...parts,thumb.shape])g.stroke(p);
  g.fillStyle=T.skin;for(const p of parts)g.fill(p);
  // back of the hand: shade down the right edge
  g.save();g.clip(back);g.fillStyle=T.shade;g.globalAlpha=.8;g.beginPath();const E=palm.x+(s>0?1.42:1.5)*u;g.moveTo(E+u*.2,palm.y-u);g.quadraticCurveTo(E-u*.2,palm.y+u*1.4,E-u*.42,palm.y+u*5.4);g.lineTo(palm.x+u*3,palm.y+u*5.4);g.lineTo(palm.x+u*3,palm.y-u);g.fill();g.restore();
  if(!under){g.fillStyle=T.skin;g.fill(thumb.shape);shade(thumb);detail(thumb)}
  for(const l of long){g.fillStyle=T.skin;g.fill(l.shape);shade(l)}
  for(const l of long)detail(l);
  // blend the finger roots into the hand, then mark the knuckles
  g.lineWidth=lw*.75;g.strokeStyle=INK;
  for(const l of long){const m=l.at(.12);g.globalAlpha=.5;crease(g,{...m,x:m.x,y:m.y},.42,u*.13);}
  g.globalAlpha=1;
  if(numbers&&u>13)for(const l of [thumb,...long]){
    const m=l.at((l.j1+l.j2)/2),z=u*(l.t.f===1?.33:.28);g.font=`800 ${z*1.6}px "Shantell Sans",sans-serif`;g.textAlign='center';g.textBaseline='middle';
    if(l.t.use){g.fillStyle=color;g.strokeStyle=INK;g.lineWidth=lw*.8;g.beginPath();g.arc(m.x,m.y,z*1.12,0,7);g.fill();g.stroke()}
    g.globalAlpha=l.t.use?1:.55;g.fillStyle=INK;g.fillText(l.t.f,m.x,m.y+z*.1);g.globalAlpha=1;g.textBaseline='alphabetic';
  }
  // fade out at the wrist
  const fy=Math.max(palm.y+u*.2,bottom-u*1.1),f=g.createLinearGradient(0,fy,0,Math.max(fy+u*.8,bottom));f.addColorStop(0,'rgba(0,0,0,0)');f.addColorStop(1,'#000');g.globalCompositeOperation='destination-out';g.fillStyle=f;if(fade)g.fillRect(x0,fy,wd,ht);g.globalCompositeOperation='source-over';
  // shadow on the keys, then the hand
  out.save();out.beginPath();out.rect(0,top,W,bottom-top);out.clip();out.globalAlpha=.3;out.translate(u*.42,u*.12);out.fillStyle='#000';for(const p of [...parts,thumb.shape])out.fill(p);out.restore();
  out.drawImage(layer,0,0,pw,ph,x0,y0,pw/dpr,ph/dpr);
}
