# Chromatic Aberration Wipe

![preview](preview.webp)

A fast slide wipe with RGB channel split on peak frames.

- **Id:** `hf-chromatic-aberration-wipe` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: chromatic-aberration-wipe)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

## How to fill it

`chromatic-aberration-wipe.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `direction` | enum: left, right, up, down | left | The direction the reveal travels; both scenes slide the same way and the wipe edge follows. |
| `accent` | enum: blue, green, violet | blue | Colour family of the incoming scene's gradient. |
| `aberration` | number | 1 | Multiplies the red/cyan channel split: 0 removes it, 1 is the stock strength, 2 doubles the offset and saturates the flash. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
