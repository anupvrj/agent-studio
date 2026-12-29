# Top-Down Letters

![preview](preview.webp)

Letters descend from above in a pronounced staircase with zero blur.

- **Id:** `hf-top-down-letters` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: top-down-letters)

## When to use it

Use it for one short line said big.

## How to fill it

`top-down-letters.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | string | CASCADE | Word that cascades in. Every character becomes one letter span, in source order. |
| `distance` | enum: close, standard, far | standard | Multiplies the drop the timeline drives, so the letters cover a shorter or longer run in the same time. |
| `tone` | enum: ink, paper, accent | ink | Letter colour: ink for light frames, paper for dark ones, accent rides --brand. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
