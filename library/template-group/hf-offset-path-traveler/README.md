# Offset Path Traveler

![preview](preview.webp)

A slotted traveler follows an authored path with tangent rotation, curved entry, and curved exit.

- **Id:** `hf-offset-path-traveler` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: offset-path-traveler)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`offset-path-traveler.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="offset-path-traveler.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `path` | string | M -90 390 C 150 490 190 70 430 185 C 650 300 720 105 850… | SVG path data authored in a 1000 by 500 route viewBox. |
| `traveler_label` | string | Live preview | Text displayed inside the default traveler chip. |
| `accent` | enum: green, blue, violet | green | Color used by the traveler and route. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
