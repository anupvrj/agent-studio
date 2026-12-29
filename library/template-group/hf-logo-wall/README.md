# Logo Wall

![preview](preview.webp)

A trusted-by wall of placeholder lettermark logos that fades and scales into place with a deterministic per-cell stagger.

- **Id:** `hf-logo-wall` · **Category:** social-overlay · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: logo-wall)

## When to use it

Use it for a post, comment or follow prompt.

- prove

## How to fill it

`logo-wall.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="logo-wall.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `rows` | number | 3 | Number of logo rows in the wall. |
| `cols` | number | 5 | Number of logo columns in the wall. |
| `stagger` | number | 45 | Delay between consecutive logo cell entrances. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
