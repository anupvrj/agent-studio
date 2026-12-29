# Icon Swap

![preview](preview.webp)

A scale-and-blur icon swap primitive for toolbar and action state changes

- **Id:** `hf-icon-swap` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: icon-swap)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

## How to fill it

`icon-swap.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `tone` | enum: dark, light, accent | dark | Button fill and glyph colour. Accent rides --brand. |
| `size` | enum: small, standard, large | standard | Button box and glyph size, from a toolbar chip to a hero action. |
| `shape` | enum: rounded, circle, square | rounded | Corner treatment of the button box. |
| `blur` | enum: soft, standard, heavy | standard | Scales the blur radius the timeline drives through the swap, from a light haze to a full smear. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
