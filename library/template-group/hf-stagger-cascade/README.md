# Stagger Cascade

![preview](preview.webp)

A responsive grid of tile cards that fades and travels into place with an evenly spaced per-item GSAP stagger. The ordered cascade is the only visual mechanic.

- **Id:** `hf-stagger-cascade` · **Category:** effect · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: stagger-cascade)

## When to use it

Use it for a texture or look on top of another scene.

- exhibit

## How to fill it

`stagger-cascade.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="stagger-cascade.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `itemCount` | number | 6 | Number of tiles in the responsive grid. |
| `stagger` | number | 60 | Delay between consecutive tile entrances. |
| `direction` | enum: up, down, left, right | up | Direction each tile travels into its resting position. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
