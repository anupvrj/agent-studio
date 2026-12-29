# Curtain Reveal

![preview](preview.webp)

Two pleated stage curtains gather outward from center, the way real velvet bunches at the tieback, revealing the stage underneath. A static pelmet frames the top; a soft spotlight can bloom in as they part.

- **Id:** `hf-curtain-reveal` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 2.4 s
- **From:** HyperFrames registry (HyperFrames registry: curtain-reveal)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

## How to fill it

`curtain-reveal.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="curtain-reveal.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `tone` | enum: red, burgundy, navy, forest | burgundy | Curtain color. |
| `pelmet` | enum: on, off | on | Static valance framing the top of the stage. |
| `spotlight` | enum: on, off | on | Soft glow blooming over the stage as the curtains part. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.19, 0.6, 1.02, 1.45, 1.89, 2.27 s
- `preview.webp`: looping preview
