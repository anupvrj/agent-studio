# Headline Slam

![preview](preview.webp)

A heavyweight headline scales down into frame, lands with a deterministic three-frame shake, holds with subtle drift, and whips upward on exit.

- **Id:** `hf-headline-slam` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 3.5 s
- **From:** HyperFrames registry (HyperFrames registry: headline-slam)

## When to use it

Use it for one short line said big.

- emphasize

## How to fill it

`headline-slam.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="headline-slam.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | string | Ship it today | Text displayed as the headline. |
| `accent_word_index` | number | 1 | Zero-based word index to color. Out of range leaves the headline unaccented. |
| `accent` | enum: green, blue, violet | green | Color applied to the selected word. |
| `shadow` | boolean | true | Drop shadow cast under the headline. On by default; set false for a flat matte look. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.28, 0.88, 1.47, 2.1, 2.73, 3.29 s
- `preview.webp`: looping preview, played at 1.17x
