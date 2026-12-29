# Pendulum Swing

![preview](preview.webp)

Content hangs from a fixed pivot and swings into rest with gravity-damped oscillation, like a hanging sign settling on its hook.

- **Id:** `hf-pendulum-swing` · **Category:** reveal · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: pendulum-swing)

## When to use it

Use it for bringing one element in.

## How to fill it

`pendulum-swing.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `pivot` | enum: top-center, top-left, top-right | top-center | Where the content hangs from. The swing rotates about this point, so the top edge stays pinned. |
| `amplitude` | enum: gentle, standard, wide | standard | How far the first swing reaches before it settles. Every later swing scales with it, so the pendulum still comes to rest upright. |
| `direction` | enum: right, left | right | Which side the pendulum swings in from: right lifts the first swing clockwise, left mirrors it. |
| `tone` | enum: ink, paper, accent | ink | Content colour: ink for light frames, paper for dark ones, accent rides --brand. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
