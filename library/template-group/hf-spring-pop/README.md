# Spring Pop

![preview](preview.webp)

A badge pops in from a visible near-rest scale, overshoots full size once, and settles cleanly.

- **Id:** `hf-spring-pop` · **Category:** effect · **Shape:** 16:9 (1920x1080) · **Length:** 2 s
- **From:** HyperFrames registry (HyperFrames registry: spring-pop)

## When to use it

Use it for a texture or look on top of another scene.

- reveal

## How to fill it

`spring-pop.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="spring-pop.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `overshoot` | number | 1.7 | Strength passed to the back.out entrance curve. |
| `fromScale` | number | 0.9 | Scale at the start of the entrance. |
| `text` | string | New | Text displayed inside the badge. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.16, 0.5, 0.84, 1.2, 1.56, 1.88 s
- `preview.webp`: looping preview
