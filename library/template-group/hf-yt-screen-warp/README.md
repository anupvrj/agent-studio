# On-Screen Display Effect

![preview](preview.webp)

Grid, scanline, vignette, and sheen overlay plus a 3D-warp wrapper class that makes footage read as if playing on a physical display

- **Id:** `hf-yt-screen-warp` · **Category:** background · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: yt-screen-warp)

## When to use it

Use it for the layer behind your own text or footage.

## How to fill it

`yt-screen-warp.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="yt-screen-warp.html"` and set values in `data-variable-values`.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
