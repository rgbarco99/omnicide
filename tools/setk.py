import re,sys
# usage: setk.py threat.key=value ...
p='src/amenazas.js';s=open(p).read()
for a in sys.argv[1:]:
    k,v=a.split('=');t,f=k.split('.')
    i=s.index("  "+t+": {\n"); s2,n=re.subn(r"\b"+f+r": [\d.]+",f+": "+v,s[i:],count=1); assert n; s=s[:i]+s2
open(p,'w').write(s)
