# Number Wheel

![preview](preview.webp)

A rolling digit counter primitive for metrics, prices, counts, and scoreboards

- **Id:** `hf-number-wheel` · **Category:** chart · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: number-wheel)

## When to use it

Use it for a comparison or change in numbers.

## How to fill it

`number-wheel.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `spin` | enum: single, double, triple | single | How many full 0 to 9 revolutions each column adds before it lands, which is how far the reel travels in the same time. |
| `spacing` | enum: tight, standard, wide | standard | Gap between the digit columns. |
| `tone` | enum: inherit, ink, paper, accent | inherit | Digit colour: inherit keeps the surrounding text colour, ink suits light frames, paper suits dark ones, accent rides --brand. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
