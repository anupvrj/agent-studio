# Slot Machine Roll

![preview](preview.webp)

A vertical reel scrolls characters from one value to another.

- **Id:** `hf-slot-machine-roll` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: slot-machine-roll)

## When to use it

Use it for one short line said big.

## How to fill it

`slot-machine-roll.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `result` | string | A7K | Characters the reels land on, one reel column per character. Whitespace is stripped and every reel starts on a zero. |
| `direction` | enum: up, down | up | Which way the reels roll: up lifts the zero out through the top, down drops it out through the bottom. |
| `size` | enum: small, standard, large | standard | Reel height and type size. The roll distance scales with it so the reel always lands exactly one row on. |
| `tone` | enum: ink, paper, accent | ink | Character colour: ink for light frames, paper for dark ones, accent rides --brand. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
