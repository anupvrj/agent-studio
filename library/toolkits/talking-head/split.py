"""Step 3: cut the talk into scenes (<=10s) on sentence boundaries and trim long pauses (jump cuts).

usage: python3 split.py WORKDIR [--max 10] [--min 4] [--pause 0.7]
reads  WORKDIR/source.mp4, words.json, footage.json, fixes.json (optional)
writes WORKDIR/scenes.json   [{n,start,end,kind,keep:[[a,b],..],text}]
       WORKDIR/scenes.md     readable table for planning
       WORKDIR/clips/sceneNN.mp4
"""
import sys, os, json, argparse, subprocess
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from runner import FFMPEG
from plan_lib import load_words


def units(words, gap=0.45):
    """Sentence-ish units: break on . ? ! , or a gap."""
    out, cur = [], []
    for w in words:
        if cur and (w[1] - cur[-1][2] > gap or cur[-1][0][-1:] in '.?!'):
            out.append(cur); cur = []
        cur.append(w)
    if cur:
        out.append(cur)
    return out


def kind_at(segs, t):
    for a, b, k in segs:
        if a <= t < b:
            return k
    return segs[-1][2] if segs else 'face'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('workdir'); ap.add_argument('--max', type=float, default=10.0)
    ap.add_argument('--min', type=float, default=4.0); ap.add_argument('--pause', type=float, default=0.7)
    a = ap.parse_args()
    wd = a.workdir
    words = load_words(wd)
    foot = json.load(open(os.path.join(wd, 'footage.json')))
    segs, dur = foot['segments'], foot['duration']
    us = units(words)
    scenes, cur = [], []
    def span(c):
        return c[-1][-1][2] - c[0][0][1]
    for u in us:
        k_u = kind_at(segs, (u[0][1] + u[-1][2]) / 2)
        if cur:
            k_c = kind_at(segs, (cur[0][0][1] + cur[-1][-1][2]) / 2)
            too_long = span(cur + [u]) > a.max and span(cur) >= a.min
            if too_long or (k_u != k_c and span(cur) >= 2.0):
                scenes.append(cur); cur = []
        cur.append(u)
    if cur:
        if scenes and span(cur) < 2.0:
            scenes[-1].extend(cur)
        else:
            scenes.append(cur)
    out = []
    for i, sc in enumerate(scenes):
        ws = [w for u in sc for w in u]
        start = max(0.0, ws[0][1] - 0.12) if i else 0.0
        end = scenes[i + 1][0][0][1] - 0.08 if i + 1 < len(scenes) else dur
        # jump cuts: drop pauses longer than --pause, keep 0.2s of air
        keep, a0 = [], start
        for w0, w1 in zip(ws, ws[1:]):
            if w1[1] - w0[2] > a.pause:
                keep.append([round(a0, 2), round(w0[2] + 0.12, 2)]); a0 = w1[1] - 0.1
        keep.append([round(a0, 2), round(end, 2)])
        out.append(dict(n=i + 1, start=round(start, 2), end=round(end, 2), kind=kind_at(segs, (start + end) / 2), keep=keep,
                        text=' '.join(w[0] for w in ws)))
    json.dump(out, open(os.path.join(wd, 'scenes.json'), 'w'), indent=1, ensure_ascii=False)
    with open(os.path.join(wd, 'scenes.md'), 'w') as f:
        f.write('| # | Time | Kind | Cuts | Line |\n|---|---|---|---|---|\n')
        for s in out:
            f.write('| %d | %.1f–%.1f | %s | %d | %s |\n' % (s['n'], s['start'], s['end'], s['kind'], len(s['keep']) - 1, s['text']))
    os.makedirs(os.path.join(wd, 'clips'), exist_ok=True)
    src = os.path.join(wd, 'source.mp4')
    for s in out:
        base = s['start']
        parts = ''.join('[0:v]trim=%.3f:%.3f,setpts=PTS-STARTPTS[v%d];[0:a]atrim=%.3f:%.3f,asetpts=PTS-STARTPTS,afade=t=in:d=0.02,afade=t=out:st=%.3f:d=0.03[a%d];'
                        % (k0 - base, k1 - base, j, k0 - base, k1 - base, max(0, k1 - k0 - 0.03), j) for j, (k0, k1) in enumerate(s['keep']))
        n = len(s['keep'])
        fc = parts + ''.join('[v%d][a%d]' % (j, j) for j in range(n)) + 'concat=n=%d:v=1:a=1[v][a]' % n
        # accurate input seek so each scene only decodes its own span
        subprocess.run([FFMPEG, '-loglevel', 'error', '-y', '-ss', '%.3f' % base, '-t', '%.3f' % (s['end'] - base + 0.2), '-i', src,
                        '-filter_complex', fc, '-map', '[v]', '-map', '[a]', '-r', '25',
                        '-c:v', 'libx264', '-crf', '16', '-preset', 'fast', '-c:a', 'aac', '-ar', '48000', '-b:a', '192k',
                        os.path.join(wd, 'clips', 'scene%02d.mp4' % s['n'])], check=True)
    for s in out:
        print('%2d %6.1f-%6.1f %-6s cuts=%d  %s' % (s['n'], s['start'], s['end'], s['kind'], len(s['keep']) - 1, s['text'][:70]))


if __name__ == '__main__':
    main()
