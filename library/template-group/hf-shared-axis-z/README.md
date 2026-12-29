# Shared Axis Z

![preview](preview.webp)

Scale-based shared-axis transition for focus shifts and context depth.

- **Id:** `hf-shared-axis-z` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: shared-axis-z)

## When to use it

Use it for one short line said big.

## How to fill it

`shared-axis-z.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `direction` | enum: in, out | in | Which way the words travel along the z axis: in swells up from small, out settles down from large. |
| `depth` | enum: shallow, standard, deep | standard | Scales how far the words start from their final size, so the push covers a shorter or longer run in the same time. |
| `tone` | enum: ink, paper, accent | ink | Word colour: ink for light frames, paper for dark ones, accent rides --brand. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
