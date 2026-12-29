# python3 _tools/kit.py TEMPLATE_DIR...  : replaces the line "/* KIT repodive */" (or antijobs, warm) in template.html with _shared/kit-<name>.css
import sys,re,os
D=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for t in sys.argv[1:]:
    p=os.path.join(t,'template.html'); s=open(p).read()
    s=re.sub(r'/\* KIT (\w+) \*/',lambda m:open(os.path.join(D,'_shared',f'kit-{m.group(1)}.css')).read().strip(),s)
    open(p,'w').write(s)
