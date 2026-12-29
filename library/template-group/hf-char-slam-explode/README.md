# Char Slam Explode

![preview](preview.webp)

Headline glyphs hold in a deterministic scatter, then reassemble with an overshooting slam and a three-frame landing shake.

- **Id:** `hf-char-slam-explode` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 3.5 s
- **From:** HyperFrames registry (HyperFrames registry: char-slam-explode)

## When to use it

Use it for one short line said big.

- emphasize

## How to fill it

`char-slam-explode.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="char-slam-explode.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | string | Impact | Text split into glyphs for the scatter and slam. |
| `accent` | enum: green, blue, violet | green | Headline and glow color. |
| `spread` | enum: tight, wild | tight | Distance and rotation of the scattered glyphs. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.28, 0.88, 1.47, 2.1, 2.73, 3.29 s
- `preview.webp`: looping preview, played at 1.17x
