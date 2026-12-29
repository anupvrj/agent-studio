# Strikethrough Replace

![preview](preview.webp)

Draw a strike line across old text, then reveal the replacement.

- **Id:** `hf-strikethrough-replace` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: strikethrough-replace)

## When to use it

Use it for one short line said big.

## How to fill it

`strikethrough-replace.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `origin` | enum: left, center, right | left | Edge the strike grows out of as the timeline runs its scale from 0 to 1. |
| `thickness` | enum: thin, standard, thick | standard | Height of the strike line, from a hairline rule to a heavy bar. |
| `tint` | enum: red, amber, blue, violet | red | Strike colour. Blue and violet ride --accent and --accent-2. |
| `tone` | enum: ink, paper | ink | Colour of both words: ink for light frames, paper for dark ones. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
