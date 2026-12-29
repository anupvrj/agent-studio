# Weight Wave

![preview](preview.webp)

A crest of thickness travels along a headline: each character swells from light to black and leans forward as the wave passes, driven by the wght and slnt variable-font axes rather than by transforms.

- **Id:** `hf-weight-wave` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 6 s
- **From:** HyperFrames registry (HyperFrames registry: weight-wave)

## When to use it

Use it for one short line said big.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | string | PRESSURE MOVES THROUGH TYPE | Headline |
| `color` | color | #f5f5f7 | Text color |
| `background` | color | #0b0b0d | Background |
| `weightFrom` | number | 400 | Weight (rest) |
| `weightTo` | number | 1000 | Weight (crest) |
| `crestWidth` | number | 4 | Crest width |
| `sweepSpeed` | number | 0.5 | Sweep speed |
| `slant` | number | -12 | Slant at crest |
| `direction` | enum: ltr, rtl | ltr | Direction |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.48, 1.5, 2.52, 3.6, 4.68, 5.64 s
- `preview.webp`: looping preview, played at 2x
