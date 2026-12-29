# Soft Blur In

![preview](preview.webp)

A soft opacity, blur, and lift reveal for headlines, captions, and product UI callouts

- **Id:** `hf-soft-blur-in` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: soft-blur-in)

## When to use it

Use it for one short line said big.

## How to fill it

`soft-blur-in.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `distance` | enum: close, standard, far | standard | How far the element is offset before it slides home: 14px, 28px or 52px. |
| `direction` | enum: up, down | up | up starts the element below its resting place so it rises in, down starts it above so it drops in. |
| `blur` | enum: soft, standard, heavy | standard | Starting blur radius, from a light haze to a full smear. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
