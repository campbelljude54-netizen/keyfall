import json,re,os,glob,gzip,hashlib,struct,sys,mido,array
from collections import Counter
NAMES={'BeethovenLv':'Beethoven','BachJS':'Bach','ChopinFF':'Chopin','MozartWA':'Mozart','SchumannR':'Schumann','SchubertF':'Schubert','DebussyC':'Debussy','SatieE':'Satie','JoplinS':'Joplin','GriegE':'Grieg','MussorgskyM':'Mussorgsky','CzernyC':'Czerny','ScriabinA':'Scriabin','TchaikovskyPI':'Tchaikovsky','LisztF':'Liszt','BrahmsJ':'Brahms','HandelGF':'Handel','BurgmullerJFF':'Burgmüller','ClementiM':'Clementi','HaydnFJ':'Haydn','ScarlattiD':'Scarlatti','MendelssohnF':'Mendelssohn','Mendelssohn-BartholdyF':'Mendelssohn','DvorakA':'Dvořák','FaureG':'Fauré','AlbenizIMF':'Albéniz','RachmaninoffS':'Rachmaninoff','RameauJP':'Rameau','DussekJL':'Dussek'}
def comp(c):return NAMES.get(c) or (re.sub(r'([a-z])([A-Z]+[a-z]?)$',r'\1',c) if c else 'Unknown')
tidy=lambda s:re.sub(r'\s+',' ',re.sub(r'\\["\']','"',s or '').replace('\\','')).strip(' .,-')
pieces=[];seen={}
def push(title,by,credit,src,notes):
    notes=[n for n in notes if 21<=n[2]<=108 and n[1]>0]
    if len(notes)<24:return
    notes.sort(key=lambda n:(n[0],n[2]));t0=notes[0][0];o=[];last={}
    for t,d,p,h,v in notes:
        t-=t0
        if p in last and t-last[p]<.02:continue
        last[p]=t;o.append((t,d,p,h,v))
    k=hashlib.md5(bytes(n[2] for n in o)).hexdigest()
    if k in seen:return
    seen[k]=1;pieces.append(dict(title=title,by=by,credit=credit,src=src,notes=o))
L=json.load(open('list.json'));D=json.load(open('picked.json'))
for i,p in enumerate(L):
    v=D[p]
    if not re.match(r'CC0|CC-BY',v['lic']) or re.search('NC|ND',v['lic']):continue
    fs=sorted(glob.glob(f'mid/{i}_*.mid'),key=lambda f:int(f.split('_')[1][:-4]));got=[]
    for f in fs:
        try:m=mido.MidiFile(f)
        except Exception:continue
        tempo=[];ts=[]
        for tr in m.tracks:
            t=0
            for x in tr:
                t+=x.time
                if x.type=='set_tempo':tempo.append((t,x.tempo))
        tempo=sorted(tempo) or [(0,500000)]
        if tempo[0][0]:tempo.insert(0,(0,500000))
        def sec(t):
            s=0
            for a,(b,q) in enumerate(tempo):
                e=tempo[a+1][0] if a+1<len(tempo) else 1e15
                if t<=b:break
                s+=(min(t,e)-b)*q/1e6/m.ticks_per_beat
            return s
        for tr in m.tracks:
            t=0;on={};ns=[]
            for x in tr:
                t+=x.time
                if x.type=='note_on' and x.velocity:on.setdefault(x.note,[]).append((t,x.velocity))
                elif x.type in('note_off','note_on') and on.get(x.note):a,vel=on[x.note].pop(0);ns.append([a,t,x.note,vel])
            if ns:ts.append((sum(n[2] for n in ns)/len(ns),tr.name.strip(' :').lower(),ns))
        if not ts:continue
        # which hand: staff names first, otherwise the lower average is the left hand
        L_=re.compile(r'low|left|down|bass|lh|linke|unten|gauche|inf|sinis');R_=re.compile(r'up|right|treble|rh|rechte|oben|droite|sup|dext')
        mid=(min(a[0] for a in ts)+max(a[0] for a in ts))/2 if len(ts)>1 else None;ns=[]
        for a,nm,n in ts:
            h=0 if L_.search(nm) else 1 if R_.search(nm) else (0 if mid and a<mid else 1) if mid else None
            ns+= [(sec(x[0]),sec(x[1])-sec(x[0]),x[2],h if h is not None else (1 if x[2]>=60 else 0),x[3]) for x in n]
        got.append(ns)
    t=tidy(v['title']);op=tidy(v['opus']);sub=tidy(v['sub'])
    if op and op.lower().replace(' ','') not in t.lower().replace(' ',''):t+=', '+op
    if sub and len(sub)<40 and sub.lower() not in t.lower() and re.search(r'\d|no|mvt|movement',sub,re.I):t+=', '+sub
    rel=p.split('/ftp/')[1].split('/')
    for j,ns in enumerate(got):push(t+(f' ({j+1})' if len(got)>1 else ''),comp(v['comp']),f"Mutopia Project, typeset by {tidy(v['by']) or 'a volunteer'}, {v['lic'].replace('CC-','CC ').replace('-4.0',' 4.0').replace('-1.0',' 1.0')}",'https://github.com/MutopiaProject/MutopiaProject/tree/master/ftp/'+'/'.join(rel[:-1]),ns)
nm=len(pieces)
for r in json.load(open('chopin.json')) if os.path.exists('chopin.json') else []:
    if r.get('err') or 'Song' in r['agn'] or r['parts']!=2 and r['parts']!=3 or len(r['notes'])<24:continue
    push(tidy(r['title']),'Chopin','The Fryderyk Chopin Institute, first editions, CC BY 4.0','https://github.com/pl-wnifc/humdrum-chopin-first-editions',[(a,b,c,h,80) for a,b,c,h in r['notes']])
nc=len(pieces)
if os.path.exists('mt.json'):
    for r in json.load(open('mt.json')):push(r['title'],r['by'],'MuseTrainer public domain library','https://github.com/musetrainer/library',r['notes'])
print('mutopia',nm,'chopin',nc-nm,'musetrainer',len(pieces)-nc,'notes',sum(len(p['notes']) for p in pieces))
pieces.sort(key=lambda p:(p['by'],p['title']))
dt=array.array('H');P=bytearray();DD=bytearray();V=bytearray();credits=[];srcs=[];head=[]
ix=lambda l,x:l.index(x) if x in l else (l.append(x),len(l)-1)[1]
for p in pieces:
    cur=0
    for t,d,q,h,v in p['notes']:
        k=round(t*200);x=min(65535,k-cur);dt.append(max(0,x));cur+=max(0,x);P.append(q|(h<<7));DD.append(max(1,min(255,round(d*25))));V.append(v)
    head.append([p['title'],p['by'],len(p['notes']),ix(credits,p['credit']),ix(srcs,p['src'])])
H=json.dumps(dict(credits=credits,srcs=srcs,pieces=head),ensure_ascii=False,separators=(',',':')).encode();H+=b' '*(-len(H)%2)
raw=struct.pack('<II',len(H),len(P))+H+dt.tobytes()+bytes(P)+bytes(DD)+bytes(V)
os.makedirs('/home/user/keyfall/scores',exist_ok=True);z=gzip.compress(raw,9,mtime=0);open('/home/user/keyfall/scores/library.bin','wb').write(z);print(len(raw),len(z))
print(Counter(p['by'] for p in pieces).most_common(60))
