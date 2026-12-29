"""Step 1: normalise raw footage and analyse it.

usage: python3 prep.py RAW.mp4 WORKDIR
writes WORKDIR/source.mp4     1080x1920, 25fps, H.264 + AAC 48k (cover-cropped to 9:16)
       WORKDIR/footage.json   duration, face/screen segments, silences, brightness
       WORKDIR/sheets/*.jpg   contact sheets (one thumb per 0.5s) to look at before planning
"""
import sys, os, json, subprocess
import numpy as np, cv2
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import tpl
from runner import FFMPEG, person_mask


def normalise(raw, out):
    vf = 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=25,format=yuv420p'
    subprocess.run([FFMPEG, '-loglevel', 'error', '-y', '-i', raw, '-vf', vf, '-c:v', 'libx264', '-preset', 'medium', '-crf', '16',
                    '-c:a', 'aac', '-ar', '48000', '-ac', '2', '-b:a', '192k', '-movflags', '+faststart', out], check=True)


def analyse(src, wd):
    cap = cv2.VideoCapture(src)
    fps = cap.get(cv2.CAP_PROP_FPS) or 25
    step = int(round(fps / 2))
    i, samples, thumbs = 0, [], []
    while True:
        ok, f = cap.read()
        if not ok:
            break
        if i % step == 0:
            rgb = cv2.cvtColor(f, cv2.COLOR_BGR2RGB)
            m = person_mask(rgb)
            cov = float((m > 0.5).mean())
            samples.append(dict(t=round(i / fps, 2), person=round(cov, 3), luma=round(float(rgb.mean()), 1)))
            thumbs.append((i / fps, cv2.resize(rgb, (216, 384))))
        i += 1
    dur = i / fps
    # face vs screen segments (screen = almost no person in frame), smoothed over 1.5s
    kinds = ['face' if s['person'] > 0.06 else 'screen' for s in samples]
    k = 3
    sm = [max(set(kinds[max(0, j - k):j + k + 1]), key=kinds[max(0, j - k):j + k + 1].count) for j in range(len(kinds))]
    segs = []
    for s, kd in zip(samples, sm):
        if segs and segs[-1][2] == kd:
            segs[-1][1] = s['t'] + 0.5
        else:
            segs.append([s['t'], s['t'] + 0.5, kd])
    if segs:
        segs[-1][1] = round(dur, 2)
    # silences
    a = tpl.read_audio(src, FFMPEG)
    hop = int(tpl.SR * 0.05)
    rms = np.array([np.sqrt(np.mean(a[j:j + hop] ** 2) + 1e-12) for j in range(0, len(a) - hop, hop)])
    dbv = 20 * np.log10(rms + 1e-9)
    thr = max(-45, np.percentile(dbv, 20) + 6)
    sil, st = [], None
    for j, v in enumerate(dbv):
        if v < thr and st is None:
            st = j
        elif v >= thr and st is not None:
            if (j - st) * 0.05 >= 0.5:
                sil.append([round(st * 0.05, 2), round(j * 0.05, 2)])
            st = None
    info = dict(duration=round(dur, 2), segments=segs, silences=sil, samples=samples, silence_threshold_db=round(float(thr), 1))
    json.dump(info, open(os.path.join(wd, 'footage.json'), 'w'), indent=1)
    os.makedirs(os.path.join(wd, 'sheets'), exist_ok=True)
    per = 32
    for k0 in range(0, len(thumbs), per):
        sheet = Image.new('RGB', (8 * 216, 4 * 384), 'white')
        for j, (t, im) in enumerate(thumbs[k0:k0 + per]):
            p = Image.fromarray(im); d = ImageDraw.Draw(p)
            d.rectangle([0, 0, 60, 14], fill='black'); d.text((2, 1), '%.1fs' % t, fill='yellow')
            sheet.paste(p, ((j % 8) * 216, (j // 8) * 384))
        sheet.save(os.path.join(wd, 'sheets', 'sheet_%02d.jpg' % (k0 // per)), quality=80)
    return info


if __name__ == '__main__':
    raw, wd = sys.argv[1], sys.argv[2]
    os.makedirs(wd, exist_ok=True)
    src = os.path.join(wd, 'source.mp4')
    if not os.path.exists(src):
        normalise(raw, src)
    info = analyse(src, wd)
    print('duration %.1fs' % info['duration'])
    for a, b, k in info['segments']:
        print('  %6.1f-%6.1f %s' % (a, b, k))
    print('silences >0.5s:', len(info['silences']))
