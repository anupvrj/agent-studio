# Inline Highlight

![preview](preview.webp)

A clean marker-style inline highlight that animates behind text using a CSS scale variable

- **Id:** `hf-inline-highlight` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: inline-highlight)

## When to use it

Use it for one short line said big.

## How to fill it

`inline-highlight.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `tint` | enum: yellow, green, blue, violet | yellow | Marker colour. Green, blue and violet ride --brand, --accent and --accent-2. |
| `thickness` | enum: thin, standard, thick | standard | Height of the marker band behind the text, as a share of the font size. |
| `origin` | enum: left, right, center | left | Edge the marker grows out of as the scale variable runs from 0 to 1. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
