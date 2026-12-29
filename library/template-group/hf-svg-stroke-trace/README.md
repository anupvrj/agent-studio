# SVG Stroke Trace

![preview](preview.webp)

An authored SVG path draws from its measured length, holds with subtle drift, and optionally fills when the path is closed.

- **Id:** `hf-svg-stroke-trace` · **Category:** reveal · **Shape:** 16:9 (1920x1080) · **Length:** 3.5 s
- **From:** HyperFrames registry (HyperFrames registry: svg-stroke-trace)

## When to use it

Use it for bringing one element in.

- reveal

## How to fill it

`svg-stroke-trace.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="svg-stroke-trace.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `path` | string | M 92 328 C 178 142 292 138 366 276 C 430 396 500 414 558… | SVG path data for the authored mark. |
| `stroke_width` | number | 12 | Width of the traced stroke in SVG viewBox units. |
| `accent` | enum: green, blue, violet | green | Color used by the trace and optional fill. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the finished mark holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.28, 0.88, 1.47, 2.1, 2.73, 3.29 s
- `preview.webp`: looping preview, played at 1.17x
