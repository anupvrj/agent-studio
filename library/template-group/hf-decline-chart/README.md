# Decline Chart

![preview](preview.webp)

A metric line draws downward as its value counts down and the ambient background darkens in lockstep.

- **Id:** `hf-decline-chart` · **Category:** chart · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: decline-chart)

## When to use it

Use it for a comparison or change in numbers.

- agitate

## How to fill it

`decline-chart.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="decline-chart.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `label` | string | Retention | Label shown above the declining value. |
| `start_value` | number | 82 | Metric value at the start of the decline. |
| `end_value` | number | 34 | Metric value at the bottom of the decline. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
