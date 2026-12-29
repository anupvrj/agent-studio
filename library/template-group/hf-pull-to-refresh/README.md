# Pull to Refresh

![preview](preview.webp)

A mobile list pulls through nonlinear rubber-band resistance, arms at a threshold, commits to a bounded loading indicator, then snaps exactly back to rest.

- **Id:** `hf-pull-to-refresh` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: pull-to-refresh)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`pull-to-refresh.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="pull-to-refresh.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `pullDistance` | number | 120 | Raw pull distance before nonlinear rubber-band resistance. |
| `spinnerStyle` | enum: arrow, dots, ring | ring | Refresh indicator geometry and loading motion. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
