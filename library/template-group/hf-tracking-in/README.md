# Tracking In

![preview](preview.webp)

A precise letter-spacing reveal for premium headings and interface labels

- **Id:** `hf-tracking-in` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: tracking-in)

## When to use it

Use it for one short line said big.

## How to fill it

`tracking-in.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `tracking` | enum: tight, standard, wide | standard | Multiplies the letter-spacing the timeline drives, so the reveal starts and settles proportionally wider or tighter. |
| `rise` | enum: subtle, standard, bold | standard | Vertical offset the text starts from, which the timeline reads as the start of its travel and eases to zero. |
| `tone` | enum: inherit, ink, paper, accent | inherit | Text colour: inherit keeps the surrounding page colour, ink suits light frames, paper dark ones, accent rides --brand. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
