# Gallery Tunnel (vertical)

![preview](preview.webp)

An infinite corridor of panels: a square tunnel receding to a vanishing point, its floor, ceiling and walls tiled with saturated colour slabs and caller-supplied images that swell toward camera and exit past you, the far end dissolving into fog.

- **Id:** `v-gallery-tunnel` · **Category:** background · **Shape:** 9:16 (1080x1920) · **Length:** 12 s
- **From:** HyperFrames, made vertical (made from hf-gallery-tunnel)

## When to use it

Use it for the layer behind your own text or footage.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `images` | string |  | Image slots: comma-separated paths, tiled into the panels (e.g. assets/shot-1.png,assets/shot-2.png) |
| `imageMix` | number | 0.5 | Image share of filled slots (0 = all colour, 1 = all images) |
| `speed` | number | 3 | Flight speed |
| `palette` | string | #FF6A00,#AB54F7,#EA3737,#0072E3,#00AA3C,#FFB200 | Slab palette: comma-separated hex colours |
| `grid` | number | 2 | Grid density: slots per wall face per axis (2 = 4 per face, 16 per segment) |
| `fill` | number | 0.5 | Slot fill rate |
| `fog` | number | 14.25 | Fog distance: depth at which the corridor reaches pure backdrop |
| `edgeColor` | color | #B0B0B0 | Edge line colour |
| `edgeOpacity` | number | 0.5 | Edge line opacity |
| `backdrop` | color | #000000 | Backdrop and fog colour |

## Style

Already laid out for 1080x1920. Match its background and accent to the scenes around it, and keep key text out of the top 220 px and bottom 420 px.

The landscape scene is enlarged and centred. Reframe it with the scale and offsets in design.html; its content is in scene.html.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.96, 3, 5.04, 7.2, 9.36, 11.28 s
- `preview.webp`: looping preview, played at 2x
