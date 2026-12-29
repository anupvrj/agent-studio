"""Scene renderer for the soft-SaaS templates.

A scene is a clip (1080x1920) plus a plan:
  cams     [(t, zoom, out_cy)]              T19 punch-ins (hard cut + 0.12s settle)
  face     fn(cv, t, ctx)                   face-on layers (T03, T05, T06, T07, T13, C2, C3 ...)
  inserts  [dict(t0, t1, draw=fn(cv,t,ctx), bg=colour, trans_in='cut'|'band'|'leak', caps='dark'|'none', cap_y=)]
  sfx      [(t, np.array)]                  from tpl.sfx / tpl.ticks
  music    np.array at tpl.SR for this scene (slice of the video-wide bed) or None
  pre      fn(rgb, mask) -> rgb             e.g. remove burned-in captions before grading
ctx = dict(head=(x,y) in output coords, rgb=graded framed face, src=raw source frame, mask=person mask or None)
"""
import os, subprocess
import numpy as np, cv2
from PIL import Image
import tpl
from tpl import W, H, FPS

try:
    import imageio_ffmpeg
    FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
except Exception:
    FFMPEG = 'ffmpeg'

_SEG = None


def person_mask(rgb):
    """Fast person mask (selfie_seg.tflite on the square top part + bottom), float32 HxW."""
    global _SEG
    if _SEG is None:
        from ai_edge_litert.interpreter import Interpreter
        it = Interpreter(model_path=os.path.join(tpl.HERE, 'selfie_seg.tflite')); it.allocate_tensors()
        _SEG = (it, it.get_input_details()[0]['index'], it.get_output_details()[0]['index'])
    it, I, O = _SEG
    h, w = rgb.shape[:2]
    m = np.zeros((h, w), np.float32)
    for y0 in (0, h - w, (h - w) // 2):
        x = cv2.resize(rgb[y0:y0 + w], (256, 256), interpolation=cv2.INTER_AREA).astype(np.float32) / 255.0
        it.set_tensor(I, x[None]); it.invoke()
        f = cv2.resize(it.get_tensor(O)[0, ..., 0], (w, w))
        m[y0:y0 + w] = np.maximum(m[y0:y0 + w], f)
    return np.clip((m - 0.3) / 0.4, 0, 1)


class HeadTracker:
    def __init__(self):
        self.p = None

    def update(self, m):
        ys = np.where(m.max(1) > 0.5)[0]
        if len(ys) == 0:
            return self.p or (W / 2, 700)
        top = ys[0]
        xs = np.where(m[top:top + 260].max(0) > 0.5)[0]
        cx = float(xs.mean()) if len(xs) else W / 2
        cy = float(top + 190)
        self.p = (cx, cy) if self.p is None else (self.p[0] * 0.85 + cx * 0.15, self.p[1] * 0.85 + cy * 0.15)
        return self.p


def read_frames(path):
    cap = cv2.VideoCapture(path)
    while True:
        ok, fr = cap.read()
        if not ok:
            break
        yield cv2.cvtColor(fr, cv2.COLOR_BGR2RGB)


class Scene:
    def __init__(self, clip, captions=None, cams=((0, 1.0, None),), face=None, inserts=(), sfx=(), music=None, pre=None,
                 grade=True, music_db=-12, top_trim=0):
        self.clip, self.captions, self.face, self.pre = clip, captions, face, pre
        self.cams = sorted(cams, key=lambda c: c[0])
        self.inserts = list(inserts)
        self.sfx, self.music, self.grade, self.music_db, self.top_trim = list(sfx), music, grade, music_db, top_trim

    def cam_at(self, t):
        cur = self.cams[0]
        for c in self.cams:
            if t >= c[0]:
                cur = c
        return cur

    def face_canvas(self, t, rgb, m, head):
        cam = self.cam_at(t)
        since = t - cam[0]
        settle = 1 + 0.025 * max(0, 1 - since / 0.12) if cam[0] > 0 else 1
        z = max(1.0, cam[1] * settle)
        hx, hy = head
        oy = cam[2] if (len(cam) > 2 and cam[2]) else (H * 0.42 if z > 1.02 else None)
        tt = self.top_trim
        r = tpl.cam_frame(rgb, z, hx, hy, oy, tt) if z > 1.001 else cv2.resize(rgb[tt:], (W, H))
        if self.grade:
            r = tpl.soft_grade(r)
        # head position in output coords
        top_trim = tt
        sh = rgb.shape[0] - top_trim
        chh = sh / z; cw = rgb.shape[1] / z
        oyf = (oy if oy is not None else H / 2) / H
        x0 = tpl.clamp(hx - cw / 2, 0, rgb.shape[1] - cw); y0 = tpl.clamp(hy - top_trim - chh * oyf, 0, sh - chh)
        ohead = ((hx - x0) * z, (hy - top_trim - y0) * z)
        return Image.fromarray(r).convert('RGBA'), ohead, r

    def insert_at(self, t):
        for ins in self.inserts:
            if ins['t0'] <= t < ins['t1']:
                return ins
        return None

    def render(self, t, rgb, m, head):
        if self.pre:
            rgb = self.pre(rgb, m)
        face_cv, ohead, graded = self.face_canvas(t, rgb, m, head)
        ctx = dict(head=ohead, rgb=graded, src=rgb, mask=m, t=t)
        if self.face:
            self.face(face_cv, t, ctx)
        ins = self.insert_at(t)
        cv = face_cv
        cap_dark, cap_y, cap_on = False, None, True
        if ins:
            icv = tpl.canvas(ins.get('bg', tpl.P['canvas']))
            ins['draw'](icv, t, ctx)
            cap_mode = ins.get('caps', 'dark')
            cap_on = cap_mode != 'none'
            cap_dark = cap_mode == 'dark'
            cap_y = ins.get('cap_y')
            tin = ins.get('trans_in', 'cut')
            if tin == 'band' and t < ins['t0'] + 0.4:
                p = (t - ins['t0']) / 0.4
                reveal, band = tpl.band_wipe_mask(p)
                a = np.asarray(face_cv).astype(np.float32); b = np.asarray(icv).astype(np.float32)
                out = a * (1 - reveal[..., None]) + b * reveal[..., None]
                gray = np.array([200, 200, 204, 255], np.float32)
                out = out * (1 - band[..., None]) + gray * band[..., None]
                cv = Image.fromarray(out.astype(np.uint8), 'RGBA')
                cap_on = False
            else:
                cv = icv
        if self.captions and cap_on:
            self.captions.draw(cv, t, dark=cap_dark, y=cap_y, hide=getattr(self, 'hide_caps', ()))
        for ins in self.inserts:
            if ins.get('trans_in') == 'leak':
                tpl.light_leak(cv, t, ins['t0'] - 0.15)
            if ins.get('trans_out') == 'leak':
                tpl.light_leak(cv, t, ins['t1'] - 0.15)
        for tl in getattr(self, 'leaks', ()):
            tpl.light_leak(cv, t, tl)
        return np.asarray(cv.convert('RGB'))

    def run(self, out, preview=None, mask_every=2):
        frames = list(read_frames(self.clip))
        dur = len(frames) / FPS
        tracker = HeadTracker()
        if preview:
            imgs = []
            for tt in preview:
                i = min(len(frames) - 1, int(tt * FPS))
                m = person_mask(frames[i]); tracker.p = None
                imgs.append(cv2.resize(self.render(tt, frames[i], m, tracker.update(m)), (360, 640)))
            rows = [np.hstack(imgs[i:i + 6] + [np.full((640, 360, 3), 255, np.uint8)] * (6 - len(imgs[i:i + 6]))) for i in range(0, len(imgs), 6)]
            cv2.imwrite(out, cv2.cvtColor(np.vstack(rows), cv2.COLOR_RGB2BGR))
            return out
        tmp = out + '.v.mp4'
        wr = subprocess.Popen([FFMPEG, '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS),
                               '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', tmp], stdin=subprocess.PIPE)
        m = None
        # pre-pass head track so the camera doesn't lag at the start
        m0 = person_mask(frames[0]); tracker.update(m0); tracker.p = tracker.update(m0)
        for i, fr in enumerate(frames):
            if i % mask_every == 0 or m is None:
                m = person_mask(fr)
            head = tracker.update(m)
            wr.stdin.write(self.render(i / FPS, fr, m, head).tobytes())
        wr.stdin.close(); wr.wait()
        voice = tpl.read_audio(self.clip, FFMPEG)
        music = self.music if self.music is not None else np.zeros_like(voice)
        mixed = tpl.mix_audio(voice, music, self.sfx, music_db=self.music_db)
        wav = out + '.a.wav'
        tpl.write_wav(wav, mixed)
        subprocess.run([FFMPEG, '-loglevel', 'error', '-y', '-i', tmp, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac',
                        '-b:a', '192k', '-shortest', '-movflags', '+faststart', out], check=True)
        os.remove(tmp); os.remove(wav)
        return out
