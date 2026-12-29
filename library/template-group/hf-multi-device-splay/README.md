# Multi Device Splay

![preview](preview.webp)

Phone, tablet, and desktop product mockups fan from a centered stack into a proud splayed arrangement with a subtle idle float.

- **Id:** `hf-multi-device-splay` · **Category:** 3d · **Shape:** 16:9 (1920x1080) · **Length:** 4.5 s
- **From:** HyperFrames registry (HyperFrames registry: multi-device-splay)

## When to use it

Use it for one hero object.

- demonstrate

## How to fill it

`multi-device-splay.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="multi-device-splay.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `accent` | enum: green, blue, violet | blue | Shared accent color used by all three product screens. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.36, 1.13, 1.89, 2.7, 3.51, 4.23 s
- `preview.webp`: looping preview, played at 1.5x
