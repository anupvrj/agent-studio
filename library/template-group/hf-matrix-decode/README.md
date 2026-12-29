# Matrix Decode

![preview](preview.webp)

Random scramble resolves left-to-right into the target text.

- **Id:** `hf-matrix-decode` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: matrix-decode)

## When to use it

Use it for one short line said big.

## How to fill it

`matrix-decode.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | string | HYPERFRAMES | Word the scramble resolves into. One scrambling cell per character, up to 32. |
| `accent` | enum: green, blue, violet | green | Colour family of the cells and their glow. |
| `size` | number | 64 | Type size of the cells in pixels. Cell width follows it. |
| `glow` | enum: none, standard, strong | standard | Strength of the halo behind the cells, from none to a heavy bloom. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
