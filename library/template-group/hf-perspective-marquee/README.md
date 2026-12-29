# Perspective Marquee

![preview](preview.webp)

A 3D tilted marquee with depth feel as items roll toward the horizon.

- **Id:** `hf-perspective-marquee` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: perspective-marquee)

## When to use it

Use it for one short line said big.

## How to fill it

`perspective-marquee.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `tilt` | enum: flat, standard, steep | standard | How far the marquee plane leans back toward the horizon. |
| `travel` | enum: short, standard, long | standard | Scales the offset the timeline drives, so the strip covers a shorter or longer run in the same time. |
| `tone` | enum: ink, paper, accent | ink | Pill colour: ink for light frames, paper for dark ones, accent rides the brand token. |
| `words` | string | COMPONENTS, PRIMITIVES, TRANSITIONS, AGENTS | Comma separated pill labels. The list is laid down twice so the strip still reads as a continuous loop. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
