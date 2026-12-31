// Songs live in this phone's browser. Falls back to memory when storage is blocked.
const mem=new Map();
const box=(file,name,opt)=>new Promise(r=>{try{const q=indexedDB.open(file,1);q.onupgradeneeded=()=>q.result.createObjectStore(name,opt);q.onsuccess=()=>r(q.result);q.onerror=q.onblocked=()=>r(null)}catch{r(null)}}),db=box('keyfall','songs',{keyPath:'id'}),tapes=box('keyfall-sounds','sounds');
const run=async(mode,f,name='songs')=>{const d=await(name==='songs'?db:tapes);if(!d)return null;return new Promise((ok,no)=>{const t=d.transaction(name,mode),q=f(t.objectStore(name));t.oncomplete=()=>ok(q.result);t.onerror=t.onabort=()=>no(t.error)})};
export const all=async()=>{const saved=await run('readonly',s=>s.getAll()).catch(()=>null);for(const s of saved||[])mem.set(s.id,s);return [...mem.values()]};
// resolves false when the song could not be written to the phone
export const save=async s=>{mem.set(s.id,s);if(!await db)return false;try{await run('readwrite',o=>o.put(s));navigator.storage?.persist?.();return true}catch{return false}};
export const remove=async id=>{mem.delete(id);for(const s of ['songs','sounds'])await run('readwrite',o=>o.delete(id),s).catch(()=>{})};
// the recording a song came from
export const keepSound=(id,blob)=>run('readwrite',o=>o.put(blob,id),'sounds').then(()=>true,()=>false);
export const sound=id=>run('readonly',o=>o.get(id),'sounds').catch(()=>null);
export const pref=(k,v)=>{try{if(v===undefined)return localStorage.getItem('keyfall-'+k);localStorage.setItem('keyfall-'+k,v)}catch{return null}};
