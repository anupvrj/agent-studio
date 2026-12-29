# Echo Trail

![preview](preview.webp)

A moving element renders with N ghosted copies of itself at t minus i times delta, opacity stepped down per ghost; one traversal, echoes collapsing into the settled element at rest.

- **Id:** `hf-echo-trail` · **Category:** motion-element · **Shape:** 16:9 (1920x1080) · **Length:** 3.5 s
- **From:** HyperFrames registry (HyperFrames registry: echo-trail)

## When to use it

Use it for a small move inside a bigger scene.

- demonstrate

## How to fill it

`echo-trail.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="echo-trail.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `echoes` | number | 4 | Ghost copy count, clamped 2 to 6. |
| `delta` | number | 0.09 | Lag between successive ghosts in seconds, clamped 0.03 to 0.3. |
| `path` | enum: sweep, rise, arc | sweep | Authored traversal preset. |
| `accent` | enum: green, blue, violet | green | Subject accent color: green rides --brand, blue rides --accent, violet rides --accent-2. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the settled element holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.28, 0.88, 1.47, 2.1, 2.73, 3.29 s
- `preview.webp`: looping preview, played at 1.17x
