"""Post-process index.html so elements can be moved/resized by hand in HyperFrames Studio.

Any element whose own position (left/top) or CSS transform is set inline AND which GSAP animates
gets a plain wrapper layer that holds its position and rotation. GSAP keeps animating the inner
element (scale, fade, blur, motion), while the wrapper's left/top/rotation/size stay static, so
Studio can drag, nudge, rotate and resize it without the animation snapping it back.
"""
import re, sys
from html.parser import HTMLParser

src = open(sys.argv[1]).read()
out_path = sys.argv[2]
head, rest = src.split('<body', 1)
script_i = rest.index('<script>\nwindow.__timelines')
body, script = rest[:script_i], rest[script_i:]

targets = set(re.findall(r'["\'\s,]#([A-Za-z][A-Za-z0-9_-]*)', script))

# locate every <div ...> start and its matching </div> (depth count over div tags only)
tag_re = re.compile(r'<(/?)div\b([^>]*)>')
stack, pairs, parent = [], {}, {}
for m in tag_re.finditer(body):
    if m.group(1):
        s = stack.pop(); pairs[s] = m
    else:
        parent[m] = stack[-1] if stack else None
        stack.append(m)

POS = re.compile(r'(?:^|;)\s*(left|top|right|bottom|transform|width|height)\s*:\s*([^;]+)')
edits = []  # (start, end, replacement) on body
n = 0
for m, close in pairs.items():
    attrs = m.group(2)
    idm = re.search(r'\bid="([^"]+)"', attrs)
    stm = re.search(r'\bstyle="([^"]*)"', attrs)
    if not idm or not stm or idm.group(1) not in targets:
        continue
    pm = parent.get(m)
    if pm is not None and 'perspective' in pm.group(2):
        continue  # 3D children must stay direct children of the perspective element
    if 'clip' in (re.search(r'class="([^"]*)"', attrs) or [None, ''])[1].split():
        continue
    cls = (re.search(r'class="([^"]*)"', attrs) or [None, ''])[1].split()
    style = stm.group(1)
    if 'abs' not in cls and 'position:absolute' not in style:
        continue
    props = dict((k, v.strip()) for k, v in POS.findall(style))
    if not any(k in props for k in ('left', 'top', 'right', 'bottom')):
        continue
    eid = idm.group(1)
    wrap = ['position:absolute']
    for k in ('left', 'top', 'right', 'bottom', 'width', 'height', 'transform'):
        if k in props:
            wrap.append(f'{k}:{props[k]}')
    inner = POS.sub('', style).strip(';')
    inner_pos = 'position:relative;left:0;top:0' + (';width:100%' if ('width' in props or ('left' in props and 'right' in props)) else '') + (';height:100%' if ('height' in props or ('top' in props and 'bottom' in props)) else '')
    if 'transform' in props and 'translate' in props['transform']:
        pass  # centring transforms move to the wrapper too
    new_attrs = attrs.replace(stm.group(0), f'style="{inner_pos};{inner}"')
    zm = re.search(r'z-index\s*:\s*([^;]+)', inner)
    if zm:
        wrap.append(f'z-index:{zm.group(1).strip()}')
    opener = f'<div class="layer" data-name="{eid}" style="{";".join(wrap)}"><div{new_attrs}>'
    edits.append((m.start(), m.end(), opener))
    edits.append((close.start(), close.end(), '</div></div>'))
    n += 1

for s, e, rep in sorted(edits, key=lambda x: -x[0]):
    body = body[:s] + rep + body[e:]
open(out_path, 'w').write(head + '<body' + body + script)
print('wrapped', n, 'animated elements')
