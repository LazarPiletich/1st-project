"""Frequency rank per lemma, from the wordfreq corpus (dev-time only). Usage: ranks.py forms.json ranks.json"""
import json,sys
from wordfreq import get_frequency_dict
f=get_frequency_dict('sh'); forms=json.load(open(sys.argv[1]))
share={}
for l,fs in forms.items():
    for x in fs: share[x]=share.get(x,0)+1
s={l:sum(f.get(x,0)/share[x] for x in fs) for l,fs in forms.items()}
r={l:i+1 for i,(l,v) in enumerate(sorted(s.items(),key=lambda t:-t[1]))}
json.dump(r,open(sys.argv[2],'w'),ensure_ascii=False,separators=(',',':'))
print(list(r)[:80])
