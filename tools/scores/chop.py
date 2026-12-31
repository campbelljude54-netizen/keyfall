import glob,os,re,json,sys,music21 as m
from concurrent.futures import ProcessPoolExecutor
D='/home/user/pl-wnifc/humdrum-chopin-first-editions/kern/';by={}
for f in sorted(os.listdir(D)):
    x=re.match(r'(\d+)-(\w+?)-(.+?)(?:-(\d+))?\.krn$',f)
    if not x or re.search('piano|violon|cello|flaut|orch|viol',f):continue
    by.setdefault((x[1],x[4] or ''),[]).append(f)
def one(f):
    s=open(D+f,encoding='utf8',errors='replace').read();h=lambda k:(re.search(r'^!!!%s:[ \t]*(.*)$'%k,s,re.M) or [0,''])[1].strip()
    try:
        sc=m.converter.parse(D+f,format='humdrum');sc=sc.stripTies();ps=list(sc.parts);tempo=sc.metronomeMarkBoundaries();ns=[]
        sec=lambda o:sum((min(b,o)-a)*60/(mm.getQuarterBPM() or 120) for a,b,mm in tempo if a<o) if tempo else o*.5
        for i,p in enumerate(ps):
            hand=1 if i==0 else 0
            if len(ps)==2:
                c=p.recurse().getElementsByClass('Clef').first()
            for n in p.recurse().notes:
                if n.duration.isGrace or 'Harmony' in n.classes or 'ChordSymbol' in n.classes:continue
                o=float(n.getOffsetInHierarchy(sc));q=float(n.quarterLength)
                for x in n.pitches:ns.append([round(sec(o),4),round(sec(o+q)-sec(o),4),x.midi,hand])
        a=[(sum(n[2] for n in ns if n[3]==k)/max(1,sum(n[3]==k for n in ns))) for k in (0,1)]
        if a[0]>a[1]:
            for n in ns:n[3]=1-n[3]
        return dict(f=f,title=h('rism-title') or h('AGN') or h('OTL'),opus=h('OPS'),num=h('ONM'),agn=h('AGN'),otl=h('OTL'),key=h('rism-key'),parts=len(ps),notes=ns)
    except Exception as e:return dict(f=f,err=repr(e)[:100])
if __name__=='__main__':
    L=[v[0] for v in by.values()];print(len(L),flush=True)
    if len(sys.argv)>1:L=L[:3]
    with ProcessPoolExecutor(3) as ex:R=list(ex.map(one,L))
    json.dump(R,open('/home/user/scores/chopin.json','w'))
    for r in R:print(r['f'],r.get('err') or (r['title'],r['opus'],r['num'],r['agn'],r['parts'],len(r['notes']),r['notes'][-1][0] if r['notes'] else 0))
