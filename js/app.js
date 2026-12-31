import {STARTERS} from './songs.js';
import {Stage,HAND,look,noteName} from './stage.js';
import {SKINS} from './hands.js';
import {Detector} from './listen.js';
import {audio,play,hush,session,samplesReady,mute,state} from './audio.js';
import {sound} from './media.js';
import * as store from './store.js';
import {readMidi} from './midi.js';
import {library} from './match.js';
import {LEVELS,clusters,clean,splitHands,atLevel,addFingers,lessonSteps} from './arrange.js';

const $=id=>document.getElementById(id),TABS=['home','songs','settings'],icon=(n,c='')=>`<svg class="i ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const show=id=>{
  for(const m of document.querySelectorAll('.screen'))m.hidden=m.id!==id;
  $('tabs').hidden=!TABS.includes(id);for(const b of $('tabs').children)b.setAttribute('aria-current',b.dataset.tab===id?'page':'false');
  document.querySelector('[name=theme-color]').content=id==='lesson'?'#121016':'#faf7f2';document.body.classList.toggle('night',id==='lesson');
};
const copy=ns=>ns.map(n=>({...n,o:n}));
let songs=[],song=null;

// ---- small helpers ----
function ask(title,text,buttons,stars){ // resolves with the index of the button pressed
  const d=$('ask');if(d.open)d.close();
  d.querySelector('h2').textContent=title;d.querySelector('p').textContent=text;
  const s=d.querySelector('.stars');s.hidden=stars===undefined;s.innerHTML=[1,2,3].map(i=>icon('star',i<=stars?'on':'')).join('');s.ariaLabel=`${stars} of 3 stars`;
  return new Promise(done=>{
    const end=i=>{d.oncancel=null;d.close();done(i)};
    d.querySelector('.row').replaceChildren(...buttons.map((b,i)=>{const e=document.createElement('button');e.textContent=b;e.className=i?'quiet':'main';e.onclick=()=>end(i);return e}));
    d.oncancel=e=>{e.preventDefault();end(buttons.length-1)};d.showModal();
  });
}
let lock;const awake=async on=>{try{if(on)lock||=await navigator.wakeLock?.request('screen');else{await lock?.release();lock=null}}catch{lock=null}};
function sketch(cv,notes,secs=14){ // a song's own notes, drawn as its picture
  const r=cv.getBoundingClientRect(),d=Math.min(3,devicePixelRatio);if(!r.width||!notes.length)return;cv.width=r.width*d;cv.height=r.height*d;
  const g=cv.getContext('2d'),t0=notes[0].t,wide=r.width>120;secs=wide?secs:Math.min(5,secs);secs=Math.min(secs,notes.at(-1).t+notes.at(-1).d-t0);
  const ns=notes.filter(n=>n.t<t0+secs),ps=ns.map(n=>n.p),lo=Math.min(...ps),hi=Math.max(...ps),W=cv.width,H=cv.height,m=(wide?16:8)*d,th=Math.min(H*.12,Math.max(4*d,(H-2*m)/(hi-lo+3)));
  g.fillStyle='#121016';g.fillRect(0,0,W,H);
  if(wide)for(let i=0;i<30;i++){g.globalAlpha=.6;g.fillStyle='#fff';g.beginPath();g.arc(i*.618034%1*W,(i*.754878+.1)%1*H,(i%7?.7:1.6)*d,0,7);g.fill()}g.globalAlpha=1;
  for(const n of ns){const x=m+(n.t-t0)/secs*(W-2*m),y=m+(1-(n.p-lo)/(hi-lo||1))*(H-2*m-th);g.fillStyle=HAND[n.h??1].c;g.fillRect(x,y,Math.max(3*d,Math.min(W-m-x,n.d/secs*(W-2*m)-d*1.5)),th)}
}
const minutes=s=>s<60?`${Math.round(s)} seconds`:`${Math.floor(s/60)} min ${Math.round(s%60)} s`;

// ---- home, songs ----
const hero=new Stage($('hero'),{onKey:p=>{audio();play(p,.7,1);hero.flash.set(p,{at:performance.now(),rgb:HAND[p<60?0:1].rgb})},onEnd:()=>heroPlay()});
let featured,place={};
function heroPlay(){ // the featured song, playing by itself without sound
  const ns=addFingers(copy(featured.notes)),from=ns[0].t,cut=ns.filter(n=>n.t<from+14);hero.load(cut,{watch:true,speed:.8,from,to:from+14});hero.mute=true;hero.start();
}
const ago=t=>{const d=Math.round((new Date().setHours(0,0,0,0)-new Date(t).setHours(0,0,0,0))/864e5);return Date.now()-t<36e5?'Just now':d<1?'Today':d<2?'Yesterday':d<7?new Date(t).toLocaleDateString('en',{weekday:'long'}):d<14?'Last week':d<31?'This month':new Date(t).toLocaleDateString('en',{month:'long'})};
// ---- learned parts come back after a day, then three, then seven ----
const DAY=864e5,today=()=>new Date().setHours(0,0,0,0),GAPS=[1,3,7];
const due=()=>songs.flatMap(s=>Object.entries(s.known||{}).filter(([,k])=>k.due<=today()).map(([k,v])=>({song:s,key:k,due:v.due}))).sort((a,b)=>a.due-b.due).slice(0,2);
function know(s,k,ok){ // a clean review moves on to a longer gap, a missed one comes back tomorrow
  const old=s.known?.[k],n=old?ok?old.n+1:old.n:0,v={n,due:!ok?today()+DAY:n<GAPS.length?today()+GAPS[n]*DAY:Infinity};s.known={...s.known,[k]:v};
}
const starCount=s=>Object.entries(s.stars||{}).filter(([k])=>k.startsWith(`${s.level??2}:`)).reduce((a,[,x])=>a+x,0);
function row(s){
  const b=document.createElement('button'),c=document.createElement('canvas'),d=document.createElement('span'),t=document.createElement('b'),k=document.createElement('small'),n=starCount(s);
  b.className='card song';t.textContent=s.title;k.textContent=s.by||`Added ${ago(s.added).toLowerCase().replace(/^(\w+day)$/,m=>/yesterday|today/.test(m)?m:m[0].toUpperCase()+m.slice(1))}`;d.append(t,k);b.append(c,d);
  const pill=document.createElement('span');pill.className='pill';pill.innerHTML=n?icon('star','on')+n:'Play';b.append(pill);b.onclick=()=>s.piece?.notes?take(s):open(s);return b;
}
function fill(id,list){$(id).replaceChildren(...list.map(row));$(id).querySelectorAll('canvas').forEach((c,i)=>sketch(c,list[i].notes))}
async function home(tab='home'){
  lesson.stop();if(song&&song.id!=='tutorial')store.pref('last',song.id);song=null;show(tab);
  const saved=await store.all(),ids=new Set(saved.map(s=>s.id));if(song)return;
  const mine=saved.filter(s=>!s.starter).sort((a,b)=>b.added-a.added),classics=STARTERS.map(s=>ids.has(s.id)?saved.find(x=>x.id===s.id):structuredClone(s));songs=[...mine,...classics];
  if(tab==='home'){
    const d=due();$('warm').hidden=!d.length;if(d.length){$('warm-sub').textContent=d.map(x=>`${x.song.title}, part ${parseInt(x.key.split(':')[1])+1}`).join(' and ')+', without help';$('warm-go').onclick=()=>lesson.review(d)}
    const last=store.pref('last');featured=songs.find(s=>s.id===last)||songs[0];const begun=starCount(featured)>0;
    $('feature-head').textContent=begun?'Keep going':featured.starter?'Start here':'Your latest';$('f-name').textContent=featured.title;$('f-sub').textContent=featured.by||`${featured.notes.length} notes`;$('f-go').onclick=()=>open(featured);
    hero.size();heroPlay();fill('recent',songs.filter(s=>s!==featured).slice(0,4));
  }else hero.stop();
  if(tab==='songs'){
    fill('mine',mine);fill('classics',classics);
    if(!mine.length){const c=document.createElement('div');c.className='card empty';c.innerHTML='<span><b>None yet</b><small>Add a video and it shows up here.</small></span><button class="main">Add</button>';c.lastChild.onclick=()=>$('pick').click();$('mine').append(c)}
  }
  $(tab).scrollTop=place[tab]||0;
}
for(const id of TABS)$(id).onscroll=()=>{if(!$(id).hidden)place[id]=$(id).scrollTop};
for(const b of $('tabs').children)b.onclick=()=>{if(b.dataset.tab===tabNow())place[b.dataset.tab]=0;history.replaceState(null,'','#'+b.dataset.tab);home(b.dataset.tab)};
// The address says which screen this is, so the phone's back swipe and a refresh both work.
const tabNow=()=>TABS.find(t=>location.hash==='#'+t)||'home';
const go=hash=>{if(location.hash!==hash)history.pushState({in:1},'',hash)};
const back=fallback=>history.state?.in?history.back():fallback();
async function route(){
  const [,id]=/^#song\/([^/]+)/.exec(location.hash)||[];
  if(id){lesson.stop();const s=songs.find(s=>s.id===id)||(await store.all()).find(s=>s.id===id)||STARTERS.find(s=>s.id===id);if(s)return open(songs.includes(s)||!s.starter?s:structuredClone(s))}
  return home(tabNow());
}
onpopstate=()=>{if($('ask').open)$('ask').querySelector('.row').lastChild.click();route()};

// ---- the library of real sheet music ----
async function look4(){
  const q=$('find').value.trim().toLowerCase();if(!q){$('found').replaceChildren();$('find-say').textContent='Real sheet music, note for note.';return}
  let lib;try{lib=await library()}catch{$('find-say').textContent='The library did not load. Check your connection.';return}
  if(q!==$('find').value.trim().toLowerCase())return;
  const flat=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''),words=flat(q).split(/\s+/),hits=lib.filter(p=>{const s=flat(p.title+' '+p.by);return words.every(w=>s.includes(w))});
  $('find-say').textContent=hits.length?`${hits.length} of ${lib.length} pieces${hits.length>25?', first 25 shown':''}.`:'Not in the library. Add a video or a MIDI file of it instead.';
  fill('found',hits.slice(0,25).map(p=>({title:p.title,by:p.by,notes:p.notes(),piece:p})));
}
let typing;$('find').oninput=()=>{clearTimeout(typing);typing=setTimeout(look4,220)};$('find').onfocus=()=>library().catch(()=>{});
async function take({piece:p,notes}){ // a library piece becomes one of your songs the first time you open it
  const had=songs.find(s=>s.piece===p.title+p.by+p.n);if(had)return open(had);
  const s=await keep(p.title.slice(0,60).replace(/\b(op\.|no\.|BWV|KV|K\.) (?=\d)/gi,'$1\u00a0'),notes,{by:p.by,credit:p.credit,src:p.src,piece:p.title+p.by+p.n});songs.push(s);open(s);
}

// ---- song page ----
const key=id=>`${song.level??2}:${id}`;
function open(s){
  if(!s.full){s.full=1;s.level=2} // songs from before the full left hand was the normal way
  if(!s.starter&&!s.by&&s.arr!==2){s.notes=splitHands(s.notes.map(({h,x,...n})=>n));s.arr=2;store.save(s)}
  const same=song===s;song=s;show('song');go('#song/'+s.id);hero.stop();if(!same)$('song').scrollTop=0;title(s.title);
  $('del').hidden=!!s.starter;sketch($('cover'),s.notes);drawSong();
}
const title=t=>{const e=$('name');e.value=t;e.style.height='auto';e.style.height=e.scrollHeight+'px'};
function drawSong(){
  const full=song.notes,lv=song.level??2,steps=lessonSteps(addFingers(atLevel(copy(full),lv))),n=full.at(-1);
  $('facts').textContent=`${song.by?song.by+', ':''}${full.length} notes, ${minutes(n.t+n.d)}`;$('level-say').textContent=['Just the tune, one note at a time.','The tune with only the main left-hand notes.','Every note of both hands, octaves too.'][lv];
  $('credit').replaceChildren();if(song.credit){const a=document.createElement('a');a.textContent=song.credit;if(/^https:\/\/github\.com\//.test(song.src))a.href=song.src;a.target='_blank';a.rel='noopener';$('credit').append('Sheet music: ',a,'. Changed to fit this app.')}
  $('levels').replaceChildren(...LEVELS.map((l,i)=>{const b=document.createElement('button');b.textContent=l;b.ariaPressed=String(i===lv);b.onclick=()=>{song.level=i;store.save(song);drawSong()};return b}));
  const begun=steps.some(s=>song.stars?.[key(s.id)]),next=steps.findIndex(s=>!song.stars?.[key(s.id)]&&!(begun&&s.watch)),at=next<0?0:next;
  $('go').textContent=at===0?'Watch':next<0?'Replay':'Play';$('go').onclick=()=>lesson.open(at);
  const where=s=>s.watch?'See it played':s.whole?'Whole song':`Part ${s.part+1}`,short={'Right hand':'Right','Left hand':'Left','Both hands':'Both','Full speed':'Full'};
  $('go-name').textContent=where(steps[at]);$('go-sub').textContent=at===0?'Hands and notes':steps[at].name;
  const rows=new Map();steps.forEach((s,i)=>{const k=where(s);(rows.get(k)||rows.set(k,[]).get(k)).push([s,i])});
  $('path').replaceChildren(...[...rows].map(([k,ss])=>{
    const li=document.createElement('div'),b=document.createElement('b'),box=document.createElement('div');li.className='card part';b.textContent=k;li.append(b,box);
    for(const [s,i] of ss){const e=document.createElement('button'),st=s.watch?0:song.stars?.[key(s.id)]||0;e.innerHTML=`${s.watch?'Watch':short[s.name]||s.name}${st?`<span>${icon('star','on').repeat(st)}</span>`:''}`;if(st)e.ariaLabel=`${s.name}, ${st} of 3 stars`;if(song.known?.[key(s.id)]){e.innerHTML+=icon('check');e.ariaLabel=`${s.name}, learned`}
      const before=steps[i-1],shut=s.whole&&before?.whole&&!song.clean?.[key(before.id)]&&!song.stars?.[key(s.id)];
      e.className=shut?'quiet shut':'quiet';e.onclick=async()=>{if(!shut)return lesson.open(i);const a=await ask(`${before.name} first?`,'Play it once without a wrong key, then go faster. That way your hands learn the right notes.',[`Play ${before.name.toLowerCase()}`,'Skip ahead','Close']);if(a<2)lesson.open(a?i:i-1)};box.append(e)}
    return li;
  }));
}
$('name').onfocus=()=>setTimeout(()=>$('name').select());onresize=()=>{if(song&&!$('song').hidden){title($('name').value);sketch($('cover'),song.notes)}};
$('name').oninput=()=>{const e=$('name');if(/\n/.test(e.value)){e.value=e.value.replace(/\n/g,'');e.blur()}title(e.value)};
$('name').onchange=()=>{song.title=$('name').value.trim()||song.title;title(song.title);store.save(song)};
document.querySelector('#song .back').onclick=()=>back(()=>{history.replaceState(null,'','#home');home()});
$('del').onclick=async()=>{if(await ask('Delete this song?','It will be gone from this phone.',['Keep','Delete'])===1){await store.remove(song.id);song=null;back(()=>{history.replaceState(null,'','#home');home()})}};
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
async function keep(title,raw,more={}){
  const notes=splitHands(clean(raw));if(notes.length<3)throw Error('quiet');
  const s={id:crypto.randomUUID?.()||String(Date.now()+Math.random()),title,notes,level:2,full:1,arr:2,stars:{},added:Date.now(),...more};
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
    return [await listenThrough(file)];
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
    say('Listening…','This one has to play through once. Keep this screen open.');
  });
}
const say=(a,b)=>{$('cv-title').textContent=a;$('cv-text').textContent=b},bar=x=>{const v=Math.round(x*100);$('cv-bar').style.width=v+'%';$('cv-bar').parentNode.setAttribute('aria-valuenow',v)};
let pour=0;
function drawWave(pcm){ // the real sound, drifting down and turning into notes
  const cv=$('wave'),g=cv.getContext('2d'),r=cv.getBoundingClientRect(),W=cv.width=r.width*2,H=cv.height=r.height*2,N=48,M=Math.max(N,Math.ceil(pcm.length/5000)),peaks=new Float32Array(M),hop=pcm.length/M;
  for(let i=0;i<M;i++)for(let j=i*hop|0;j<(i+1)*hop&&j<pcm.length;j+=7)peaks[i]=Math.max(peaks[i],Math.abs(pcm[j]));
  const top=peaks.reduce((a,b)=>Math.max(a,b),.01);cancelAnimationFrame(pour);
  const f=ts=>{pour=requestAnimationFrame(f);g.clearRect(0,0,W,H);const o=ts/160,w=W/N;
    for(let i=0;i<N;i++){const p=peaks[(Math.floor(o)+i)%M]/top,x=(i-o%1)*w,h=Math.max(w*.6,p*H*.55),k=(ts/1500+i*.37)%1;g.globalAlpha=.9;g.fillStyle=i%3?'#fbfaf6':'#46eaec';g.beginPath();g.rect(x,H*.36-h/2,w*.6,h);g.fill();
      if(p>.25){g.globalAlpha=(1-k)*.85;g.fillStyle='#ff8d63';g.beginPath();g.rect(x,H*(.46+k*.5),w*.6,w*(.8+p*1.6));g.fill()}}
    g.globalAlpha=1};pour=requestAnimationFrame(f);
}
const named=f=>f.name?.replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ').slice(0,60)||'My recording';
async function add(file){
  const mine=++job;hero.stop();
  try{
    if(/json$/i.test(file.type)||/\.json$/i.test(file.name)){let o;try{o=JSON.parse(await file.text())}catch{throw Error('format')}return open(await keep(String(o?.title||'Shared song').slice(0,60),readSong(o)))}
    if(/\.midi?$/i.test(file.name)||/midi/i.test(file.type)){let ns;try{ns=readMidi(await file.arrayBuffer())}catch{throw Error('midi')}return open(await keep(named(file),readSong({notes:ns})))}
    song=null;show('convert');const cw=$('wave');cw.getContext('2d').clearRect(0,0,cw.width,cw.height);bar(0);say('Opening…','');awake(true);
    const all=await decode(file),pcm=all[0];if(job!==mine)return;
    if(pcm.length<44100)throw Error('quiet');
    drawWave(pcm);
    const secs=pcm.length/44100;let began=0;
    worker||=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
    const {notes:raw,gaps,match,sound:tape}=await new Promise((ok,no)=>{
      worker.onerror=e=>{worker=null;no(Error(e.message||'worker'))};
      worker.onmessage=({data:m})=>{
        if(m.error)return no(Error(m.error));if(m.notes)return ok(m);
        if(m.stage==='load'){say('Getting ready…',`${Math.round(m.done*27)} of 27 MB. This only downloads once.`);bar(m.done*.15)}
        else if(m.stage==='name')say('Naming the song…','Comparing it with real sheet music.');
        else if(m.stage==='choose'){say('Finding the music…','This video has two sound tracks. Checking which one has the song.');bar(.15)}
        else{began||=Date.now();const left=m.done>.05?(Date.now()-began)/m.done*(1-m.done)/1000:0;
          say('Finding notes…',left>3?`About ${minutes(left)} left. Keep this screen open.`:`Listening closely to ${minutes(secs)} of sound. Keep this screen open.`);bar(.15+m.done*.85)}
      };
      worker.postMessage(all,[...new Set(all.map(x=>x.buffer))]);
    });
    if(job!==mine)return;
    // the listener names the song; the person decides, because an arrangement can differ from the print
    let real=null;if(match&&await ask(`Is it ${match.title}?`,`By ${match.by}. ${Math.round(match.fit*100)}% of what I heard is in its sheet music. I can use the real notes instead. That adds ${match.added} I could not hear and drops ${match.dropped} that are not in the music.`,['Use the real notes','Keep what you heard'])===0)real=match;if(job!==mine)return;
    const made=await keep(real?real.title.slice(0,60):named(file),real?real.notes:raw,real?{by:real.by,credit:real.credit,src:real.src}:{});
    if(tape&&await store.keepSound(made.id,tape)){made.tape=true;store.save(made)}
    if(job!==mine)return;open(made);if(real)return ask('The real notes are in',`${made.notes.length} notes, straight from the sheet music, at the speed of your recording.`,['Got it']);
    const hole=gaps.quiet+gaps.missed,bad=hole>Math.max(6,secs*.12);
    ask(bad?'Some parts are missing':'It’s ready',bad?(gaps.quiet>=gaps.missed?`The sound in this video cuts out for about ${minutes(gaps.quiet)}, so there is nothing to hear in those parts. A newer recording, or the Record button next to the playing song, will fill them in.`:`For about ${minutes(gaps.missed)} there is sound, but no clear piano. A recording where the piano is louder will work better.`):`Found ${song.notes.length} notes. I could not match it to sheet music, so these are the notes I heard. Watch it with Original on to compare. Pause to fix a note, or tap a key to add one.`,['Got it']);
  }catch(e){
    if(job!==mine)return;await route();if(e.message==='stopped')return;
    const why={quiet:'No clear piano notes in there. Try a louder clip where the piano stands out.',none:'This video was saved without any sound, so there is nothing to turn into notes. Screen recordings only keep the sound if it was playing out loud on the phone. Play the video near your phone and use the record button instead.',silent:'This video has a sound track, but it is completely silent. Play the video near your phone and use the record button instead.',cloud:'The phone could not open this file. If it is still in iCloud, open it in Photos once so it downloads, then add it again.',midi:'That MIDI file could not be read. It may be damaged.',format:'The phone could not read the sound in this file. Screen record the video while it plays, then add that recording.'}[e.message];
    ask('That didn’t work',why||(/download/.test(e.message)?`${e.message}. Check your connection and try again.`:'')||`The converter stopped (${e.message}). Close other apps and try a shorter clip.`,['OK']);
  }finally{if(job===mine){cancelAnimationFrame(pour);awake(false)}}
}
$('cv-stop').onclick=()=>{job++;worker?.terminate();worker=null;cancelAnimationFrame(pour);awake(false);route()};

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
  const go=await ask('Recording…','Play the song near your phone. Tap Done when it ends.',['Done','Cancel']);
  rec.stop();await done;st.getTracks().forEach(t=>t.stop());session('playback');awake(false);
  if(go===0){const b=new Blob(bits,{type:rec.mimeType});b.name='My recording';add(b)}
};

// ---- lesson ----
const tuned=()=>{try{return JSON.parse(store.pref('piano'))||{}}catch{return {}}}; // how single keys sound on the player's own piano
const clock={secs:0,...(()=>{try{const c=JSON.parse(store.pref('clock'));return c?.day===today()?c:{}}catch{return {}}})(),day:today(),save(){if(this.day!==today())Object.assign(this,{secs:0,told:0,breaks:0,day:today()});const {save,...c}=this;store.pref('clock',JSON.stringify(c))}};
const lesson={
  async open(i,again){
    this.spot=null;this.skipTune=false;if(!again)this.queue=null;
    audio();for(const x of ['fix','orig','skip'])$(x).hidden=true;show('lesson');if(!this.tour)go(`#song/${song.id}/play`);hero.stop();stage.size();awake(true);
    this.full=addFingers(copy(song.notes));this.easy=addFingers(atLevel(copy(song.notes),song.level??2));
    this.shown=new Set();this.steps=lessonSteps(this.easy);this.i=Math.min(i,this.steps.length-1);
    $('say').textContent='Tuning up…';$('what').textContent=song.title;await samplesReady();
    if($('lesson').hidden)return;
    if(this.queue){this.i=this.steps.findIndex(s=>key(s.id)===this.queue[0].key);if(this.i<0){delete song.known[this.queue[0].key];store.save(song);return this.leave()}}
    const s=this.steps[this.i];$('say').textContent=s.title||'Watch';
    if(!s.watch&&!this.asked&&!this.tour){this.asked=true;this.useMic=await ask('Where will you play?','On a real piano, rest your phone on the stand so it can hear you.',['My piano','This screen'])===0}
    this.play();
  },
  async play(){
    const s=this.s=this.spot||{...this.steps[this.i]};this.miss=this.hints=0;this.bad=new Map();
    if(s.part!==undefined&&!s.loop&&!this.tour)s.help=this.queue?3:song.help?.[key(s.id)]||0;
    if(!s.watch&&this.useMic&&!this.stream)await this.listen();
    if(s.watch)this.deaf();
    if(this.stream&&!s.tune&&!s.watch&&(s.whole||s.loop||this.queue||song.stars?.[key(s.id)]||this.shown.has(this.i))){ // an octave can only be told from one key once that key was heard alone
      const low=[...new Set(clusters(this.easy.filter(n=>!n.x&&(s.hand==null||n.h===s.hand)&&(s.from===undefined||n.t>=s.from-.001&&n.t<s.to-.001))).filter(c=>c.notes.length===2&&Math.abs(c.notes[0].p-c.notes[1].p)===12).map(c=>Math.min(c.notes[0].p,c.notes[1].p)))].filter(p=>!this.det.tuned[p]).slice(0,8);
      if(low.length&&!this.skipTune){
        if(await ask('Quick tune-up',`This part has octaves. Play ${low.length===1?'the lit key':`these ${low.length} lit keys`} one at a time, so I learn to tell one key from two on your piano.`,['Start','Skip'])===0){
          this.after=this.spot;this.spot={tune:low.sort((a,b)=>a-b),title:'Tune-up',hand:null,speed:1};return this.play()}
        this.skipTune=true;
      }
    }
    if($('lesson').hidden)return;
    const demo=this.demo=!s.watch&&!s.whole&&!s.loop&&!s.tune&&!this.queue&&!song.stars?.[key(s.id)]&&!this.shown.has(this.i)&&!this.tour;if(demo)this.shown.add(this.i);
    stage.load(s.tune?s.tune.map((p,i)=>({t:i,d:.8,p,v:.7,h:p<60?0:1,f:p<60?5:1})):this.easy,demo?{...s,watch:true,speed:.75}:s,!!this.stream);if(demo)stage.mute=false;stage.start();document.body.classList.remove('paused');stage.picked=null;$('fix').hidden=true;
    $('prog').style.width='0';$('mic').hidden=!!s.watch;$('skip').hidden=!demo;this.unclear=0;this.lost=new Set();
    $('orig').hidden=!song.tape||!(s.watch||demo);tape.stop();if(this.orig&&!$('orig').hidden)await tape.start();this.face();this.coach();
  },
  face(){
    $('pause').innerHTML=icon(stage.playing?'pause':'play');$('pause').ariaLabel=stage.playing?'Pause':'Play';
    $('orig').setAttribute('aria-pressed',String(tape.on));$('speed').textContent={.5:'½×',.6:'Slow',.75:'¾×',1:'1×'}[stage.speed];$('mic').classList.toggle('on',!!this.stream);
  },
  coach(){
    if($('ask').open){$('say').textContent='';return}
    const what=stage.kw<30&&innerWidth<innerHeight?'Turn sideways for bigger keys':(this.s.title||'Watch')+['',', no lights',', no letters',', no help'][this.demo?0:this.s.help||0];if($('what').textContent!==what)$('what').textContent=what;
    if(performance.now()<this.hold)return;let t;document.querySelector('.coach').classList.remove('no');
    if(!stage.playing)t=this.s.watch||this.demo?'Tap a note or a key':'Paused';
    else if(this.demo)t='Watch first';
    else if(this.s.watch)t=stage.byHand[0].length&&stage.byHand[1].length?'Blue is right, orange is left':'Watch the fingers';
    else if(!stage.show(2)&&stage.i<stage.steps.length)t=this.s.help>2?'Play it from memory':'Your turn';
    else if(stage.waiting){
      const ns=stage.steps[stage.i].notes.filter(n=>!n.state).sort((a,b)=>a.p-b.p),names=ns.map(n=>noteName(n.p));
      t=ns.length===1&&ns[0].f?`${names[0]}, ${ns[0].h?'right':'left'} ${ns[0].f===1?'thumb':'finger '+ns[0].f}`:`${names.join(' + ')} together`;
    }else t='Get ready';
    if($('say').textContent!==t)$('say').textContent=t;
  },
  wrong(p,want){
    this.miss++;this.slip();for(const n of want)if(!n.state)this.lost.add(noteName(n.p));this.hold=performance.now()+1300;$('say').textContent=`That was ${noteName(p)}. Find ${noteName(want.find(n=>!n.state)?.p??want[0].p)}`;
    const c=document.querySelector('.coach');c.classList.remove('no');void c.offsetWidth;c.classList.add('no');
  },
  slip(){this.bad.set(stage.i,(this.bad.get(stage.i)||0)+1)},
  // what went well, said plainly. The app hears notes, not fingers, so it only talks about notes and hands.
  praise(){
    const S=stage.steps,bad=[...this.bad.keys()],half=S.length/2;
    if(!bad.length)return this.s.help>2?'You played it all from memory.':`All ${S.length} right the first time.`;
    const hands=new Set(bad.flatMap(i=>S[i]?.notes.map(n=>n.h)||[])),both=stage.byHand[0].length&&stage.byHand[1].length;
    const good=both&&hands.size===1?`Your ${hands.has(0)?'right':'left'} hand was clean.`:S.length>5&&bad.every(i=>i<half)?'Every note in the second half was right.':S.length>5&&bad.every(i=>i>=half)?'Every note in the first half was right.':`${S.length-bad.length} of ${S.length} right the first time.`;
    return this.lost.size?`${good} Look out for ${[...this.lost].slice(0,3).join(', ')}.`:good;
  },
  // the notes around the worst miss, slowly, until they are clean three times in a row
  drill(){const S=stage.steps,[i]=[...this.bad].sort((a,b)=>b[1]-a[1])[0],a=Math.max(0,i-1),b=Math.min(S.length,i+2),s=this.steps[this.i];this.spot={...s,help:0,loop:true,title:'Tricky spot',speed:.5,from:S[a].t,to:S[b]?.t??s.to??1e9};this.run=this.tries=0;this.play()},
  async looped(clean){
    this.tries++;this.run=clean?this.run+1:0;
    if(this.run<3&&this.tries%8){await this.play();this.hold=performance.now()+1500;$('say').textContent=this.run?`${3-this.run} more like that`:'Slowly, once more';return}
    const done=this.run>2,a=await ask(done?'Three in a row':'Take a breath',done?'That spot is clean now. Play the whole part again.':'This one is tricky. Keep at it, or come back later.',done?['Play the part','Leave']:['Keep going','Play the part','Leave']);
    if(!done&&a===0){this.tries=0;return this.play()}
    if(a===(done?0:1)){this.spot=null;return this.play()}this.leave();
  },
  async review(q){ // the warm-up: one or two parts learned earlier, without help
    song=q[0].song;this.old=[song,song.level];song.level=parseInt(q[0].key);this.queue=q;await this.open(0,true);
  },
  async reviewed(clean){
    const [x,...rest]=this.queue;know(song,x.key,clean);if(!clean)song.help={...song.help,[x.key]:2};const [s,l]=this.old;s.level=l;this.old=null;store.save(s);
    const a=await ask(clean?'Still got it':'Good to know',clean?`${this.praise()} It will come back later to keep it fresh.`:`${this.praise()} It comes back tomorrow.`,rest.length?['Next one','Leave']:['Done']);
    if(rest.length&&a===0)return this.review(rest);this.queue=null;this.stop();history.replaceState(null,'','#home');home();
  },
  // short and often: a gentle stop after 12 minutes, a hand break every 20
  async rest(){
    const m=clock.secs/60;
    if(m>=12&&!clock.told){clock.told=1;clock.save();return await ask('Done for today?',`You practised for ${Math.round(m)} minutes. A little every day is plenty.`,['Done for today','Keep going'])===0}
    if(m>=20*((clock.breaks||0)+1)){clock.breaks=(clock.breaks||0)+1;clock.save();await ask('Shake out your hands','Let your arms hang loose for a moment.',['Ready'])}
    return false;
  },
  async end(){
    if(this.demo)return this.play();clock.save();
    if(this.s.tune){this.skipTune=true;this.spot=this.after;return this.play()}
    const clean=!this.miss&&!this.hints;if(this.s.loop)return this.looped(clean);if(this.queue)return this.reviewed(clean);
    const s=this.s,stars=!this.miss?3:this.miss<=3?2:1,last=this.i===this.steps.length-1;
    if(this.tour)return this.tour();
    const k=key(s.id);song.stars={...song.stars,[k]:Math.max(stars,song.stars?.[k]||0)};if(clean)song.clean={...song.clean,[k]:1};
    const h=s.help||0,learned=clean&&h>2;if(s.part!==undefined){song.help={...song.help,[k]:clean?Math.min(3,h+1):this.miss+this.hints>2?Math.max(0,h-1):h};if(learned&&!song.known?.[k])know(song,k,true)}store.save(song);
    if(s.watch){const a=await ask('Your turn','Learn it in small parts. The notes wait until you press the right key.',['Start','Again','Leave']);return a===0?this.next():a===1?this.play():this.leave()}
    // after the whole song, point at the part that went worst
    const weak=s.whole&&stage.weak?.size?[...stage.weak].sort((a,b)=>b[1]-a[1])[0]:null,wi=weak?this.steps.findLastIndex(x=>x.part===weak[0]):-1;
    const next=last?'Finish':'Next',buttons=[],less=['Without lights','Without letters','Without help'][h];
    if(s.part!==undefined&&clean&&!learned)buttons.push(less,next);
    else if(s.part!==undefined&&!clean&&this.bad.size)buttons.push('Fix the tricky spot','Again',next);
    else if(clean)buttons.push(next,'Again');else buttons.push('Again',...(wi>0?[`Practise part ${weak[0]+1}`]:[]),next);
    const a=await ask(learned?'You know this part':last&&clean?'You can play it':clean?'Clean run':stars>1?'Nearly clean':'You got through it',`${this.praise()}${learned?' It comes back tomorrow as a short warm-up.':s.part!==undefined&&clean?' Now try it with a little less to look at.':''}`,[...buttons,'Leave'],stars),pick=[...buttons,'Leave'][a];
    if(pick==='Leave'||pick==='Finish'||await this.rest())return this.leave();
    if(pick===next)this.next();else if(pick==='Fix the tricky spot')this.drill();else if(pick.startsWith('Practise')){this.i=wi;this.play()}else this.play();
  },
  next(){this.i=Math.min(this.i+1,this.steps.length-1);return this.asked||this.tour?this.play():this.open(this.i)},
  leave(){this.stop();song.id==='tutorial'?home():/play$/.test(location.hash)?back(()=>open(song)):open(song)},
  stop(){if(this.old){this.old[0].level=this.old[1];this.old=null}stage.stop();clock.save();tape.stop();this.deaf();awake(false);hush();this.tour=null},
  async listen(){
    const st=await openMic();if(!st){this.useMic=false;return}
    const ctx=audio();this.stream=st;this.src=ctx.createMediaStreamSource(st);this.an=ctx.createAnalyser();this.an.fftSize=16384;this.src.connect(this.an);
    this.det=new Detector(ctx.sampleRate,tuned());this.buf=new Float32Array(16384);
    st.getAudioTracks()[0].onended=()=>{this.deaf();this.face()};
  },
  deaf(){if(!this.stream)return;store.pref('piano',JSON.stringify(this.det.tuned));this.src.disconnect();this.stream.getTracks().forEach(t=>t.stop());this.stream=null;session('playback')},
  hear(){
    if(!this.stream||!stage.playing||this.demo)return;const want=stage.want();
    this.an.getFloatTimeDomainData(this.buf);
    const r=this.det.push(this.buf,performance.now(),want?.length?want:[60]);
    $('level').style.height=Math.min(100,Math.sqrt(this.det.level)*220)+'%';
    if(!want?.length)return this.det.hits.clear();
    if(this.at!==stage.i){this.at=stage.i;this.unclear=0}if(r.unclear){this.unclear++;if(want.length===2&&Math.abs(want[0]-want[1])===12){this.hold=performance.now()+1500;$('say').textContent=`Both ${noteName(want[0])} keys together`}}
    // a strike the phone cannot make out must never leave anyone stuck: the second one counts
    if(r.ok||this.unclear>1){this.unclear=0;for(const p of want)stage.hit(p)}else if(r.wrong)stage.hit(r.wrong);
  }
};
// The recording the song came from, playing in step with the falling notes. It leads and the notes follow.
const tape={
  on:false,
  async start(){
    if(this.id!==song.id){const b=await store.sound(song.id);if(!b)return $('orig').hidden=true;this.el||=new Audio();if(this.url)URL.revokeObjectURL(this.url);this.el.src=this.url=URL.createObjectURL(b);this.id=song.id}
    this.on=true;stage.mute=true;this.step();
  },
  stop(){this.on=false;this.el?.pause()},
  step(){
    if(!this.on)return;const el=this.el,run=stage.playing&&!stage.ended&&stage.now>=0&&stage.now<stage.finish+.4;el.muted=store.pref('mute')==='1';
    if(!run)return el.pause();
    if(el.playbackRate!==stage.speed)el.playbackRate=stage.speed;
    if(el.paused){if(this.wait)return;this.wait=true;el.currentTime=stage.now;el.play().catch(()=>{this.stop();lesson.orig=false;stage.mute=false;lesson.face()}).finally(()=>this.wait=false)}
    else if(!el.seeking&&Math.abs(el.currentTime-stage.now)>.04)Math.abs(el.currentTime-stage.now)<1?stage.now=el.currentTime:el.currentTime=stage.now;
  }
};
const adding=()=>!stage.playing&&(lesson.s?.watch||lesson.demo)&&!lesson.tour;
const stage=new Stage($('stage'),{
  onKey(p){audio();if(adding()){lesson.add=p;stage.picked=null;play(p,.7,1);stage.flash.set(p,{at:performance.now(),rgb:'190,220,255'});$('fix').className='add';$('fix').hidden=false;$('fixname').textContent=noteName(p);return}if(!lesson.stream)play(p,.75,1);const r=stage.hit(p);if(r===null)stage.flash.set(p,{at:performance.now(),rgb:'190,220,255'})},
  onHit(i,n){$('prog').style.width=i/n*100+'%'},
  onHint(p){if(stage.help){lesson.hints++;lesson.slip()}if(!lesson.stream)play(p,.45,1)},
  onWrong(p,want){lesson.wrong(p,want);if(lesson.s.whole){const x=lesson.steps.find(s=>s.part!==undefined&&want[0].t>=s.from-.001&&want[0].t<s.to-.001);if(x){stage.weak||=new Map();stage.weak.set(x.part,(stage.weak.get(x.part)||0)+1)}}},
  onEnd(){lesson.end()},
  onPick(n){if(stage.playing||!lesson.s.watch&&!lesson.demo||!n)return;stage.picked=n;$('fix').className='';play(n.p,.7,1);$('fix').hidden=false;$('fixname').textContent=noteName(n.p)}
});
setInterval(()=>{if(!$('lesson').hidden&&stage.raf&&lesson.s){if(stage.playing&&!$('ask').open)clock.secs+=.12;lesson.coach();if(lesson.s.watch)$('prog').style.width=Math.max(0,Math.min(1,stage.now/stage.finish))*100+'%'}},120);
(function ear(){requestAnimationFrame(ear);lesson.hear();tape.step()})();
function pause(on=stage.playing){stage.playing=!on;if(on)hush();else{stage.picked=null;$('fix').hidden=true}lesson.hold=0;document.body.classList.toggle('paused',!stage.playing);lesson.face();lesson.coach()}
$('pause').onclick=()=>{audio();pause()};
$('redo').onclick=()=>{audio();hush();lesson.play()};
$('skip').onclick=()=>{audio();hush();stage.ended=true;lesson.play()};
$('quit').onclick=()=>lesson.leave();
$('speed').onclick=()=>{const a=[.5,.75,1];stage.speed=a[(a.findIndex(x=>x>=stage.speed)+(a.includes(stage.speed)?1:0))%3];lesson.face()};
$('orig').onclick=async()=>{audio();lesson.orig=!tape.on;if(tape.on){tape.stop();stage.mute=false}else{hush();await tape.start();if(!stage.playing)pause()}lesson.face()};
$('hush').onclick=()=>{audio();quiet(store.pref('mute')!=='1')};
$('mic').onclick=async()=>{lesson.asked=true;if(lesson.stream){lesson.useMic=false;lesson.deaf()}else{lesson.useMic=true;await lesson.listen()}stage.mute=!!lesson.stream;lesson.face()};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!$('lesson').hidden&&stage.playing)pause(true);if(!document.hidden&&!$('lesson').hidden){lock=null;awake(true)}});

// fixing notes while the song is paused
let undo=[];
$('fix').onclick=e=>{
  const k=e.target.dataset.fix,n=stage.picked;if(!k||k!=='undo'&&k!=='add'&&!n)return;
  const near=(t,p)=>song.notes.reduce((a,b)=>Math.abs(b.t-t)*12+Math.abs(b.p-p)<Math.abs(a.t-t)*12+Math.abs(a.p-p)?b:a);
  if(k==='undo'){if(!undo.length)return;song.notes=undo.pop()}
  else if(k==='add'){const t=Math.max(0,stage.now),p=lesson.add;undo=[...undo.slice(-30),song.notes];song.notes=[...song.notes,{t,d:.4,p,v:.7,h:near(t,p).h}].sort((a,b)=>a.t-b.t||a.p-b.p)}
  else{
    undo=[...undo.slice(-30),song.notes];const p=n.p+ +k;if(k!=='x'&&(p<21||p>108))return undo.pop();
    if(k==='x'&&song.notes.length<=3)return undo.pop();
    song.notes=k==='x'?song.notes.filter(x=>x!==n.o):song.notes.map(x=>x===n.o?{...x,p}:x);if(k!=='x')play(p,.7,1);
  }
  if(!song.starter&&!song.by)song.notes=splitHands(song.notes.map(({h,x,...n})=>n));
  store.save(song);const now=stage.now,t=n?.t,want=k==='x'||k==='undo'||k==='add'?null:n.p+ +k;
  lesson.full=addFingers(copy(song.notes));lesson.easy=addFingers(atLevel(copy(song.notes),song.level??2));lesson.steps=lessonSteps(lesson.easy);
  stage.load(lesson.easy,lesson.demo?{...lesson.s,watch:true}:lesson.s);stage.seek(now);stage.playing=false;if(tape.on)stage.mute=true;
  stage.picked=want===null?null:stage.notes.find(x=>x.p===want&&x.t===t)||null;$('fixname').textContent=stage.picked?noteName(want):k==='add'?'Added':'Fixed';$('fix').className=stage.picked?'':'done';
};

// ---- settings ----
const quiet=on=>{store.pref('mute',on?'1':'');mute(on);$('sound').checked=!on;$('hush').innerHTML=icon(on?'mute':'sound');$('hush').setAttribute('aria-pressed',String(!on));$('hush').ariaLabel=on?'Turn sound on':'Turn sound off'};
quiet(store.pref('mute')==='1');$('sound').onchange=()=>{audio();quiet(!$('sound').checked)};
$('test').onclick=async()=>{quiet(false);await samplesReady();[60,64,67,72].forEach((p,i)=>setTimeout(()=>play(p,.8,1.4),i*160));setTimeout(()=>{$('test-say').textContent=state()==='running'?'Playing now. If you hear nothing, turn the volume up and check for Bluetooth headphones.':'Your phone is holding the sound back. Close the app, open it again and tap Test.'},700)};
look.names=store.pref('names')!=='0';$('names').checked=look.names;$('names').onchange=()=>{look.names=$('names').checked;store.pref('names',look.names?'1':'0')};
look.tone=+store.pref('tone')||0;look.numbers=store.pref('numbers')!=='0';
$('numbers').checked=look.numbers;$('numbers').onchange=()=>{look.numbers=$('numbers').checked;store.pref('numbers',look.numbers?'1':'0')};
$('tones').replaceChildren(...SKINS.map((t,i)=>{const e=document.createElement('input');e.type='radio';e.name='tone';e.checked=i===look.tone;e.ariaLabel=t.name;e.style.setProperty('--c',t.skin);e.onchange=()=>{look.tone=i;store.pref('tone',String(i))};return e}));

// ---- first visit ----
const TOUR={id:'tutorial',title:'Quick tour',level:0,notes:[60,62,64,62,60].map((p,i)=>({t:i*.8,d:.7,p,v:.7,h:1}))};
async function tour(){
  if(await ask('Welcome','Add a video you like. Keyfall listens to it, finds the notes and shows your hands how to play them.',['Show me','Skip'])===1)return store.pref('seen','1');
  store.pref('seen','1');song=structuredClone(TOUR);
  lesson.tour=async()=>{
    const a=await ask('Your turn','The notes fall, then wait for you. Tap the key that lights up.',['Try it','Leave']);if(a)return lesson.leave();
    lesson.tour=async()=>{lesson.tour=null;await ask('That’s it','Play on the screen, or on a real piano while your phone listens.',['Done']);lesson.leave()};
    lesson.i=1;lesson.play();
  };
  lesson.open(0);
}
$('help').onclick=tour;
// an app installed before this version draws under the status bar, whose text is white
if(navigator.standalone&&parseFloat(getComputedStyle($('tabs')).getPropertyValue('--cut-top'))>0)document.body.classList.add('under');
document.fonts?.load('700 20px "Shantell Sans"');
route().then(()=>{if(!store.pref('seen'))tour()});
if(new URLSearchParams(location.search).has('test'))window.kf={stage,clock,tape,lesson,add,get song(){return song}};
