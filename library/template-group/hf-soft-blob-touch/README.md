# Soft Blob Touch

![preview](preview.webp)

A granular soft blob idles with slow internal drift; a scripted touch dot decel-arrives, the blob deforms toward it with an attraction bulge, then recovers with a velocity-preserving spring. No hard edges anywhere.

- **Id:** `hf-soft-blob-touch` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: soft-blob-touch)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`soft-blob-touch.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="soft-blob-touch.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `touch_x` | number | 66 | Touch point, percent of host width. |
| `touch_y` | number | 38 | Touch point, percent of host height. |
| `touch_at` | number | 1.6 | Seconds from mount start when the dot makes contact. |
| `grain` | enum: fine, coarse | fine | Speck register for the granular body. |
| `accent` | enum: green, blue, violet | green | Body tint: green rides --brand, blue rides --accent, violet rides --accent-2. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the settled blob holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
