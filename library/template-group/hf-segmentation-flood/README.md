# Segmentation Flood

![preview](preview.webp)

Machine-vision read of a slotted subject: translucent accent segmentation masks flood on in quantized scanline steps, each region gets a thin bracket and mono label chip, a deterministic 2-frame HUD flicker rides the pass, then the labeled read settles clean.

- **Id:** `hf-segmentation-flood` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 4.5 s
- **From:** HyperFrames registry (HyperFrames registry: segmentation-flood)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`segmentation-flood.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="segmentation-flood.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `regions` | string | Figure, Signal, Ground | Comma-separated region labels; 2 to 4 are used, one translucent mask + bracket + mono chip each. |
| `flood_at` | number | 0.8 | Seconds from mount start when the segmentation pass begins. Clamped so the pass and any exit stay inside the clip. |
| `flicker` | enum: on, off | on | Deterministic 2-frame HUD luminance toggle riding the flood pass. |
| `accent` | enum: green, blue, violet | green | Mask, bracket, and chip color: green rides --brand, blue rides --accent, violet rides --accent-2. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the labeled read holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.36, 1.13, 1.89, 2.7, 3.51, 4.23 s
- `preview.webp`: looping preview, played at 1.5x
