# Physical Exit

![preview](preview.webp)

A card exits with physical momentum in toss, drop, or slide mode, carrying acceleration and rotation through the final offscreen pose without fading.

- **Id:** `hf-physical-exit` · **Category:** motion-element · **Shape:** 16:9 (1920x1080) · **Length:** 3 s
- **From:** HyperFrames registry (HyperFrames registry: physical-exit)

## When to use it

Use it for a small move inside a bigger scene.

- exit

## How to fill it

`physical-exit.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="physical-exit.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `mode` | enum: toss, drop, slide | toss | Physical behavior used to carry the card offscreen. |
| `text` | string | Later | Word displayed on the exiting card. |
| `accent` | enum: green, blue, violet | green | Color applied to the card edge. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.24, 0.75, 1.26, 1.8, 2.34, 2.82 s
- `preview.webp`: looping preview
