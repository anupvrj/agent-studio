# Dynamic Grid

![preview](preview.webp)

A responsive animated grid background driven by CSS variables for SaaS, code, and data scenes

- **Id:** `hf-dynamic-grid` · **Category:** background · **Shape:** 16:9 (1920x1080) · **Length:** 6 s
- **From:** HyperFrames registry (HyperFrames registry: dynamic-grid)

## When to use it

Use it for the layer behind your own text or footage.

## How to fill it

`dynamic-grid.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `density` | enum: fine, standard, coarse | standard | Cell size of the grid: fine reads as graph paper, coarse as a few large panels. |
| `weight` | enum: hairline, standard, bold | hairline | Thickness of the grid lines, from a hairline rule to a bold structural grid. |
| `tone` | enum: neutral, green, blue, violet | neutral | Line colour: neutral is the translucent white the original ships with, and the accents ride --brand, --accent and --accent-2. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.48, 1.5, 2.52, 3.6, 4.68, 5.64 s
- `preview.webp`: looping preview, played at 2x
