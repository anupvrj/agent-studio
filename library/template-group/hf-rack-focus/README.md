# Rack Focus

![preview](preview.webp)

A focus pull with real aperture bokeh: the focal plane travels from a near subject to a far one, so one resolves as the other blows into hard-edged polygon discs that clip to a cat's eye toward the corners. A focus pull only reads against content at two clearly separated depths, so this block carries its own depth-layered night exterior and puts both subject depths on variables.

- **Id:** `hf-rack-focus` · **Category:** camera · **Shape:** 16:9 (1920x1080) · **Length:** 6 s
- **From:** HyperFrames registry (HyperFrames registry: rack-focus)

## When to use it

Use it for moving through a still image or a scene.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `nearfocus` | number | 1.2 | Near focal distance |
| `farfocus` | number | 80 | Far focal distance |
| `focallength` | number | 85 | Focal length |
| `aperture` | number | 1.8 | Aperture (f-number) |
| `blades` | number | 6 | Aperture blades (bokeh shape) |
| `catseye` | number | 0.62 | Cat eye clipping at the corners |
| `pullstart` | number | 1.2 | Pull start |
| `pullduration` | number | 3.2 | Pull duration |
| `pullease` | string | power2.inOut | Pull easing (GSAP ease) |
| `bokeh` | number | 1 | Bokeh exposure |
| `backdrop` | color | #05060a | Backdrop |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.48, 1.5, 2.52, 3.6, 4.68, 5.64 s
- `preview.webp`: looping preview, played at 2x
