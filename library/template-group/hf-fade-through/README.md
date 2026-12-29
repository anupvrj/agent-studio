# Fade Through

![preview](preview.webp)

A calm transition primitive that fades one layer out, passes through a wash, and reveals the next layer

- **Id:** `hf-fade-through` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: fade-through)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

## How to fill it

`fade-through.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `wash` | enum: paper, white, ink, accent | paper | Colour of the mid-transition frame. Paper resolves through --hf-fade-through-wash, accent rides --accent. |
| `strength` | number | 1 | How far the wash covers at its peak. 1 is a full flash, 0.3 a light veil. |
| `shape` | enum: flat, bloom | flat | Flat fills the frame evenly, bloom concentrates the wash in the centre. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
