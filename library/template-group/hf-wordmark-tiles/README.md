# Wordmark Tiles

![preview](preview.webp)

A wordmark resolves from deterministic color noise into correctly cropped glyph tiles through a spatially modulated GSAP wave.

- **Id:** `hf-wordmark-tiles` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 6.5 s
- **From:** HyperFrames registry (HyperFrames registry: wordmark-tiles)

## When to use it

Use it for one short line said big.

- reveal

## How to fill it

`wordmark-tiles.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="wordmark-tiles.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | string | LAUNCH | Text resolved by the tile wave. |
| `columns` | number | 12 | Number of columns in the wordmark tile grid. |
| `waveStagger` | number | 40 | Delay between tile reveals in spatial wave order. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.52, 1.63, 2.73, 3.9, 5.07, 6.11 s
- `preview.webp`: looping preview, played at 2x
