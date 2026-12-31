import {STARTERS} from './songs.js';
import {Stage,HAND,noteName} from './stage.js';
import {Detector} from './listen.js';
import {audio,play,hush,session,samplesReady,mute,state} from './audio.js';
import {sound} from './media.js';
import {sky} from './sky.js';
import * as store from './store.js';
import {LEVELS,clean,splitHands,atLevel,addFingers,lessonSteps} from './arrange.js';

const $=id=>document.getElementById(id),show=id=>{for(const m of document.querySelectorAll('.screen'))m.hidden=m.id!==id};
const copy=ns=>ns.map(n=>({...n,o:n}));
let songs=[],song=null;

// ---- small helpers ----
function ask(title,text,buttons,stars){ // resolves with the index of the button pressed
  const d=$('ask');if(d.open)d.close();
  d.querySelector('h2').textContent=title;d.querySelector('p').textContent=text;
  const s=d.querySelector('.stars');s.hidden=stars===undefined;s.innerHTML=[1,2,3].map(i=>`<i class="${i<=stars?'':'off'}">★</i>`).join('');s.ariaLabel=`${stars} of 3 stars`;
  return new Promise(done=>{
    const end=i=>{d.oncancel=null;d.close();done(i)};
    d.querySelector('.row').replaceChildren(...buttons.map((b,i)=>{const e=document.createElement('button');e.textContent=b;e.onclick=()=>end(i);return e}));
    d.oncancel=e=>{e.preventDefault();end(buttons.length-1)};d.showModal();
  });
}
let lock;const awake=async on=>{try{if(on)lock||=await navigator.wakeLock?.request('screen');else{await lock?.release();lock=null}}catch{lock=null}};
function sketch(cv,notes,secs=16){ // a song's own notes, drawn as its picture
  const r=cv.getBoundingClientRect(),d=Math.min(2,devicePixelRatio);if(!r.width||!notes.length)return;cv.width=r.width*d;cv.height=r.height*d;
  secs=Math.min(secs,notes.at(-1).t+notes.at(-1).d-notes[0].t);
  const g=cv.getContext('2d'),t0=notes[0].t,ns=notes.filter(n=>n.t<t0+secs),ps=ns.map(n=>n.p),lo=Math.min(...ps)-2,hi=Math.max(...ps)+2,W=cv.width,H=cv.height*(cv.id==='cover'?1:.66);
  g.globalCompositeOperation='lighter';
  for(const n of ns){const x=(n.t-t0)/secs*W,y=(1-(n.p-lo)/(hi-lo))*(H-14*d)+5*d,w=Math.max(6*d,n.d/secs*W-2*d),C=HAND[n.h??1];g.fillStyle=`rgba(${C.rgb},.16)`;g.beginPath();g.roundRect(x-5*d,y-5*d,w+10*d,16*d,8*d);g.fill();g.fillStyle=C.c;g.beginPath();g.roundRect(x,y,w,6*d,3*d);g.fill()}
}
const minutes=s=>s<60?`${Math.round(s)} seconds`:`${Math.floor(s/60)} min ${Math.round(s%60)} s`;

// ---- home ----
const toy=new Stage($('toy'),{keysOnly:true,onKey:p=>{audio();play(p,.7,1);toy.flash.set(p,{at:performance.now(),rgb:HAND[p%2].rgb});toy.fog(toy.x(p),toy.top+6,HAND[p%2].rgb,14)}});
const toyRange=()=>{toy.lo=60;toy.hi=innerWidth>innerHeight?88:72;toy.layout()};addEventListener('resize',toyRange);
async function home(){
  lesson.stop();song=null;show('home');toyRange();toy.size();toy.start();
  const saved=await store.all(),ids=new Set(saved.map(s=>s.id));
  songs=[...saved.filter(s=>!s.starter).sort((a,b)=>b.added-a.added),...STARTERS.map(s=>ids.has(s.id)?saved.find(x=>x.id===s.id):structuredClone(s))];
  $('songs').replaceChildren(...songs.map(s=>{
    const b=document.createElement('button'),c=document.createElement('canvas'),d=document.createElement('div'),t=document.createElement('b'),k=document.createElement('span'),n=Object.values(s.stars||{}).reduce((a,x)=>a+x,0);
    b.className='card';t.textContent=s.title;k.textContent=n?`★ ${n}`:s.by||'New';d.append(t,k);b.append(c,d);b.onclick=()=>open(s);return b;
  }));
  document.querySelectorAll('.card canvas').forEach((c,i)=>sketch(c,songs[i].notes));
}

// ---- song page ----
const key=id=>`${song.level??0}:${id}`;
function open(s){
  if(!s.starter&&s.arr!==2){s.notes=splitHands(s.notes.map(({h,x,...n})=>n));s.arr=2;store.save(s)}
  song=s;show('song');toy.stop();$('song').scrollTop=0;$('name').value=s.title;
  $('del').hidden=!!s.starter;sketch($('cover'),s.notes,30);drawSong();
}
function drawSong(){
  const full=song.notes,lv=song.level??0,steps=lessonSteps(addFingers(atLevel(copy(full),lv))),n=full.at(-1);
  $('facts').textContent=`${full.length} notes, ${minutes(n.t+n.d)}`;
  $('levels').replaceChildren(...LEVELS.map((l,i)=>{const b=document.createElement('button');b.textContent=l;b.ariaPressed=String(i===lv);b.onclick=()=>{song.level=i;store.save(song);drawSong()};return b}));
  const begun=steps.some(s=>song.stars?.[key(s.id)]),next=steps.findIndex(s=>!song.stars?.[key(s.id)]&&!(begun&&s.watch)),at=next<0?0:next;
  $('go').textContent=at===0?'Watch it first':next<0?'Play it again':`Continue: ${steps[at].title}`;$('go').onclick=()=>lesson.open(at);
  const rows=new Map();steps.forEach((s,i)=>{const k=s.watch?'Watch the hands':s.whole?'Whole song':`Part ${s.part+1}`;(rows.get(k)||rows.set(k,[]).get(k)).push([s,i])});
  $('path').replaceChildren(...[...rows].map(([k,ss])=>{
    const li=document.createElement('li'),b=document.createElement('b');b.textContent=k;li.append(b);
    for(const [s,i] of ss){const e=document.createElement('button'),st=song.stars?.[key(s.id)];e.textContent=(s.watch?'Play':s.name)+(st&&!s.watch?' '+'★'.repeat(st):'');e.className=st?'done':i===at?'next':'';e.onclick=()=>lesson.open(i);li.append(e)}
    return li;
  }));
}
$('name').onchange=()=>{song.title=$('name').value.trim()||song.title;$('name').value=song.title;store.save(song)};
document.querySelector('#song .back').onclick=home;
$('del').onclick=async()=>{if(await ask('Delete this song?','It will be gone from this phone.',['Keep it','Delete'])===1){await store.remove(song.id);home()}};
$('share').onclick=async()=>{
  const {title,notes}=song,f=new File([JSON.stringify({keyfall:1,title,notes})],title.replace(/[^\w -]+/g,'').trim().slice(0,40)+'.keyfall.json',{type:'application/json'});
  try{
    const dl=window.claude&&await window.claude.use('downloads');   // when opened as a Claude artifact
    if(dl)await dl.save({filename:f.name,data:f});
    else if(navigator.canShare?.({files:[f]}))await navigator.share({files:[f],title});
    else{const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9e3)}
  }catch(e){if(e.name!=='AbortError')ask('Could not send it','Sending files is blocked in this browser.',['OK'])}
};

// ---- adding a song ----
$('pick').onclick=()=>{audio();$('file').click()};
$('file').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)add(f)};
$('reel').onclick=async()=>{audio();if(await ask('Use an Instagram Reel','1. Swipe down from the top right of your iPhone and tap the record button.\n2. Open the Reel, turn its sound on and let it play to the end.\n3. Stop the recording, come back here and pick it.\n\nInstagram does not let web apps open a Reel from its link. Its own Download button works too, but it can remove the music.',['Pick the recording','Close'])===0)$('file').click()};
let job=0,worker;
function readSong(o){ // files from friends are untrusted: keep only sane notes
  const ns=Array.isArray(o?.notes)?o.notes:[],num=x=>typeof x==='number'&&isFinite(x);
  return ns.filter(n=>n&&num(n.t)&&num(n.d)&&n.t>=0&&n.t<7200&&n.d>0&&n.d<60&&Number.isInteger(n.p)&&n.p>=21&&n.p<=108).slice(0,30000).map(n=>({t:n.t,d:n.d,p:n.p,v:num(n.v)?Math.min(1,Math.max(.1,n.v)):.7,...(n.h===0||n.h===1?{h:n.h}:{})}));
}
async function keep(title,raw){
  const notes=splitHands(clean(raw));if(notes.length<3)throw Error('quiet');
  const s={id:crypto.randomUUID?.()||String(Date.now()+Math.random()),title,notes,level:0,arr:2,stars:{},added:Date.now()};
  if(!await store.save(s))await ask('Heads up','This browser is not letting the app save, so this song will be gone when you close the page.',['OK']);
  return s;
}
async function decode(file){
  const mine=job;
  try{return await sound(file,k=>{if(job!==mine)throw Error('stopped');bar(k*.1)})}
  catch(e){
    if(e.message!=='format'||job!==mine)throw e;
    // the tap also gives the phone permission to play it
    if(await ask('One more way to try','The phone could not open this sound directly. It can play the video through once and listen along instead.',['Play it through','Cancel']))throw Error('stopped');
    return listenThrough(file);
  }
}
// The last resort: play the file through once and collect the sound.
function listenThrough(file){
  return new Promise((ok,no)=>{
    const v=document.createElement('video'),url=URL.createObjectURL(file),ctx=new AudioContext({sampleRate:44100}),bits=[],mine=job;v.playsInline=true;v.src=url;
    const src=ctx.createMediaElementSource(v),tap=ctx.createScriptProcessor(4096,2,1);
    tap.onaudioprocess=e=>{if(v.paused)return;const a=e.inputBuffer.getChannelData(0),b=e.inputBuffer.getChannelData(1);bits.push(a.map((x,i)=>(x+b[i])/2));if(job!==mine){end();no(Error('stopped'))}else bar(.0+v.currentTime/v.duration*.3)};
    const end=()=>{v.pause();if(ctx.state!=='closed')ctx.close();URL.revokeObjectURL(url)};
    src.connect(tap).connect(ctx.destination);v.onerror=()=>{end();no(Error('format'))};
    v.onended=()=>{end();const x=new Float32Array(bits.length*4096);bits.forEach((b,i)=>x.set(b,i*4096));ok(x)};
    ctx.resume();v.play().catch(()=>{end();no(Error('format'))});
    say('This one has to be played through once','Keep this screen open.');
  });
}
const say=(a,b)=>{$('cv-title').textContent=a;$('cv-text').textContent=b},bar=x=>$('cv-bar').style.width=Math.round(x*100)+'%';
let pour=0;
function drawWave(pcm){ // the real sound, drifting down and turning into notes
  const cv=$('wave'),g=cv.getContext('2d'),r=cv.getBoundingClientRect(),W=cv.width=r.width*2,H=cv.height=r.height*2,N=48,M=Math.max(N,Math.ceil(pcm.length/5000)),peaks=new Float32Array(M),hop=pcm.length/M;
  for(let i=0;i<M;i++)for(let j=i*hop|0;j<(i+1)*hop&&j<pcm.length;j+=7)peaks[i]=Math.max(peaks[i],Math.abs(pcm[j]));
  const top=peaks.reduce((a,b)=>Math.max(a,b),.01);cancelAnimationFrame(pour);
  const f=ts=>{pour=requestAnimationFrame(f);g.clearRect(0,0,W,H);const o=ts/160,w=W/N;
    for(let i=0;i<N;i++){const p=peaks[(Math.floor(o)+i)%M]/top,x=(i-o%1)*w,h=Math.max(w*.6,p*H*.55),k=(ts/1500+i*.37)%1;g.globalAlpha=.9;g.fillStyle=i%3?'#4fe6cc':'#ff86bd';g.beginPath();g.roundRect(x,H*.3-h/2,w*.6,h,w*.3);g.fill();
      if(p>.25){g.globalAlpha=(1-k)*.85;g.fillStyle='#ffcd6e';g.beginPath();g.roundRect(x,H*(.42+k*.55),w*.6,w*(.8+p*1.6),w*.3);g.fill()}}
    g.globalAlpha=1};pour=requestAnimationFrame(f);
}
async function add(file){
  const mine=++job;toy.stop();
  try{
    if(/json$/i.test(file.type)||/\.json$/i.test(file.name)){let o;try{o=JSON.parse(await file.text())}catch{throw Error('format')}return open(await keep(String(o?.title||'Shared song').slice(0,60),readSong(o)))}
    show('convert');bar(0);say('Opening your sound','');awake(true);
    const pcm=await decode(file);if(job!==mine)return;
    if(pcm.length<44100)throw Error('quiet');
    drawWave(pcm);
    const secs=pcm.length/44100;let began=0;
    worker||=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
    const raw=await new Promise((ok,no)=>{
      worker.onerror=e=>{worker=null;no(Error(e.message||'worker'))};
      worker.onmessage=({data:m})=>{
        if(m.error)return no(Error(m.error));if(m.notes)return ok(m.notes);
        if(m.stage==='load'){say('Getting the note finder ready',`${Math.round(m.done*27)} of 27 MB. This download only happens the first time.`);bar(m.done*.15)}
        else{began||=Date.now();const left=m.done>.05?(Date.now()-began)/m.done*(1-m.done)/1000:0;
          say('Finding every note',left>3?`About ${minutes(left)} left. Keep this screen open.`:`Listening closely to ${minutes(secs)} of sound. Keep this screen open.`);bar(.15+m.done*.85)}
      };
      worker.postMessage(pcm,[pcm.buffer]);
    });
    if(job!==mine)return;
    open(await keep(file.name?.replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ').slice(0,60)||'My recording',raw));
    ask('Your song is ready',`Found ${song.notes.length} notes. Watch it once. If a note sounds wrong, pause and tap it to fix it.`,['Got it']);
  }catch(e){
    if(job!==mine)return;home();if(e.message==='stopped')return;
    const why={quiet:'No clear piano notes in there. Try a louder clip where the piano stands out.',none:'This video was saved without any sound, so there is nothing to turn into notes. Screen recordings only keep the sound if it was playing out loud on the phone. Play the video near your phone and use the record button instead.',silent:'This video has a sound track, but it is completely silent. Play the video near your phone and use the record button instead.',cloud:'The phone could not open this file. If it is still in iCloud, open it in Photos once so it downloads, then add it again.',format:'The phone could not read the sound in this file. Screen record the video while it plays, then add that recording.'}[e.message];
    ask('That did not work',why||(/download/.test(e.message)?`${e.message}. Check your connection and try again.`:'')||`The converter stopped (${e.message}). Close other apps and try a shorter clip.`,['OK']);
  }finally{if(job===mine){cancelAnimationFrame(pour);awake(false)}}
}
$('cv-stop').onclick=()=>{job++;worker?.terminate();worker=null;cancelAnimationFrame(pour);awake(false);home()};

// ---- microphone ----
const MIC={audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}};
async function openMic(){
  session('play-and-record');
  try{return await navigator.mediaDevices.getUserMedia(MIC)}
  catch(e){session('playback');await ask('The microphone is off',e.name==='NotFoundError'?'No microphone was found.':'Allow the microphone for this page in your browser settings, then try again. Until then you can play on the screen keys.',['OK']);return null}
}
$('record').onclick=async()=>{
  audio();const st=await openMic();if(!st)return;
  const rec=new MediaRecorder(st),bits=[];rec.ondataavailable=e=>bits.push(e.data);
  const done=new Promise(r=>rec.onstop=r);rec.start(1000);awake(true);
  const go=await ask('Recording','Play the song near your phone. Tap Done when it ends.',['Done','Cancel']);
  rec.stop();await done;st.getTracks().forEach(t=>t.stop());session('playback');awake(false);
  if(go===0){const b=new Blob(bits,{type:rec.mimeType});b.name='My recording';add(b)}
};

// ---- lesson ----
const lesson={
  async open(i){
    audio();show('lesson');toy.stop();stage.size();awake(true);
    this.full=addFingers(copy(song.notes));this.easy=addFingers(atLevel(copy(song.notes),song.level??0));
    this.steps=lessonSteps(this.easy);this.i=Math.min(i,this.steps.length-1);
    $('say').textContent='Getting the piano ready';$('what').textContent=song.title;await samplesReady();
    if($('lesson').hidden)return;
    const s=this.steps[this.i];
    if(!s.watch&&!this.asked&&!this.tour){this.asked=true;this.useMic=await ask('How will you play?','With a real piano or keyboard, rest your phone on the stand so it can hear you.',['On my piano','On the screen'])===0}
    this.play();
  },
  async play(){
    const s=this.steps[this.i];this.miss=0;this.s=s;
    if(!s.watch&&this.useMic&&!this.stream)await this.listen();
    if(s.watch)this.deaf();
    if($('lesson').hidden)return;
    stage.load(s.watch?this.full:this.easy,s,!!this.stream);stage.start();stage.picked=null;$('fix').hidden=true;
    $('what').textContent=s.title||'Watch and listen';$('prog').style.width='0';$('mic').hidden=!!s.watch;this.face();this.coach();
  },
  face(){
    $('pp').setAttribute('d',stage.playing?'M8 5v14M16 5v14':'M8 5l11 7-11 7z');$('pause').ariaLabel=stage.playing?'Pause':'Play';
    $('speed').textContent={.5:'½×',.6:'Slow',.75:'¾×',1:'1×'}[stage.speed];$('mic').classList.toggle('on',!!this.stream);
  },
  coach(){
    if(performance.now()<this.hold)return;let t;document.querySelector('.coach').classList.remove('no');
    if(!stage.playing)t=this.s.watch?'Tap any falling note to fix it':'Paused';
    else if(this.s.watch)t=stage.byHand[0].length&&stage.byHand[1].length?'Green is the right hand, pink is the left':'Watch which finger presses each key';
    else if(stage.waiting){
      const ns=stage.steps[stage.i].notes.filter(n=>!n.state).sort((a,b)=>a.p-b.p),names=ns.map(n=>noteName(n.p));
      t=ns.length===1&&ns[0].f?`Press ${names[0]} with ${ns[0].h?'right':'left'} ${ns[0].f===1?'thumb':'finger '+ns[0].f}`:`Press ${names.slice(0,-1).join(', ')} and ${names.at(-1)} together`;
    }else t='Get ready';
    if($('say').textContent!==t)$('say').textContent=t;
  },
  wrong(p,want){
    this.miss++;this.hold=performance.now()+1300;$('say').textContent=`That was ${noteName(p)}. Find the glowing ${noteName(want.find(n=>!n.state)?.p??want[0].p)}`;
    const c=document.querySelector('.coach');c.classList.remove('no');void c.offsetWidth;c.classList.add('no');
  },
  async end(){
    const s=this.s,stars=this.miss<=1?3:this.miss<=4?2:1,last=this.i===this.steps.length-1;
    if(this.tour)return this.tour();
    const k=key(s.id);song.stars={...song.stars,[k]:Math.max(stars,song.stars?.[k]||0)};store.save(song);
    if(s.watch){const a=await ask('Your turn','Now learn it in small parts. The notes stop and wait until you press the right key.',['Start','Watch again','Leave']);return a===0?this.next():a===1?this.play():this.leave()}
    // after the whole song, point at the part that went worst
    const weak=s.whole&&stage.weak?.size?[...stage.weak].sort((a,b)=>b[1]-a[1])[0]:null,wi=weak?this.steps.findLastIndex(x=>x.part===weak[0]):-1;
    const buttons=[last?'Finish':'Next',...(wi>0?[`Practise part ${weak[0]+1}`]:[]),'Again','Leave'];
    const a=await ask(last?'You can play it!':stars===3?'Beautiful':stars===2?'Nicely done':'You got through it',this.miss?`${this.miss} wrong ${this.miss===1?'key':'keys'}. ${stars<3?'One more go will make it stick.':''}`:'Every key was right.',buttons,stars);
    const b=buttons[a];if(b==='Next')this.next();else if(b==='Again')this.play();else if(b.startsWith('Practise')){this.i=wi;this.play()}else this.leave();
  },
  next(){this.i=Math.min(this.i+1,this.steps.length-1);return this.asked||this.tour?this.play():this.open(this.i)},
  leave(){this.stop();song.id==='tutorial'?home():open(song)},
  stop(){stage.stop();this.deaf();awake(false);hush();this.tour=null},
  async listen(){
    const st=await openMic();if(!st){this.useMic=false;return}
    const ctx=audio();this.stream=st;this.src=ctx.createMediaStreamSource(st);this.an=ctx.createAnalyser();this.an.fftSize=16384;this.src.connect(this.an);
    this.det=new Detector(ctx.sampleRate);this.buf=new Float32Array(16384);
    st.getAudioTracks()[0].onended=()=>{this.deaf();this.face()};
  },
  deaf(){if(!this.stream)return;this.src.disconnect();this.stream.getTracks().forEach(t=>t.stop());this.stream=null;session('playback')},
  hear(){
    if(!this.stream||!stage.playing)return;const want=stage.want();
    this.an.getFloatTimeDomainData(this.buf);
    const r=this.det.push(this.buf,performance.now(),want?.length?want:[60]);
    $('level').style.height=Math.min(100,Math.sqrt(this.det.level)*220)+'%';
    if(!want?.length)return this.det.hits.clear();
    if(r.ok)for(const p of want)stage.hit(p);else if(r.wrong)stage.hit(r.wrong);
  }
};
const stage=new Stage($('stage'),{
  onKey(p){audio();if(!lesson.stream)play(p,.75,1);const r=stage.hit(p);if(r===null)stage.flash.set(p,{at:performance.now(),rgb:'190,220,255'})},
  onHit(i,n){$('prog').style.width=i/n*100+'%'},
  onWrong(p,want){lesson.wrong(p,want);if(lesson.s.whole){const x=lesson.steps.find(s=>s.part!==undefined&&want[0].t>=s.from-.001&&want[0].t<s.to-.001);if(x){stage.weak||=new Map();stage.weak.set(x.part,(stage.weak.get(x.part)||0)+1)}}},
  onEnd(){lesson.end()},
  onPick(n){if(stage.playing||!lesson.s.watch||!n)return;stage.picked=n;play(n.p,.7,1);$('fix').hidden=false;$('fixname').textContent=noteName(n.p)}
});
setInterval(()=>{if(!$('lesson').hidden&&stage.raf&&lesson.s){lesson.coach();if(lesson.s.watch)$('prog').style.width=Math.max(0,Math.min(1,stage.now/stage.finish))*100+'%'}},120);
(function ear(){requestAnimationFrame(ear);lesson.hear()})();
function pause(on=stage.playing){stage.playing=!on;if(on)hush();else{stage.picked=null;$('fix').hidden=true}lesson.hold=0;lesson.face();lesson.coach()}
$('pause').onclick=()=>{audio();pause()};
$('quit').onclick=()=>lesson.leave();
$('speed').onclick=()=>{const a=[.5,.75,1];stage.speed=a[(a.findIndex(x=>x>=stage.speed)+(a.includes(stage.speed)?1:0))%3];lesson.face()};
$('mic').onclick=async()=>{lesson.asked=true;if(lesson.stream){lesson.useMic=false;lesson.deaf()}else{lesson.useMic=true;await lesson.listen()}stage.mute=!!lesson.stream;lesson.face()};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!$('lesson').hidden&&stage.playing)pause(true);if(!document.hidden&&!$('lesson').hidden){lock=null;awake(true)}});

// fixing notes while the song is paused
let undo=[];
$('fix').onclick=e=>{
  const k=e.target.dataset.fix,n=stage.picked;if(!k||k!=='undo'&&!n)return;
  if(k==='undo'){if(!undo.length)return;song.notes=undo.pop()}
  else{
    undo=[...undo.slice(-30),song.notes];const p=n.p+ +k;if(k!=='x'&&(p<21||p>108))return undo.pop();
    if(k==='x'&&song.notes.length<=3)return undo.pop();
    song.notes=k==='x'?song.notes.filter(x=>x!==n.o):song.notes.map(x=>x===n.o?{...x,p}:x);if(k!=='x')play(p,.7,1);
  }
  if(!song.starter)song.notes=splitHands(song.notes.map(({h,x,...n})=>n));
  store.save(song);const now=stage.now,t=n?.t,want=k==='x'||k==='undo'?null:n.p+ +k;
  lesson.full=addFingers(copy(song.notes));lesson.easy=addFingers(atLevel(copy(song.notes),song.level??0));lesson.steps=lessonSteps(lesson.easy);
  stage.load(lesson.full,lesson.s);stage.seek(now);stage.playing=false;
  stage.picked=want===null?null:stage.notes.find(x=>x.p===want&&x.t===t)||null;$('fixname').textContent=stage.picked?noteName(want):'Fixed';
};

// ---- settings ----
const quiet=on=>{store.pref('mute',on?'1':'');mute(on);for(const e of document.querySelectorAll('[data-sound]')){e.setAttribute('aria-pressed',String(!on));e.textContent=on?'Off':'On'}};
mute(store.pref('mute')==='1');
for(const b of document.querySelectorAll('.gear'))b.onclick=()=>{if(!$('lesson').hidden&&stage.playing)pause(true);quiet(store.pref('mute')==='1');$('test-say').textContent='You can hear the piano even when your iPhone is on silent. Use the volume buttons if it is quiet.';$('settings').showModal()};
document.querySelector('[data-sound]').onclick=()=>quiet(store.pref('mute')!=='1');
$('test').onclick=async()=>{quiet(false);await samplesReady();[60,64,67,72].forEach((p,i)=>setTimeout(()=>play(p,.8,1.4),i*160));setTimeout(()=>{$('test-say').textContent=state()==='running'?'Playing now. If you hear nothing, turn the volume up and check that Bluetooth headphones are not connected.':'The phone is holding the sound back. Close the app, open it again and tap Test sound.'},700)};
$('settings-close').onclick=()=>$('settings').close();

// ---- first visit ----
const TOUR={id:'tutorial',title:'Quick tour',level:0,notes:[60,62,64,62,60].map((p,i)=>({t:i*.8,d:.7,p,v:.7,h:1}))};
async function tour(){
  if(await ask('Welcome to Keyfall','Save or screen record a video you like, then add it here. The app listens to it and turns it into falling notes.',['Show me how','Skip'])===1)return store.pref('seen','1');
  store.pref('seen','1');song=structuredClone(TOUR);
  lesson.tour=async()=>{
    const a=await ask('Your turn','The notes fall, then stop and wait for you. Tap the glowing key. It will not move on until you get it right.',['Try it','Leave']);if(a)return lesson.leave();
    lesson.tour=async()=>{lesson.tour=null;await ask('That is how it works','Play on the screen, or on a real piano while your phone listens. Start with a song below, or add your own.',['Let me in']);lesson.leave()};
    lesson.i=1;lesson.play();
  };
  lesson.open(0);
}
$('help').onclick=tour;
sky($('sky'));
home().then(()=>{if(!store.pref('seen'))tour()});
if(new URLSearchParams(location.search).has('test'))window.kf={stage,lesson,add,get song(){return song}};
