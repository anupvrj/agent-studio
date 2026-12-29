# Halftone Field

![preview](preview.webp)

A full-bleed halftone light field: a grid of dots whose size and colour track a slow flowing simplex-noise field, so broad bands of light sweep across a mostly-black frame like a giant LED wall showing a plasma. Built to run under type.

- **Id:** `hf-halftone-field` · **Category:** background · **Shape:** 16:9 (1920x1080) · **Length:** 10 s
- **From:** HyperFrames registry (HyperFrames registry: halftone-field)

## When to use it

Use it for the layer behind your own text or footage.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `frequency` | number | 2 | Field frequency |
| `speed` | number | 5 | Flow speed |
| `cellSize` | number | 54 | Cell size |
| `gamma` | number | 12 | Gamma (midtone crush) |
| `paletteBias` | number | 2 | Palette bias |
| `palette1` | color | #00AAFF | Palette stop 1 (lows) |
| `palette2` | color | #C2FF67 | Palette stop 2 |
| `palette3` | color | #6600FF | Palette stop 3 |
| `palette4` | color | #000000 | Palette stop 4 (crests) |
| `background` | color | #000000 | Background |
| `quantize` | boolean | false | Quantise to 30fps (stepped) |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.8, 2.5, 4.2, 6, 7.8, 9.4 s
- `preview.webp`: looping preview, played at 2x
