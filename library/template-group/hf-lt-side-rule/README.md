# Lower Third — Side Rule

![preview](preview.webp)

Cardless lower third with a vertical accent bar; condensed display name + mono role, text-shadowed for footage

- **Id:** `hf-lt-side-rule` · **Category:** lower-third · **Shape:** 16:9 (1920x1080) · **Length:** 4.8 s
- **From:** HyperFrames registry (HyperFrames registry: lt-side-rule)

## When to use it

Use it for naming a person, place or source over footage.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.39, 1.21, 2.03, 2.9, 3.77, 4.54 s
- `preview.webp`: looping preview, played at 1.61x
