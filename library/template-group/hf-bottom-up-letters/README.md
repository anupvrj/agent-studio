# Bottom Up Letters

![preview](preview.webp)

Splits text into letters and reveals each glyph from below with deterministic staggered timing

- **Id:** `hf-bottom-up-letters` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: bottom-up-letters)

## When to use it

Use it for one short line said big.

## How to fill it

`bottom-up-letters.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `unit` | enum: letter, word | letter | What each animated span holds. Letter staggers glyph by glyph, word keeps whole words intact. |
| `direction` | enum: up, down | up | Where each span starts. Up starts below the baseline and rises, down starts above and drops. |
| `travel` | enum: close, standard, far | standard | How far each span starts from its resting position, from 0.45em to 1.5em. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
