# Streaming Text

![preview](preview.webp)

Words arrive the way an AI answer streams - in uneven bursts on a measured token rhythm, each word landing grey and inking to full colour - rather than the even tick of a typewriter

- **Id:** `hf-streaming-text` · **Category:** mock-ui · **Shape:** 16:9 (1920x1080) · **Length:** 5.5 s
- **From:** HyperFrames registry (HyperFrames registry: streaming-text)

## When to use it

Use it for a chat, message or notification re-enacted.

## How to fill it

`streaming-text.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `size` | number | 27 | Type size of the streamed words. |
| `tone` | enum: dark-on-light, light-on-dark | dark-on-light | Ink pair: dark words on a light ground, or light words on a dark ground. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.44, 1.38, 2.31, 3.3, 4.29, 5.17 s
- `preview.webp`: looping preview, played at 1.83x
