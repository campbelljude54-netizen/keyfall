import re,os,json
R='/home/user/mutopiaproject/mutopiaproject';out={}
def hdr(s,k):
    m=re.search(r'^\s*%s\s*=\s*(?:\\markup\s*)?"((?:[^"\\]|\\.)*)"'%k,s,re.M);return m[1].strip() if m else ''
for d,ds,fs in os.walk(R+'/ftp'):
    L=[f for f in fs if f.endswith('.ly')]
    for f in L:
        p=os.path.join(d,f);s=open(p,encoding='utf8',errors='replace').read()
        ins=hdr(s,'mutopiainstrument')
        if not re.search('piano|harpsichord|clavier|klavier',ins,re.I) or re.search('voice|violin|cello|flute|vocal|soprano|tenor|choir|clarinet|guitar|duet|four hands|orchestra',ins,re.I):continue
        lic=hdr(s,'license') or hdr(s,'copyright')
        out[p]=dict(title=hdr(s,'mutopiatitle') or hdr(s,'title'),sub=hdr(s,'subtitle'),opus=hdr(s,'mutopiaopus') or hdr(s,'opus'),comp=hdr(s,'mutopiacomposer') or hdr(s,'composer'),lic=lic,by=hdr(s,'maintainer'),midi='\\midi' in s)
json.dump(out,open('picked.json','w'));from collections import Counter
print(len(out),Counter(v['lic'][:14] for v in out.values()).most_common(8),sum(v['midi'] for v in out.values()))
