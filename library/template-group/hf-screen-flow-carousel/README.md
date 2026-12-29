# Screen Flow Carousel

![preview](preview.webp)

Two to five app screens ride a horizontal rail: one primary at center, neighbors receded, advancing on cues with a velocity-matched throw and a smooth long-tail catch while a mono caption swaps with each advance. Screens are slots with token skeleton defaults.

- **Id:** `hf-screen-flow-carousel` · **Category:** carousel · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: screen-flow-carousel)

## When to use it

Use it for several images or products in one scene.

- feature-tour

## How to fill it

`screen-flow-carousel.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="screen-flow-carousel.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `screens` | number | 3 | How many screens ride the rail. |
| `captions` | string |  | Comma-separated caption per screen. Blank entries use the authored defaults. |
| `cues` | string |  | Comma-separated advance times in seconds from mount start. Blank entries use the authored even rhythm. |
| `accent` | enum: green, blue, violet | green | Token the active ring, caption dot, and skeleton accents ride. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the final screen holds until the cut. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
