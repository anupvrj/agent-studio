# Staggered Fade Up

![preview](preview.webp)

Words fade in and slide up one after another with configurable delay.

- **Id:** `hf-staggered-fade-up` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: staggered-fade-up)

## When to use it

Use it for one short line said big.

## How to fill it

`staggered-fade-up.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `direction` | enum: up, down, left, right | up | Where the offset the timeline drives points. |
| `distance` | enum: close, standard, far | standard | Scales the travel offset, so the words cover a shorter or longer run in the same time. |
| `tone` | enum: ink, paper, accent | ink | Word colour: ink for light frames, paper for dark ones, accent rides --brand. |
| `words` | string | Staggered fade up | The words themselves, split on spaces, one span and one stagger step each. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
