// Songs live in this phone's browser. Falls back to memory when storage is blocked.
const mem=new Map();
const db=new Promise(r=>{try{const q=indexedDB.open('keyfall',1);q.onupgradeneeded=()=>q.result.createObjectStore('songs',{keyPath:'id'});q.onsuccess=()=>r(q.result);q.onerror=q.onblocked=()=>r(null)}catch{r(null)}});
const run=async(mode,f)=>{const d=await db;if(!d)return null;return new Promise((ok,no)=>{const t=d.transaction('songs',mode),q=f(t.objectStore('songs'));t.oncomplete=()=>ok(q.result);t.onerror=t.onabort=()=>no(t.error)})};
export const all=async()=>{const saved=await run('readonly',s=>s.getAll()).catch(()=>null);for(const s of saved||[])mem.set(s.id,s);return [...mem.values()]};
// resolves false when the song could not be written to the phone
export const save=async s=>{mem.set(s.id,s);if(!await db)return false;try{await run('readwrite',o=>o.put(s));navigator.storage?.persist?.();return true}catch{return false}};
export const remove=async id=>{mem.delete(id);await run('readwrite',o=>o.delete(id)).catch(()=>{})};
export const pref=(k,v)=>{try{if(v===undefined)return localStorage.getItem('keyfall-'+k);localStorage.setItem('keyfall-'+k,v)}catch{return null}};
