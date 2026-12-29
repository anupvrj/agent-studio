# Cut the Curve

![preview](preview.webp)

A velocity-matched directional hard cut: the outgoing subject accelerates with power4.in, swaps at peak velocity, and the incoming subject continues in the same direction with power4.out.

- **Id:** `hf-cut-the-curve` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 1 s
- **From:** HyperFrames registry (HyperFrames registry: cut-the-curve)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

- bridge
- demonstrate

## How to fill it

`cut-the-curve.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="cut-the-curve.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `subject` | enum: cursor, card, scene | cursor | Visual payload used on both sides of the cut. |
| `direction` | enum: left, right, up, down | left | Shared screen direction for outgoing and incoming travel. |
| `cutFraction` | number | 0.33 | Normalized point where the hard cut swaps subjects. |
| `blurPx` | number | 12 | Blur in pixels shared by both subjects at the cut seam. |
| `exit` | enum: none, fade, up | none | Optional departure of the incoming subject. Default none: it rests until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.08, 0.25, 0.42, 0.6, 0.78, 0.9 s
- `preview.webp`: looping preview
