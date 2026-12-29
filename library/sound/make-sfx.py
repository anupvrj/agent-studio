"""Makes whoosh-02, riser-02 and clatter-02 from noise and sine waves, so they are free for anyone to use and share.
Run: python3 library/sound/make-sfx.py   (needs numpy)"""
import os, wave
import numpy as np

SR = 44100; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sfx'); rng = np.random.default_rng(7)


def band(n, centre, width):
    """Noise whose colour moves: `centre` is a frequency for every sample. Overlapping windows, filtered one by one."""
    size, hop = 2048, 512; win = np.hanning(size); out = np.zeros(n + size); f = np.fft.rfftfreq(size, 1 / SR)
    noise = rng.standard_normal(n + size)
    for i in range(0, n, hop):
        c = centre[min(i, n - 1)]; gain = np.exp(-0.5 * (np.log2(np.maximum(f, 1) / c) / width) ** 2)
        out[i:i + size] += np.fft.irfft(np.fft.rfft(noise[i:i + size] * win) * gain, size) * win
    return out[:n]


def save(name, x):
    fade = int(SR * 0.004); x = x.copy(); x[:fade] *= np.linspace(0, 1, fade); x[-fade:] *= np.linspace(1, 0, fade)
    x = x / np.abs(x).max() * 10 ** (-6 / 20)
    with wave.open(os.path.join(OUT, name + '.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())


t = np.linspace(0, 1, int(SR * 0.6)); save('whoosh-02', band(len(t), 350 * 2 ** (3.2 * np.sin(np.pi * t)), 0.7) * np.sin(np.pi * t ** 0.8) ** 2)
t = np.linspace(0, 1, int(SR * 1.2)); sweep = np.sin(2 * np.pi * np.cumsum(160 * 2 ** (2 * t)) / SR)
air = band(len(t), 300 * 2 ** (4 * t), 0.6); save('riser-02', (air / np.abs(air).max() + 0.25 * sweep) * t ** 2.2)
x = np.zeros(int(SR * 0.9))
for k, at in enumerate(np.cumsum([0, .07, .06, .09, .05, .08, .10, .06])):
    d = np.arange(int(SR * 0.09)) / SR; hit = sum(np.sin(2 * np.pi * f * rng.uniform(.9, 1.1) * d) * np.exp(-d * r) for f, r in ((900, 70), (1750, 95), (3100, 140)))
    hit += rng.standard_normal(len(d)) * np.exp(-d * 260) * 1.2; i = int(at * SR); x[i:i + len(d)] += hit * 0.85 ** k
save('clatter-02', x)
