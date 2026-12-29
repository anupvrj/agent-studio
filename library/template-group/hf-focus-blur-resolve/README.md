# Focus Blur Resolve

![preview](preview.webp)

A premium focus pull from heavy blur to crisp text, then a soft blur-out exit.

- **Id:** `hf-focus-blur-resolve` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: focus-blur-resolve)

## When to use it

Use it for one short line said big.

## How to fill it

`focus-blur-resolve.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `tone` | enum: ink, paper, accent | ink | Word colour: ink for light frames, paper for dark ones, accent rides --brand. |
| `size` | enum: compact, standard, display | standard | Type size of the words, from a caption-scale line to a full display card. |
| `blur` | enum: soft, standard, heavy | standard | Scales the blur radius the timeline drives, so the focus pull starts as a light haze or a full smear. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
