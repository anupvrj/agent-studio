# Device Frame Stage

![preview](preview.webp)

A phone or tablet mockup staged as a physical scene prop with a screen slot for arbitrary reconstructed UI, rising onto the stage, settling, and holding an idle float

- **Id:** `hf-device-frame-stage` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: device-frame-stage)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`device-frame-stage.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="device-frame-stage.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `device` | enum: phone, tablet | phone | Device kind |
| `cutout` | enum: none, island, notch | none | Camera cutout |
| `body` | enum: graphite, silver | graphite | Body material |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
