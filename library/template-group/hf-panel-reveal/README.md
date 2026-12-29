# Panel Reveal

![preview](preview.webp)

A panel reveal primitive with height expansion and content fade

- **Id:** `hf-panel-reveal` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: panel-reveal)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

## How to fill it

`panel-reveal.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | string | Motion tokens | The header line that sits above the folded body. |
| `width` | enum: narrow, standard, wide | standard | How wide the panel sits, 280, 360 or 480 px. |
| `tone` | enum: paper, ink | paper | Surface family: paper is the white card for light frames, ink inverts it for dark frames. |
| `reveal` | enum: fade, solid | fade | Whether the body fades in with the height. fade is the shipped motion, solid opens the height only. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
