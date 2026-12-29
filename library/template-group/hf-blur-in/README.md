# Blur In

![preview](preview.webp)

An Operator Black word-level content reveal that resolves its own text from controlled blur

- **Id:** `hf-blur-in` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: blur-in)

## When to use it

Use it for one short line said big.

## How to fill it

`blur-in.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `size` | number | 52 | Type size of the revealed words in pixels; the gap between words scales with it. |
| `tone` | enum: strong, muted, accent | strong | Word colour: strong for headlines, muted for supporting lines, accent for the brand green. |
| `align` | enum: left, center, right | left | Horizontal alignment of the words in the frame. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
