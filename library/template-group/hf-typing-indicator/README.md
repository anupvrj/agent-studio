# Typing Indicator

![preview](preview.webp)

The three-dot chat bubble that says someone is writing: it pops in at the thread's edge exactly as messaging apps do, holds while the reply is coming, and vanishes when the message lands

- **Id:** `hf-typing-indicator` · **Category:** mock-ui · **Shape:** 16:9 (1920x1080) · **Length:** 4.5 s
- **From:** HyperFrames registry (HyperFrames registry: typing-indicator)

## When to use it

Use it for a chat, message or notification re-enacted.

## How to fill it

`typing-indicator.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `size` | number | 124 | Bubble width in pixels; dots and tail scale with it. |
| `tone` | enum: dark, light | dark | Dark is the reference iOS bubble; light suits bright chat grounds. |
| `tail` | enum: on, off | on | The two shrinking circles anchoring the bubble to the sender side. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.36, 1.13, 1.89, 2.7, 3.51, 4.23 s
- `preview.webp`: looping preview, played at 1.5x
