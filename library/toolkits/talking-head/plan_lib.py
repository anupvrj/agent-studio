"""Helpers for per-scene plan files (WORKDIR/plans/sNN.py).

A plan file looks like:
    from plan_lib import *
    MAIN, ACCENTS = 'T04', ['C2', 'T03']       # declared so render_all can check variety
    sc = SceneCtx(__file__)                    # finds WORKDIR and the scene number from the file name
    ws = sc.words                              # [(txt, s, e)] scene-relative, jump cuts applied
    t = sc.t('3-4')                            # time of a word
    def face(cv, t, ctx): ...
    scene = sc.make(cams=[...], face=face, inserts=[...], sfx=[...])
    if __name__ == '__main__': sc.main(scene)
"""
import sys, os, json, re
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np
import tpl
from tpl import W, H, P
from runner import Scene

__all__ = ['tpl', 'W', 'H', 'P', 'Scene', 'SceneCtx', 'load_words', 'chunks', 'np', 'os', 'sys']


def load_words(wd):
    """words.json -> [(txt, s, e)] with fixes.json applied: {"map": {"wrong": "right"}, "timed": [[t, "wrong", "right"], ...]}."""
    d = json.load(open(os.path.join(wd, 'words.json')))
    fx = json.load(open(os.path.join(wd, 'fixes.json'))) if os.path.exists(os.path.join(wd, 'fixes.json')) else {}
    fmap = {k.lower(): v for k, v in fx.get('map', {}).items()}
    timed = {(round(t, 1), c.lower()): r for t, c, r in fx.get('timed', [])}
    out = []
    for seg in d:
        for w in seg['words']:
            txt = w['w'].strip()
            core = re.sub(r"[^\w'-]", '', txt).lower()
            if not core or core == '-':
                continue
            punct = txt[len(txt.rstrip(',.?!…')):]
            key = (round(w['s'], 1), core)
            if key in timed:
                txt = timed[key]
                if txt and punct and txt[-1] not in ',.?!…':
                    txt += punct
            elif core in fmap:
                txt = fmap[core] + punct
            if txt:
                out.append((txt, w['s'], w['e']))
    return out


def chunks(words, max_chars=22, gap=0.45):
    """Caption chunks: [(words, start, end)]."""
    out, cur = [], []
    for w in words:
        txt = ' '.join(x[0] for x in cur + [w])
        if cur and (len(txt) > max_chars or w[1] - cur[-1][2] > gap or cur[-1][0][-1:] in ',.?!…'):
            out.append(cur); cur = []
        cur.append(w)
    if cur:
        out.append(cur)
    res = []
    for i, c in enumerate(out):
        end = out[i + 1][0][1] if i + 1 < len(out) else c[-1][2] + 0.4
        res.append((c, c[0][1], min(end, c[-1][2] + 0.6)))
    return res


class SceneCtx:
    def __init__(self, plan_file, wd=None):
        self.wd = wd or os.environ.get('REEL_WORKDIR') or os.path.dirname(os.path.dirname(os.path.abspath(plan_file)))
        self.n = int(re.findall(r'(\d+)', os.path.basename(plan_file))[-1])
        scenes = json.load(open(os.path.join(self.wd, 'scenes.json')))
        self.scene = next(s for s in scenes if s['n'] == self.n)
        self.clip = os.path.join(self.wd, 'clips', 'scene%02d.mp4' % self.n)
        self.keep = self.scene['keep']
        allw = load_words(self.wd)
        self.words = [(w, self.rel(s), self.rel(e)) for w, s, e in allw if self.inside(s)]
        self.dur = sum(b - a for a, b in self.keep)

    def inside(self, ta):
        return any(a - 0.02 <= ta < b for a, b in self.keep)

    def rel(self, ta):
        acc = 0.0
        for a, b in self.keep:
            if ta < b:
                return acc + max(0.0, ta - a)
            acc += b - a
        return acc

    def t(self, word, after=0.0):
        for w, s, e in self.words:
            if w.strip(',.?!…').lower() == word.lower() and s >= after:
                return s
        raise KeyError('word %r not in scene %d after %.2f' % (word, self.n, after))

    def music(self):
        path = os.path.join(self.wd, 'music.npy')
        if not os.path.exists(path):
            secs = json.load(open(os.path.join(self.wd, 'music.json'))) if os.path.exists(os.path.join(self.wd, 'music.json')) else [[0, 'story']]
            dur = json.load(open(os.path.join(self.wd, 'footage.json')))['duration']
            np.save(path, tpl.music_bed(dur + 1, [tuple(x) for x in secs]).astype(np.float32))
        m = np.load(path, mmap_mode='r')
        parts = [np.asarray(m[int(a * tpl.SR):int(b * tpl.SR)], np.float64) for a, b in self.keep]
        return np.concatenate(parts + [np.zeros(tpl.SR)])

    def make(self, captions=True, cap_y=1190, max_chars=22, hide_caps=(), leaks=(), **kw):
        cap = tpl.Captions(chunks(self.words, max_chars), y=cap_y) if captions else None
        kw.setdefault('music', self.music())
        sc = Scene(self.clip, captions=cap, **kw)
        sc.hide_caps = list(hide_caps)
        sc.leaks = list(leaks)
        return sc

    def main(self, scene):
        """python3 plans/sNN.py [out.mp4] [--preview t1,t2,...]"""
        args = sys.argv[1:]
        os.makedirs(os.path.join(self.wd, 'out'), exist_ok=True)
        if '--preview' in args:
            ts = [float(x) for x in args[args.index('--preview') + 1].split(',')]
            out = os.path.join(self.wd, 'out', 'preview%02d.jpg' % self.n)
            print(scene.run(out, preview=ts))
        else:
            out = args[0] if args else os.path.join(self.wd, 'out', 'scene%02d.mp4' % self.n)
            print(scene.run(out))
