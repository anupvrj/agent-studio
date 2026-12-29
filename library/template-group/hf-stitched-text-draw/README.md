# Stitched Text Draw

![preview](preview.webp)

Text drawn as thread stitches: a single-stroke display alphabet draws via attribute-driven dashoffset with stitch-tuned dash patterns, seeded angle jitter, needle-hole dots, a leading needle, and a thread-tail overshoot per letter.

- **Id:** `hf-stitched-text-draw` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: stitched-text-draw)

## When to use it

Use it for one short line said big.

- reveal

## How to fill it

`stitched-text-draw.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="stitched-text-draw.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | string | STITCH | Uppercased A-Z 0-9 and space, clamped to 12 characters. |
| `stitch` | enum: fine, coarse | fine | Dash/gap scale, thread width, and jitter amplitude. |
| `accent` | enum: green, blue, violet | green | Thread color: green rides --brand, blue rides --accent, violet rides --accent-2. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the stitched word holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
