# Conic Progress Ring

![preview](preview.webp)

A token-driven conic progress ring whose angular fill and center count settle together from one registered percentage.

- **Id:** `hf-conic-progress-ring` · **Category:** chart · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: conic-progress-ring)

## When to use it

Use it for a comparison or change in numbers.

- prove
- demonstrate

## How to fill it

`conic-progress-ring.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="conic-progress-ring.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `progress` | number | 100 | Target angular fill from 0 to 100. |
| `thickness` | number | 12 | Ring stroke thickness as a percent of the ring radius. |
| `label` | string | 100 | Numeric target shown in the center and counted in sync with the fill. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
