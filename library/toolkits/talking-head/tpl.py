"""Soft-SaaS talking-head templates (see TEMPLATES.md for when to use each one).

Frame size 1080x1920. Every template is a function that draws onto a PIL RGBA canvas at time t (seconds, scene-relative).
Audio helpers synthesize a soft music bed and a small, quiet SFX kit.
"""
import os, math, wave, functools
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H, FPS = 1080, 1920, 25
HERE = os.path.dirname(os.path.abspath(__file__))
FONT_DIR = os.environ.get('TPL_FONTS', os.path.join(HERE, 'fonts'))

P = dict(canvas=(238, 237, 234), canvas_gray=(226, 226, 226), canvas_cream=(246, 235, 221), card=(255, 255, 255),
         ink=(28, 28, 34), mute=(138, 138, 146), line=(214, 214, 218), accent=(79, 91, 213), coral=(242, 107, 91),
         mint=(47, 182, 124), amber=(244, 183, 64), blush=(244, 232, 230), white=(255, 255, 255))

_FONTS = {'med': 'Inter-Medium.woff', 'semi': 'Inter-SemiBold.woff', 'bold': 'Inter-Bold.woff', 'xbold': 'Inter-ExtraBold.woff',
          'serif': 'InstrumentSerif-Italic.woff', 'serif_up': 'InstrumentSerif.woff'}


@functools.lru_cache(None)
def F(kind, size):
    return ImageFont.truetype(os.path.join(FONT_DIR, _FONTS[kind]), int(size))


# ---------------------------------------------------------------- easing
def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def ease_out(x):
    x = clamp(x); return 1 - (1 - x) ** 3


def ease_in_out(x):
    x = clamp(x); return x * x * (3 - 2 * x)


def back(x, s=1.4):
    x = clamp(x); x -= 1; return x * x * ((s + 1) * x + s) + 1


def env(t, t0, t1, fin=0.2, fout=0.18):
    """0..1 presence envelope with ease in/out."""
    if t < t0 or t > t1:
        return 0.0
    return min(ease_out((t - t0) / fin), ease_out((t1 - t) / fout) if fout > 0 else 1.0)


# ---------------------------------------------------------------- look
def _grade_lut():
    x = np.arange(256) / 255.0
    y = 0.04 + 0.90 * x                       # lift blacks, lower contrast
    y = np.where(y > 0.86, 0.86 + (y - 0.86) * 0.65, y)  # soft highlight roll-off
    luts = []
    for gain in (1.02, 1.0, 0.99):             # light warm-neutral balance
        luts.append(np.clip(y * gain * 255, 0, 255).astype(np.uint8))
    return luts


_LUT = _grade_lut()


def soft_grade(rgb, sat=0.92, bloom=0.05):
    out = np.empty_like(rgb)
    for c in range(3):
        out[..., c] = cv2.LUT(rgb[..., c], _LUT[c])
    f = out.astype(np.float32)
    l = f.mean(-1, keepdims=True)
    f = l + (f - l) * sat
    if bloom:
        small = cv2.resize(f, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
        hi = np.clip(small - 200, 0, 255)
        hi = cv2.GaussianBlur(hi, (0, 0), 6)
        f += cv2.resize(hi, (f.shape[1], f.shape[0])) * bloom * 3
    return np.clip(f, 0, 255).astype(np.uint8)


def canvas_bg(col=P['canvas'], falloff=0.06):
    """Flat light canvas with a very soft radial falloff (primary sample look)."""
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    r = np.sqrt(((xx - W / 2) / W) ** 2 + ((yy - H * 0.45) / H) ** 2)
    k = 1 - falloff * np.clip(r / 0.7, 0, 1)
    arr = np.clip(np.array(col, np.float32)[None, None] * k[..., None], 0, 255).astype(np.uint8)
    return Image.fromarray(arr).convert('RGBA')


@functools.lru_cache(8)
def _canvas_cached(col, falloff):
    return canvas_bg(col, falloff)


def canvas(col=P['canvas'], falloff=0.06):
    return _canvas_cached(tuple(col), falloff).copy()


# ---------------------------------------------------------------- primitives
def shadowed(w, h, r=28, fill=P['card'], shadow=34, alpha=38, outline=None, ow=0):
    m = shadow
    im = Image.new('RGBA', (w + 2 * m, h + 2 * m), (0, 0, 0, 0))
    sh = Image.new('L', im.size, 0)
    ImageDraw.Draw(sh).rounded_rectangle([m, m + shadow // 3, m + w, m + h + shadow // 3], r, fill=alpha)
    sh = sh.filter(ImageFilter.GaussianBlur(shadow / 2.2))
    im.putalpha(sh)
    black = Image.new('RGBA', im.size, (20, 20, 30, 0)); black.putalpha(sh)
    base = Image.new('RGBA', im.size, (0, 0, 0, 0)); base.alpha_composite(black)
    d = ImageDraw.Draw(base)
    d.rounded_rectangle([m, m, m + w, m + h], r, fill=fill + (255,), outline=(outline + (255,)) if outline else None, width=ow)
    base.info['m'] = m
    return base


def rounded_image(arr, w, h, r=18):
    """Resize-cover an RGB array into w x h with rounded corners."""
    ih, iw = arr.shape[:2]
    s = max(w / iw, h / ih)
    rs = cv2.resize(arr, (int(iw * s + 1), int(ih * s + 1)), interpolation=cv2.INTER_AREA)
    y0, x0 = (rs.shape[0] - h) // 2, (rs.shape[1] - w) // 2
    im = Image.fromarray(rs[y0:y0 + h, x0:x0 + w]).convert('RGBA')
    mk = Image.new('L', (w, h), 0); ImageDraw.Draw(mk).rounded_rectangle([0, 0, w - 1, h - 1], r, fill=255)
    im.putalpha(mk)
    return im


def text_img(txt, kind, size, fill, stroke=0, stroke_fill=(0, 0, 0), shadow=0, shadow_alpha=110, tracking=0, vcrop=True):
    f = F(kind, size)
    pad = 20 + stroke + shadow * 2
    w = int(f.getlength(txt) + tracking * max(0, len(txt) - 1)) + 2 * pad
    asc, desc = f.getmetrics()
    h = asc + desc + 2 * pad
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    def draw(d, col, off=(0, 0)):
        if tracking:
            x = pad
            for ch in txt:
                d.text((x + off[0], pad + off[1]), ch, font=f, fill=col, stroke_width=stroke, stroke_fill=stroke_fill + (col[3],) if len(col) == 4 else stroke_fill)
                x += f.getlength(ch) + tracking
        else:
            d.text((pad + off[0], pad + off[1]), txt, font=f, fill=col, stroke_width=stroke, stroke_fill=(stroke_fill + (col[3],)) if len(col) == 4 else stroke_fill)
    if shadow:
        sh = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        draw(ImageDraw.Draw(sh), (0, 0, 0, shadow_alpha), (0, shadow // 2))
        im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(shadow)))
    draw(ImageDraw.Draw(im), tuple(fill) + (255,))
    bb = im.getbbox() or (0, 0, 1, 1)
    if not vcrop:  # keep the full line height so per-letter sprites share one baseline
        return im.crop((max(0, bb[0] - 6), 0, min(w, bb[2] + 6), h))
    return im.crop((max(0, bb[0] - 6), max(0, bb[1] - 6), min(w, bb[2] + 6), min(h, bb[3] + 6)))


def put(canvas, spr, cx, cy, scale=1.0, alpha=1.0, anchor='c', blur=0.0):
    if spr is None or scale <= 0.01 or alpha <= 0.01:
        return
    s = spr
    if abs(scale - 1) > 0.005:
        s = s.resize((max(1, int(s.width * scale)), max(1, int(s.height * scale))), Image.BICUBIC)
    if blur > 0.3:
        s = s.filter(ImageFilter.GaussianBlur(blur))
    if alpha < 0.999:
        a = s.getchannel('A').point(lambda v: int(v * alpha)); s = s.copy(); s.putalpha(a)
    if anchor == 'c':
        x, y = cx - s.width / 2, cy - s.height / 2
    elif anchor == 'l':
        x, y = cx, cy - s.height / 2
    elif anchor == 'r':
        x, y = cx - s.width, cy - s.height / 2
    elif anchor == 'tl':
        x, y = cx, cy
    else:
        x, y = cx - s.width / 2, cy
    x, y = int(round(x)), int(round(y))
    # clip to canvas
    sx0, sy0 = max(0, -x), max(0, -y)
    sx1, sy1 = min(s.width, canvas.width - x), min(s.height, canvas.height - y)
    if sx1 <= sx0 or sy1 <= sy0:
        return
    canvas.alpha_composite(s.crop((sx0, sy0, sx1, sy1)), (x + sx0, y + sy0))


def pop_scale(t, t0, dur=0.28):
    if t < t0:
        return 0.0
    return back((t - t0) / dur, 1.6)


# ---------------------------------------------------------------- icons (flat, 1-colour)
def icon(name, size=120, col=P['ink'], bg=None):
    s = size; im = Image.new('RGBA', (s, s), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    c = tuple(col) + (255,); w = max(3, s // 14)
    if bg:
        d.rounded_rectangle([0, 0, s - 1, s - 1], s // 4, fill=tuple(bg) + (255,))
        pad = s * 0.22
    else:
        pad = s * 0.08
    x0, y0, x1, y1 = pad, pad, s - pad, s - pad
    cx, cy, r = s / 2, s / 2, (x1 - x0) / 2
    if name == 'calendar':
        d.rounded_rectangle([x0, y0 + r * 0.25, x1, y1], r * 0.18, outline=c, width=w)
        d.rectangle([x0, y0 + r * 0.25, x1, y0 + r * 0.7], fill=c)
        for k in (0.3, 0.7):
            d.line([x0 + (x1 - x0) * k, y0, x0 + (x1 - x0) * k, y0 + r * 0.45], fill=c, width=w)
        for i in range(3):
            for j in range(2):
                xx = x0 + (x1 - x0) * (0.25 + 0.25 * i); yy = y0 + r * (1.05 + 0.5 * j)
                d.ellipse([xx - w * 0.8, yy - w * 0.8, xx + w * 0.8, yy + w * 0.8], fill=c)
    elif name == 'drop':
        d.ellipse([cx - r * 0.62, cy - r * 0.1, cx + r * 0.62, y1], fill=c)
        d.polygon([(cx, y0), (cx - r * 0.58, cy + r * 0.2), (cx + r * 0.58, cy + r * 0.2)], fill=c)
    elif name == 'moon':
        d.ellipse([x0, y0, x1, y1], fill=c)
        d.ellipse([x0 + r * 0.55, y0 - r * 0.2, x1 + r * 0.55, y1 - r * 0.2], fill=(0, 0, 0, 0))
    elif name == 'clock':
        d.ellipse([x0, y0, x1, y1], outline=c, width=w)
        d.line([cx, cy, cx, y0 + r * 0.45], fill=c, width=w); d.line([cx, cy, cx + r * 0.45, cy], fill=c, width=w)
    elif name == 'check':
        d.line([(x0 + r * 0.2, cy), (cx - r * 0.15, y1 - r * 0.35), (x1 - r * 0.1, y0 + r * 0.3)], fill=c, width=int(w * 1.6), joint='curve')
    elif name == 'cross':
        d.line([x0 + r * 0.3, y0 + r * 0.3, x1 - r * 0.3, y1 - r * 0.3], fill=c, width=int(w * 1.6))
        d.line([x1 - r * 0.3, y0 + r * 0.3, x0 + r * 0.3, y1 - r * 0.3], fill=c, width=int(w * 1.6))
    elif name == 'user':
        d.ellipse([cx - r * 0.38, y0, cx + r * 0.38, y0 + r * 0.76], fill=c)
        d.pieslice([x0 + r * 0.1, cy + r * 0.05, x1 - r * 0.1, y1 + r * 0.9], 180, 360, fill=c)
    elif name == 'globe':
        d.ellipse([x0, y0, x1, y1], outline=c, width=w)
        d.ellipse([cx - r * 0.45, y0, cx + r * 0.45, y1], outline=c, width=w)
        d.line([x0, cy, x1, cy], fill=c, width=w)
    elif name == 'puzzle':
        d.rounded_rectangle([x0, y0 + r * 0.35, x1 - r * 0.35, y1], r * 0.15, fill=c)
        d.ellipse([cx - r * 0.45, y0, cx + r * 0.05, y0 + r * 0.5], fill=c)
        d.ellipse([x1 - r * 0.55, cy - r * 0.05, x1, cy + r * 0.45], fill=c)
    elif name == 'chat':
        d.rounded_rectangle([x0, y0, x1, y1 - r * 0.4], r * 0.3, fill=c)
        d.polygon([(x0 + r * 0.4, y1 - r * 0.5), (x0 + r * 0.3, y1), (x0 + r * 0.9, y1 - r * 0.5)], fill=c)
    elif name == 'download':
        d.line([cx, y0, cx, cy + r * 0.3], fill=c, width=w)
        d.line([(cx - r * 0.4, cy - r * 0.1), (cx, cy + r * 0.3), (cx + r * 0.4, cy - r * 0.1)], fill=c, width=w, joint='curve')
        d.line([x0, y1 - r * 0.1, x1, y1 - r * 0.1], fill=c, width=w)
    elif name == 'chart':
        for i, hgt in enumerate((0.45, 0.8, 1.2, 1.7)):
            xx = x0 + (x1 - x0) * (0.08 + 0.24 * i)
            d.rounded_rectangle([xx, y1 - r * hgt, xx + (x1 - x0) * 0.16, y1], w // 2, fill=c)
    elif name == 'star':
        pts = []
        for i in range(10):
            a = -math.pi / 2 + i * math.pi / 5; rr = r if i % 2 == 0 else r * 0.45
            pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
        d.polygon(pts, fill=c)
    elif name == 'rocket':
        d.polygon([(cx, y0), (cx + r * 0.38, cy), (cx + r * 0.38, y1 - r * 0.35), (cx - r * 0.38, y1 - r * 0.35), (cx - r * 0.38, cy)], fill=c)
        d.polygon([(cx - r * 0.38, cy + r * 0.2), (x0, y1), (cx - r * 0.38, y1 - r * 0.35)], fill=c)
        d.polygon([(cx + r * 0.38, cy + r * 0.2), (x1, y1), (cx + r * 0.38, y1 - r * 0.35)], fill=c)
        d.ellipse([cx - r * 0.15, cy - r * 0.35, cx + r * 0.15, cy - r * 0.05], fill=(255, 255, 255, 255))
    elif name == 'bolt':
        d.polygon([(cx + r * 0.2, y0), (x0 + r * 0.3, cy + r * 0.1), (cx, cy + r * 0.1), (cx - r * 0.2, y1), (x1 - r * 0.3, cy - r * 0.1), (cx, cy - r * 0.1)], fill=c)
    elif name == 'heart':
        d.ellipse([x0, y0 + r * 0.1, cx + r * 0.05, cy + r * 0.2], fill=c); d.ellipse([cx - r * 0.05, y0 + r * 0.1, x1, cy + r * 0.2], fill=c)
        d.polygon([(x0 + r * 0.06, cy - r * 0.2), (cx, y1), (x1 - r * 0.06, cy - r * 0.2)], fill=c)
    elif name == 'building':
        d.rectangle([x0 + r * 0.2, y0 + r * 0.3, x1 - r * 0.2, y1], fill=c)
        for i in range(3):
            for j in range(3):
                xx = x0 + r * (0.45 + 0.42 * i); yy = y0 + r * (0.55 + 0.42 * j)
                d.rectangle([xx, yy, xx + r * 0.2, yy + r * 0.2], fill=(255, 255, 255, 255))
    elif name == 'flag':
        d.line([x0 + r * 0.2, y0, x0 + r * 0.2, y1], fill=c, width=w)
        d.polygon([(x0 + r * 0.2, y0), (x1, y0 + r * 0.35), (x0 + r * 0.2, cy + r * 0.1)], fill=c)
    return im


# ---------------------------------------------------------------- captions
class Captions:
    """C1 clean phrase captions (+ C1-dark). chs = [(words[(txt,s,e)], start, end)] in scene time."""

    def __init__(self, chs, y=1190, size=58):
        self.chs, self.y, self.size = chs, y, size
        self._cache = {}

    def sprite(self, txt, dark):
        key = (txt, dark)
        if key not in self._cache:
            if dark:
                self._cache[key] = text_img(txt, 'semi', self.size - 4, P['ink'])
            else:
                self._cache[key] = text_img(txt, 'semi', self.size, P['white'], stroke=3, stroke_fill=(35, 35, 40), shadow=8, shadow_alpha=120)
        return self._cache[key]

    def current(self, t):
        for ws, s, e in self.chs:
            if s - 0.04 <= t < e:
                return ' '.join(w[0] for w in ws), s
        return None, None

    def draw(self, cv, t, dark=False, y=None, hide=()):
        txt, s = self.current(t)
        if not txt:
            return
        for a, b in hide:
            if a <= t < b:
                return
        k = ease_out((t - s + 0.04) / 0.12)
        spr = self.sprite(txt, dark)
        sc = min(1.0, 960 / spr.width) * (0.96 + 0.04 * k)
        put(cv, spr, W / 2, y or self.y, sc, alpha=k)


def serif_keyword(cv, t, t0, t1, word, lead=None, cx=W / 2, cy=1150, size=170, col=P['white']):
    """C2: big serif-italic keyword with optional small Inter lead-in line; blur-in."""
    if not (t0 - 0.01 <= t < t1):
        return
    k = ease_out((t - t0) / 0.24)
    ko = clamp((t1 - t) / 0.15)
    spr = _cached_text(word, 'serif', size, col, 0, 10)
    put(cv, spr, cx, cy, 0.94 + 0.06 * k, alpha=k * ko, blur=(1 - k) * 12)
    if lead:
        l = _cached_text(lead, 'semi', 50, col, 3, 8)
        k2 = ease_out((t - t0 + 0.1) / 0.2)
        put(cv, l, cx, cy - spr.height * 0.55 - 10, 1.0, alpha=k2 * ko)


@functools.lru_cache(256)
def _cached_text(txt, kind, size, col, stroke, shadow):
    return text_img(txt, kind, size, col, stroke=stroke, stroke_fill=(35, 35, 40), shadow=shadow, shadow_alpha=120)


@functools.lru_cache(512)
def _letter(ch, kind, size, col, shadow):
    return text_img(ch, kind, size, col, shadow=shadow, shadow_alpha=120, vcrop=False)


def _letters(cv, t, t0, txt, kind, size, col, x0, ytop, stagger=0.03, dur=0.16, ko=1.0, blur=6, shadow=6):
    """Letter-by-letter blur-in on a shared baseline. x0,ytop = top-left of the line box."""
    f = F(kind, size)
    pad = 20 + shadow * 2
    for i, ch in enumerate(txt):
        k = ease_out((t - t0 - i * stagger) / dur)
        if k > 0 and ch != ' ':
            spr = _letter(ch, kind, size, col, shadow)
            # sprite was cropped horizontally to its ink; recover the pen offset
            ink0 = F(kind, size).getbbox(ch)[0]
            put(cv, spr, x0 + f.getlength(txt[:i]) + ink0 - 6, ytop - pad, 1.0, alpha=k * ko, anchor='tl', blur=(1 - k) * blur)


@functools.lru_cache(64)
def pill_sprite(label, icon_name=None, size=46, fill=P['card'], ink=P['ink'], icon_col=P['accent']):
    f = F('bold', size)
    tw = int(f.getlength(label)); ih = size + 26
    iw = ih if icon_name else 0
    w, h = tw + 56 + iw, ih + 8
    im = shadowed(w, h, r=h // 2, fill=fill, shadow=18, alpha=40)
    m = im.info['m']; d = ImageDraw.Draw(im)
    x = m + 28
    if icon_name:
        im.alpha_composite(icon(icon_name, int(size * 1.15), icon_col), (x - 6, m + (h - int(size * 1.15)) // 2))
        x += iw - 4
    d.text((x, m + h / 2 + 1), label, font=f, fill=ink + (255,), anchor='lm')
    return im


def label_pill(cv, t, t0, t1, label, cx=W / 2, cy=1330, icon_name=None):
    """C3 / T16: white pill with optional icon, pops with overshoot."""
    if not (t0 <= t < t1):
        return
    k = pop_scale(t, t0, 0.3) * clamp((t1 - t) / 0.15)
    put(cv, pill_sprite(label, icon_name), cx, cy, k, alpha=clamp(k * 1.5))


# ---------------------------------------------------------------- face-on templates
def scene_label(cv, t, t0, t1, line1, line2=None, x=700, y=560, align='l', col=P['white']):
    """T03 in-scene label: white text beside the head, letter-by-letter reveal."""
    if not (t0 <= t < t1):
        return
    ko = clamp((t1 - t) / 0.25)
    for li, (txt, kind, size) in enumerate(((line1, 'bold', 78), (line2, 'med', 52))):
        if not txt:
            continue
        f = F(kind, size)
        total = f.getlength(txt)
        xx = x if align == 'l' else x - total
        yy = y + li * 100
        lt = t0 + 0.12 + li * 0.25
        _letters(cv, t, lt, txt, kind, size, col, xx, yy, ko=ko)


def top_card(cv, t, t0, t1, draw_fn, w=860, h=440, cy=430):
    """T05: rounded white card in the headroom; draw_fn(card_img, t_local) draws content inside."""
    if not (t0 <= t < t1):
        return
    k = pop_scale(t, t0, 0.3)
    ko = clamp((t1 - t) / 0.2)
    card = shadowed(w, h, r=30)
    m = card.info['m']
    inner = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    draw_fn(inner, t - t0)
    mk = Image.new('L', (w, h), 0); ImageDraw.Draw(mk).rounded_rectangle([0, 0, w - 1, h - 1], 30, fill=255)
    lay = Image.new('RGBA', (w, h), (0, 0, 0, 0)); lay.paste(inner, (0, 0), mk)
    card.alpha_composite(lay, (m, m))
    put(cv, card, W / 2, cy, k * (0.9 + 0.1 * ko), alpha=ko)


def headroom_headline(cv, t, t0, t1, title, sub=None, cy=330, size=112, col=P['white']):
    """T06: big title in the headroom revealed letter by letter with blur; small subtitle."""
    if not (t0 <= t < t1):
        return
    ko = clamp((t1 - t) / 0.2)
    f = F('bold', size)
    total = f.getlength(title)
    sc = min(1.0, 980 / total)
    if sc < 1:
        size = int(size * sc); f = F('bold', size); total = f.getlength(title)
    x0 = W / 2 - total / 2
    _letters(cv, t, t0, title, 'bold', size, col, x0, cy - size * 0.6, stagger=0.035, dur=0.22, ko=ko, blur=10, shadow=8)
    if sub:
        k = ease_out((t - t0 - len(title) * 0.035 - 0.1) / 0.25)
        put(cv, _cached_text(sub, 'med', int(size * 0.42), col, 0, 6), W / 2, cy + size * 0.62, 1.0, alpha=k * ko)


def word_cycle(cv, t, items, cy=330, size=104, col=P['white']):
    """T07: words replace each other in one slot with a vertical blur slide. items=[(t0,t1,word)]."""
    for t0, t1, word in items:
        if t0 <= t < t1:
            k = ease_out((t - t0) / 0.14); ko = clamp((t1 - t) / 0.1)
            put(cv, _cached_text(word, 'bold', size, col, 0, 8), W / 2, cy + (1 - k) * 40 - (1 - ko) * 40, 1.0, alpha=k * ko, blur=(1 - min(k, ko)) * 10)


def ghost_numeral(cv, t, t0, t1, num, cx=W / 2, cy=1250, size=560, alpha=0.24):
    """T13: huge translucent numeral behind the lower third (pair with label_pill)."""
    if not (t0 <= t < t1):
        return
    k = ease_out((t - t0) / 0.3) * clamp((t1 - t) / 0.2)
    spr = _cached_text(str(num), 'xbold', size, P['white'], 0, 0)
    put(cv, spr, cx, cy, 1.08 - 0.08 * k, alpha=alpha * k, blur=(1 - k) * 14)


def light_leak(cv, t, t0, dur=0.3):
    """X2: soft warm flash for section changes."""
    if not (t0 <= t < t0 + dur):
        return
    p = (t - t0) / dur
    a = math.sin(math.pi * p) * 0.85
    lay = _leak_sprite()
    put(cv, lay, W * (0.2 + 0.6 * p), H * 0.45, 1.0, alpha=a)


@functools.lru_cache(1)
def _leak_sprite():
    s = 1600
    yy, xx = np.mgrid[0:s, 0:s].astype(np.float32)
    r = np.sqrt((xx - s / 2) ** 2 + (yy - s / 2) ** 2) / (s / 2)
    a = np.clip(1 - r, 0, 1) ** 1.6
    arr = np.zeros((s, s, 4), np.uint8)
    arr[..., 0], arr[..., 1], arr[..., 2] = 255, 214, 170
    arr[..., 3] = (a * 255).astype(np.uint8)
    return Image.fromarray(arr, 'RGBA').resize((s * 2, int(s * 2.4)))


def band_wipe_mask(p):
    """X3: curved band sweeping top-left -> bottom-right. Returns (reveal_mask, band_mask) float32 HxW for progress p."""
    yy, xx = np.mgrid[0:H:4, 0:W:4].astype(np.float32)
    d = (xx / W) * 0.55 + (yy / H) * 0.45 + 0.08 * np.sin(yy / H * math.pi)
    edge = -0.1 + 1.3 * ease_in_out(p)
    reveal = np.clip((edge - d) / 0.02, 0, 1)
    band = np.clip(1 - np.abs(edge - 0.08 - d) / 0.06, 0, 1)
    up = lambda m: cv2.resize(m, (W, H))
    return up(reveal), up(band)


# ---------------------------------------------------------------- full-screen light inserts
def wordmark(cv, t, t0, text, cy=250, col=P['accent']):
    k = ease_out((t - t0) / 0.25)
    f = F('bold', 58)
    tw = f.getlength(text)
    x = W / 2 - (tw + 80) / 2
    put(cv, icon('chat', 64, col), x + 32, cy, 1.0, alpha=k)
    put(cv, _cached_text(text, 'bold', 58, col, 0, 0), x + 80, cy, 1.0, alpha=k, anchor='l')


def gallery(cv, t, items, card_w=840, card_h=560, cy=900, logo=None):
    """T02: primary-sample gallery card. items=[(t0, rgb_array)] - cards swap with a blur slide."""
    cur = None
    for i, (t0, img) in enumerate(items):
        if t >= t0:
            cur = i
    if logo:
        wordmark(cv, t, items[0][0], logo)
    if cur is None:
        return
    t0, img = items[cur]
    k = ease_out((t - t0) / 0.18)
    spr = _gallery_card(id(img), img, card_w, card_h)
    if cur > 0 and k < 1:
        prev = _gallery_card(id(items[cur - 1][1]), items[cur - 1][1], card_w, card_h)
        put(cv, prev, W / 2 - k * 200, cy, 1.0, alpha=1 - k, blur=k * 8)
        put(cv, spr, W / 2 + (1 - k) * 200, cy, 1.0, alpha=k, blur=(1 - k) * 8)
    else:
        put(cv, spr, W / 2, cy, 0.94 + 0.06 * k if cur == 0 else 1.0, alpha=k if cur == 0 else 1.0)


_GC = {}


def _gallery_card(key, img, w, h):
    if key not in _GC:
        card = shadowed(w, h, r=20, shadow=30, alpha=45)
        card.alpha_composite(rounded_image(img, w, h, 20), (card.info['m'], card.info['m']))
        _GC[key] = card
    return _GC[key]


def icon_tiles(cv, t, tiles, cols=2, tile=300, gap=40, cy=860, group_at=None):
    """T04: white tiles pop one by one. tiles=[(t_pop, icon_name, label, icon_col)]. group_at: time tiles shrink together."""
    n = len(tiles)
    rows = math.ceil(n / cols)
    gw = cols * tile + (cols - 1) * gap; gh = rows * tile + (rows - 1) * gap
    g = 1.0
    if group_at is not None and t > group_at:
        g = 1 - 0.3 * ease_in_out((t - group_at) / 0.4)
    for i, (tp, ic, label, icol) in enumerate(tiles):
        k = pop_scale(t, tp, 0.3)
        if k <= 0:
            continue
        r, c = divmod(i, cols)
        x = W / 2 - gw / 2 + c * (tile + gap) + tile / 2
        y = cy - gh / 2 + r * (tile + gap) + tile / 2
        x = W / 2 + (x - W / 2) * g; y = cy - 60 * (1 - g) / 0.3 + (y - cy) * g
        put(cv, _tile(ic, label, tile, icol), x, y, k * g)


@functools.lru_cache(64)
def _tile(ic, label, s, icol):
    im = shadowed(s, s, r=30, shadow=26, alpha=40)
    m = im.info['m']
    im.alpha_composite(icon(ic, int(s * 0.42), icol), (m + int(s * 0.29), m + int(s * 0.14)))
    ImageDraw.Draw(im).text((m + s / 2, m + s * 0.78), label, font=F('bold', int(s * 0.14)), fill=P['ink'] + (255,), anchor='mm')
    return im


def strike_icon(cv, t, t0, name, cx, cy, size=170, col=P['accent']):
    """Icon that appears, then gets a coral strike-through (e.g. 'nahaya nahi')."""
    k = pop_scale(t, t0, 0.3)
    if k <= 0:
        return
    put(cv, _tile_plain(name, size, col), cx, cy, k)
    p = ease_out((t - t0 - 0.3) / 0.2)
    if p > 0:
        d = ImageDraw.Draw(cv)
        r = size * 0.62
        d.line([cx - r, cy - r, cx - r + 2 * r * p, cy - r + 2 * r * p], fill=P['coral'] + (255,), width=16)


@functools.lru_cache(16)
def _tile_plain(name, size, col):
    im = shadowed(size, size, r=size // 2, shadow=22, alpha=40)
    m = im.info['m']
    im.alpha_composite(icon(name, int(size * 0.55), col), (m + int(size * 0.225), m + int(size * 0.2)))
    return im


def checklist_board(cv, t, title, items, active, t0, cy0=560, gap=150, done=()):
    """T09: cream board, serif title, pill rows. items=[label]; active=index lit; done=indices with a tick."""
    k = ease_out((t - t0) / 0.3)
    put(cv, _cached_text(title, 'serif', 150, P['coral'], 0, 0), W / 2, 330, 1.0, alpha=k)
    for i, lab in enumerate(items):
        ki = ease_out((t - t0 - 0.08 * i) / 0.3)
        is_a = i == active
        spr = _row(lab, is_a, i in done)
        put(cv, spr, W / 2, cy0 + i * gap, 1.0 if is_a else 0.95, alpha=ki * (1 if is_a or i in done else 0.55), blur=0 if (is_a or i in done) else 5)


@functools.lru_cache(64)
def _row(label, active, done):
    w, h = 820, 112
    im = shadowed(w, h, r=24, fill=(255, 250, 244), shadow=20, alpha=35 if active else 18, outline=P['coral'] if active else None, ow=4)
    m = im.info['m']; d = ImageDraw.Draw(im)
    d.text((m + w / 2, m + h / 2), label, font=F('semi', 48), fill=(P['coral'] if active else (150, 120, 110)) + (255,), anchor='mm')
    if done:
        im.alpha_composite(icon('check', 60, P['mint']), (m + w - 90, m + 26))
    return im


def dial_list(cv, t, items, active_times, cx=150, cy=960, R=720):
    """T10: arc on the left with items rotating; ghost numeral behind. active_times=[t for each item]."""
    idx = 0
    for i, ta in enumerate(active_times):
        if t >= ta:
            idx = i
    # smooth rotation between items
    pos = idx
    if idx + 1 < len(active_times):
        pass
    kk = ease_in_out((t - active_times[idx]) / 0.35)
    pos = idx - 1 + kk if idx > 0 else kk * 0 + idx
    d = ImageDraw.Draw(cv)
    d.arc([cx - 2 * R + 60, cy - R, cx + 60, cy + R], -40, 40, fill=P['ink'] + (255,), width=3)
    ghost = _cached_text(str(idx + 1), 'xbold', 700, P['mute'], 0, 0)
    put(cv, ghost, W * 0.62, cy, 1.0, alpha=0.18 * ease_out((t - active_times[idx]) / 0.3), blur=4)
    step = 0.32
    for i, lab in enumerate(items):
        a = (i - pos) * step
        if abs(a) > 0.75:
            continue
        x = cx + 60 - R + R * math.cos(a); y = cy + R * math.sin(a)
        on = i == idx
        d.ellipse([x - 9, y - 9, x + 9, y + 9], fill=(P['ink'] if on else P['mute']) + (255,))
        spr = _cached_text('%d. %s' % (i + 1, lab), 'serif_up', 60, P['ink'] if on else P['mute'], 0, 0)
        put(cv, spr, x + 34, y, 1.0, alpha=1.0 if on else 0.45, anchor='l')


def stacked_windows(cv, t, t0, frames, caption=None, top=480, w=900, h=430, gap=36):
    """T11: 2-3 screen windows stacked on white with a slow drift; serif caption above, word blur-in."""
    for i, img in enumerate(frames):
        k = ease_out((t - t0 - 0.15 * i) / 0.35)
        drift = (t - t0) * 12 * (1 if i % 2 == 0 else -1)
        put(cv, _window(id(img), img, w, h), W / 2 + drift, top + i * (h + gap) + h / 2 + (1 - k) * 60, 1.0, alpha=k)
    if caption:
        words = caption.split()
        f = F('serif', 84); x = W / 2 - f.getlength(caption) / 2
        for i, wd in enumerate(words):
            k = ease_out((t - t0 - 0.2 - i * 0.12) / 0.25)
            put(cv, _cached_text(wd, 'serif', 84, P['ink'], 0, 0), x, top - 110, 1.0, alpha=k, anchor='tl', blur=(1 - k) * 8)
            x += f.getlength(wd + ' ')


_WC = {}


def _window(key, img, w, h):
    if key not in _WC:
        bar = 44
        win = shadowed(w, h + bar, r=16, shadow=30, alpha=38)
        m = win.info['m']; d = ImageDraw.Draw(win)
        d.rounded_rectangle([m, m, m + w, m + bar + 16], 16, fill=(246, 246, 248, 255))
        for i, c in enumerate(((255, 95, 87), (254, 188, 46), (40, 200, 64))):
            d.ellipse([m + 18 + i * 26, m + 14, m + 34 + i * 26, m + 30], fill=c + (255,))
        d.rounded_rectangle([m + 120, m + 10, m + w - 120, m + 34], 12, fill=(232, 232, 236, 255))
        body = rounded_image(img, w, h, 0)
        win.alpha_composite(body, (m, m + bar))
        _WC[key] = win
    return _WC[key]


def feature_bubbles(cv, t, bubbles, center_img=None, t0=0):
    """T12: screenshot centred, coral circles with labels pop around it. bubbles=[(t_pop, label, (x,y))]."""
    if center_img is not None:
        put(cv, _window(id(center_img), center_img, 760, 520), W / 2, H * 0.45, 1.0, alpha=ease_out((t - t0) / 0.3))
    for tp, lab, (x, y) in bubbles:
        k = pop_scale(t, tp, 0.32)
        if k > 0:
            put(cv, _bubble(lab), x, y, k)


@functools.lru_cache(32)
def _bubble(label, r=110):
    s = 2 * r + 40
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    sh = Image.new('L', (s, s), 0); ImageDraw.Draw(sh).ellipse([20, 28, 20 + 2 * r, 28 + 2 * r], fill=60)
    im.putalpha(sh.filter(ImageFilter.GaussianBlur(10)))
    base = Image.new('RGBA', (s, s), (0, 0, 0, 0)); tmp = Image.new('RGBA', (s, s), (0, 0, 0, 0)); tmp.putalpha(im.getchannel('A'))
    base.alpha_composite(tmp); d = ImageDraw.Draw(base)
    d.ellipse([20, 20, 20 + 2 * r, 20 + 2 * r], fill=P['coral'] + (255,))
    lines = label.split('\n')
    for i, ln in enumerate(lines):
        d.text((s / 2, s / 2 + (i - (len(lines) - 1) / 2) * 46), ln, font=F('bold', 40), fill=(255, 255, 255, 255), anchor='mm')
    return base


def before_after(cv, t, t0, left_img, right_img, left_label='Before', right_label='After', bg=None):
    """T14: two cards side by side with labels, over a blurred frame (bg rgb) or light canvas."""
    for i, (img, lab) in enumerate(((left_img, left_label), (right_img, right_label))):
        k = pop_scale(t, t0 + 0.2 * i, 0.32)
        x = W * (0.29 if i == 0 else 0.71)
        put(cv, _gallery_card(id(img), img, 440, 700), x, 980, k)
        put(cv, _cached_text(lab, 'bold', 58, P['ink'], 0, 0), x, 560, 1.0, alpha=clamp(k))


def status_card(cv, t, t0, app, title, rows, badge_from, badge_to, flip_at, cy=880, push=True):
    """T15: UI card (listing / email / post) with a status badge that flips (e.g. In review -> Published)."""
    k = ease_out((t - t0) / 0.3)
    z = 1.0 + (0.05 * clamp((t - t0) / 4.0) if push else 0)
    card = _status_card(app, title, tuple(rows), badge_from if t < flip_at else badge_to, t >= flip_at)
    fl = pop_scale(t, flip_at, 0.3) if t >= flip_at else 1
    put(cv, card, W / 2, cy + (1 - k) * 50, z * (0.98 + 0.02 * fl), alpha=k)


@functools.lru_cache(8)
def _status_card(app, title, rows, badge, good):
    w, h = 900, 700
    im = shadowed(w, h, r=34, shadow=36, alpha=40)
    m = im.info['m']; d = ImageDraw.Draw(im)
    im.alpha_composite(icon('puzzle', 110, P['white'], bg=P['accent']), (m + 50, m + 50))
    d.text((m + 190, m + 78), app, font=F('semi', 38), fill=P['mute'] + (255,), anchor='lm')
    d.text((m + 190, m + 128), title, font=F('bold', 58), fill=P['ink'] + (255,), anchor='lm')
    d.line([m + 50, m + 210, m + w - 50, m + 210], fill=P['line'] + (255,), width=3)
    for i, (k_, v_) in enumerate(rows):
        y = m + 270 + i * 88
        d.text((m + 60, y), k_, font=F('med', 40), fill=P['mute'] + (255,), anchor='lm')
        d.text((m + w - 60, y), v_, font=F('semi', 40), fill=P['ink'] + (255,), anchor='rm')
    col = P['mint'] if good else P['amber']
    f = F('bold', 50); bw = f.getlength(badge) + 110
    bx = m + w / 2 - bw / 2; by = m + h - 150
    d.rounded_rectangle([bx, by, bx + bw, by + 96], 48, fill=tuple(int(c * 0.18 + 255 * 0.82) for c in col) + (255,))
    d.ellipse([bx + 34, by + 36, bx + 58, by + 60], fill=col + (255,))
    d.text((bx + 76, by + 48), badge, font=f, fill=tuple(int(c * 0.75) for c in col) + (255,), anchor='lm')
    return im


def circle_count(cv, t, t0, small, big, n_to, count_t0, count_t1, suffix='', dots=41, cy=1080):
    """T17: two-line headline + coral circle filling with dots while a number counts up."""
    k = ease_out((t - t0) / 0.3)
    put(cv, _cached_text(small, 'med', 52, P['mute'], 0, 0), W / 2, 330, 1.0, alpha=k)
    kb = ease_out((t - t0 - 0.2) / 0.3)
    put(cv, _cached_text(big, 'bold', 104, P['ink'], 0, 0), W / 2, 430, 1.0, alpha=kb, blur=(1 - kb) * 8)
    kc = pop_scale(t, t0 + 0.35, 0.35)
    if kc <= 0:
        return
    R = 330 * kc
    d = ImageDraw.Draw(cv)
    d.ellipse([W / 2 - R - 14, cy - R - 14, W / 2 + R + 14, cy + R + 14], fill=(255, 255, 255, 255))
    d.ellipse([W / 2 - R, cy - R, W / 2 + R, cy + R], fill=P['coral'] + (255,))
    p = clamp((t - count_t0) / max(0.01, count_t1 - count_t0))
    rng = np.random.default_rng(7)
    pts = []
    while len(pts) < dots:
        x, y = rng.uniform(-1, 1, 2)
        if x * x + y * y < 0.72:
            pts.append((x, y))
    for i, (x, y) in enumerate(pts[:int(dots * p)]):
        px, py = W / 2 + x * R, cy + y * R
        d.ellipse([px - 16, py - 16, px + 16, py + 16], fill=(255, 255, 255, 235))
    num = int(round(n_to * ease_out(p)))
    put(cv, _cached_text('%d%s' % (num, suffix), 'xbold', 150, P['white'], 0, 10), W / 2, cy, 1.0, alpha=clamp(kc))


# ---------------------------------------------------------------- screen templates
def screen_window(cv, t, src_rgb, t0=0, top=210, w=1000, focus=None, zoom=1.0, ring=None, crop_top=0):
    """T18: screen recording inside a light browser window; optional zoom toward focus (fx,fy) and highlight ring (x,y,w,h in window px, t_on)."""
    src = src_rgb[crop_top:]
    sh, sw = src.shape[:2]
    h = int(w * sh / sw)
    h = min(h, 1500)
    z = max(1.0, zoom)
    fx, fy = focus or (0.5, 0.5)
    cw, chh = sw / z, sh / z
    x0 = clamp(fx * sw - cw / 2, 0, sw - cw); y0 = clamp(fy * sh - chh / 2, 0, sh - chh)
    crop = cv2.resize(src[int(y0):int(y0 + chh), int(x0):int(x0 + cw)], (w, h), interpolation=cv2.INTER_AREA)
    bar = 50
    win = shadowed(w, h + bar, r=22, shadow=34, alpha=40)
    m = win.info['m']; d = ImageDraw.Draw(win)
    d.rounded_rectangle([m, m, m + w, m + bar + 20], 22, fill=(247, 247, 249, 255))
    for i, c in enumerate(((255, 95, 87), (254, 188, 46), (40, 200, 64))):
        d.ellipse([m + 22 + i * 30, m + 16, m + 40 + i * 30, m + 34], fill=c + (255,))
    d.rounded_rectangle([m + 150, m + 12, m + w - 150, m + 38], 13, fill=(233, 233, 238, 255))
    body = Image.fromarray(crop).convert('RGBA')
    mk = Image.new('L', (w, h), 255); md = ImageDraw.Draw(mk)
    md.rectangle([0, h - 22, w, h], fill=0); md.rounded_rectangle([0, h - 44, w - 1, h - 1], 22, fill=255)
    body.putalpha(mk)
    win.alpha_composite(body, (m, m + bar))
    k = ease_out((t - t0) / 0.3)
    put(cv, win, W / 2, top - m, 1.0, alpha=k, anchor='t')
    if ring:
        rx, ry, rw, rh, ton = ring
        kr = ease_out((t - ton) / 0.25)
        if kr > 0:
            d = ImageDraw.Draw(cv)
            X0 = W / 2 - w / 2 + rx; Y0 = top + bar + ry
            pad = 14 * (1 - kr)
            d.rounded_rectangle([X0 - pad, Y0 - pad, X0 + rw + pad, Y0 + rh + pad], 16, outline=P['accent'] + (int(255 * kr),), width=6)
    return top + bar + h


def split_screen(face_rgb_canvas, top_rgb, seam=960, margin=24):
    """T08: top half = screen/b-roll card on light canvas, bottom half = face (already graded & framed 1080x960)."""
    cv = canvas(P['canvas'])
    card = rounded_image(top_rgb, W - 2 * margin, seam - 2 * margin, 20)
    cv.alpha_composite(card, (margin, margin))
    cv.paste(Image.fromarray(face_rgb_canvas), (0, seam))
    return cv


# ---------------------------------------------------------------- camera
def cam_frame(rgb, zoom, cx, cy, out_cy=None, top_trim=0):
    """Zoom about (cx,cy) without exposing borders; place that point at (W/2,out_cy)."""
    z = max(1.0, zoom)
    src = rgb[top_trim:]
    sh, sw = src.shape[:2]
    cw, chh = sw / z, sh / z
    oy = (out_cy if out_cy is not None else H / 2) / H
    x0 = clamp(cx - cw / 2, 0, sw - cw); y0 = clamp(cy - top_trim - chh * oy, 0, sh - chh)
    return cv2.resize(src[int(y0):int(y0 + chh), int(x0):int(x0 + cw)], (W, H), interpolation=cv2.INTER_LINEAR)


# ---------------------------------------------------------------- audio
SR = 48000


def db(x):
    return 10 ** (x / 20)


def _adsr(n, a=0.01, r=0.3):
    e = np.ones(n)
    na = max(1, int(a * SR)); nr = max(1, int(r * SR))
    e[:na] = np.linspace(0, 1, na)
    e[-nr:] *= np.linspace(1, 0, nr)
    return e


def sfx(name, level_db=-26):
    rng = np.random.default_rng(3)
    g = db(level_db)
    if name == 'whoosh':
        n = int(SR * 0.45); t = np.linspace(0, 1, n)
        noise = rng.standard_normal(n)
        # band-pass sweep via moving average of different widths
        lo = cv2.blur(noise.reshape(1, -1).astype(np.float32), (41, 1)).ravel()
        e = np.sin(np.pi * t) ** 2.5
        out = lo * e
    elif name == 'pop':
        n = int(SR * 0.09); t = np.arange(n) / SR
        out = np.sin(2 * np.pi * (520 + 380 * np.exp(-t * 60)) * t) * np.exp(-t * 45)
    elif name == 'tick':
        n = int(SR * 0.03); t = np.arange(n) / SR
        out = np.sin(2 * np.pi * 2400 * t) * np.exp(-t * 220)
    elif name == 'click':
        n = int(SR * 0.04); t = np.arange(n) / SR
        out = (np.sin(2 * np.pi * 1500 * t) * 0.6 + rng.standard_normal(n) * 0.2) * np.exp(-t * 160)
    elif name == 'shimmer':
        n = int(SR * 1.0); t = np.arange(n) / SR
        out = sum(np.sin(2 * np.pi * f * t + i) * np.exp(-t * (2.5 + i)) for i, f in enumerate((1318.5, 1760, 2217.5, 2637)))
        out *= np.clip(t / 0.03, 0, 1) / 4
    elif name == 'thump':
        n = int(SR * 0.5); t = np.arange(n) / SR
        out = np.sin(2 * np.pi * (48 + 50 * np.exp(-t * 20)) * t) * np.exp(-t * 7)
    elif name == 'riser':
        n = int(SR * 0.9); t = np.linspace(0, 1, n)
        noise = rng.standard_normal(n)
        out = cv2.blur(noise.reshape(1, -1).astype(np.float32), (9, 1)).ravel() * t ** 2 * (1 - np.clip((t - 0.95) / 0.05, 0, 1))
    else:
        raise ValueError(name)
    out = out / (np.abs(out).max() + 1e-9)
    return out * g


def ticks(n, gap, level_db=-32):
    s = sfx('tick', level_db); out = np.zeros(int(SR * gap * n) + len(s))
    for i in range(n):
        j = int(i * gap * SR); out[j:j + len(s)] += s
    return out


# chord voicings (Hz) for a calm major progression: Cmaj7 - Am7 - Fmaj7 - G6
CHORDS = [(130.81, 164.81, 196.0, 246.94), (110.0, 130.81, 164.81, 196.0), (87.31, 130.81, 174.61, 220.0), (98.0, 146.83, 196.0, 246.94)]
MOODS = {'story': dict(pad=1.0, pluck=0.0, pulse=0.0), 'good': dict(pad=0.8, pluck=0.55, pulse=0.0),
         'demo': dict(pad=0.7, pluck=0.35, pulse=0.35), 'launch': dict(pad=1.0, pluck=0.6, pulse=0.3)}


def music_bed(dur, sections, bpm=92, seed=1):
    """sections=[(t_start, mood)] absolute seconds. Returns mono float array at SR, peak ~1."""
    n = int(SR * dur) + SR
    beat = 60 / bpm; bar = beat * 4
    out_layers = {k: np.zeros(n) for k in ('pad', 'pluck', 'pulse')}
    t_all = np.arange(n) / SR
    nb = int(dur / bar) + 2
    for b in range(nb):
        ch = CHORDS[b % 4]
        s0 = int(b * bar * SR); L = int(bar * SR * 1.25)
        L = min(L, n - s0)
        if L <= 0:
            break
        tt = np.arange(L) / SR
        e = np.minimum(1, tt / 0.6) * np.minimum(1, (bar * 1.25 - tt) / 0.6).clip(0)
        pad = sum(np.sin(2 * np.pi * f * tt) * 0.6 + np.sin(2 * np.pi * f * 2.003 * tt) * 0.15 for f in ch)
        out_layers['pad'][s0:s0 + L] += pad * e / len(ch)
        # pluck arpeggio on 8ths
        for i in range(8):
            ps = s0 + int(i * beat / 2 * SR); pl = int(0.5 * SR)
            if ps + pl > n:
                continue
            f = ch[[0, 2, 3, 1, 2, 3, 1, 2][i]] * 2
            tp = np.arange(pl) / SR
            out_layers['pluck'][ps:ps + pl] += (np.sin(2 * np.pi * f * tp) + 0.3 * np.sin(2 * np.pi * 2 * f * tp)) * np.exp(-tp * 9) * 0.35
        for i in range(4):
            ps = s0 + int(i * beat * SR); pl = int(0.18 * SR)
            if ps + pl > n:
                continue
            tp = np.arange(pl) / SR
            out_layers['pulse'][ps:ps + pl] += np.sin(2 * np.pi * ch[0] / 2 * tp) * np.exp(-tp * 18) * 0.6
    # mood automation with 1.5s crossfades
    secs = sorted(sections)
    mix = np.zeros(n)
    for layer in out_layers:
        g = np.zeros(n)
        for i, (ts, mood) in enumerate(secs):
            te = secs[i + 1][0] if i + 1 < len(secs) else dur + 1
            a, b = int(ts * SR), min(n, int(te * SR))
            g[a:b] = MOODS[mood][layer]
        g = _smooth(g, int(1.5 * SR))
        mix += out_layers[layer] * g
    # gentle low-pass (moving average) to keep it soft
    mix = _smooth(mix, 6)
    fade = np.minimum(1, t_all / 1.0)
    return mix / (np.abs(mix).max() + 1e-9) * fade


def _smooth(x, k):
    """Centred moving average via cumulative sum (fast for long windows)."""
    k = max(1, int(k))
    c = np.cumsum(np.pad(x.astype(np.float64), (k // 2 + 1, k - k // 2)))
    return (c[k:k + len(x)] - c[:len(x)]) / k


def speech_envelope(voice, win=0.05):
    hop = int(SR * win)
    rms = np.sqrt(_smooth(voice ** 2, hop) + 1e-12)
    thr = np.percentile(rms, 60) * 0.5
    on = (rms > thr).astype(np.float32)
    k = int(0.25 * SR)
    return np.clip(_smooth(on, k) * 1.5, 0, 1)


def mix_audio(voice, music, sfx_events, music_db=-12, duck_db=-3):
    """voice: mono float at SR (peak-normalised by caller). music: same length or longer. sfx_events=[(t, array)]."""
    n = len(voice)
    mus = music[:n] if len(music) >= n else np.pad(music, (0, n - len(music)))
    vr = np.sqrt(np.mean(voice ** 2) + 1e-12); mr = np.sqrt(np.mean(mus ** 2) + 1e-12)
    mus = mus / mr * vr * db(music_db)
    envs = speech_envelope(voice)
    mus = mus * (1 - (1 - db(duck_db)) * envs)
    out = voice + mus
    for t0, s in sfx_events:
        i = int(t0 * SR)
        if i >= n:
            continue
        seg = s[:n - i]
        out[i:i + len(seg)] += seg * vr / 0.1
    peak = np.abs(out).max()
    if peak > 0.98:
        out = out / peak * 0.98
    return out


def read_audio(path, ff):
    import subprocess
    raw = subprocess.run([ff, '-v', 'quiet', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'], capture_output=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768


def write_wav(path, x):
    st = np.repeat((np.clip(x, -1, 1) * 32767).astype(np.int16)[:, None], 2, 1)
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(st.tobytes())
