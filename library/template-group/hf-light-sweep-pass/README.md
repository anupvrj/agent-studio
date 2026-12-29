# Light Sweep Pass

![preview](preview.webp)

A traveling key light re-shades a slotted scene: a soft diagonal gradient band crosses the frame once while every per-element highlight and shadow shifts in lockstep (all driven by one --light-x property), then the light settles into a resting key. Quiet, expensive-feeling; the scene itself never moves. Callers fill the named scene slot; a token hero-and-cards default renders when it is left empty.

- **Id:** `hf-light-sweep-pass` · **Category:** effect · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: light-sweep-pass)

## When to use it

Use it for a texture or look on top of another scene.

- texture

## How to fill it

`light-sweep-pass.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="light-sweep-pass.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `angle` | number | 115 | Band and highlight gradient angle in degrees. |
| `sweep_at` | number | 0.9 | Seconds after mount start when the band starts crossing. |
| `strength` | enum: subtle, standard | standard | Band opacity and highlight bloom multiplier. |
| `accent` | enum: green, blue, violet | green | Tint inside the band and the highlight blooms. |
| `exit` | enum: none, fade, up | none | Outgoing transition. None holds the settled key. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
