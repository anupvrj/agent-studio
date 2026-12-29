# RGB Glitch Text

![preview](preview.webp)

RGB-offset text copies jitter briefly for a controlled glitch window.

- **Id:** `hf-rgb-glitch-text` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: rgb-glitch-text)

## When to use it

Use it for one short line said big.

## How to fill it

`rgb-glitch-text.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | string | GLITCH | The word shown on all three stacked copies. |
| `intensity` | enum: subtle, standard, extreme | standard | Scales the red and cyan offsets the timeline drives, so the split reads as a hairline or a hard tear. |
| `tone` | enum: ink, paper, accent | ink | Colour of the solid copy the two ghosts split away from: ink for light frames, paper for dark ones, accent rides --brand. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
