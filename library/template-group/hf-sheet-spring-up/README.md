# Sheet Spring-Up

![preview](preview.webp)

A bottom sheet rushes up from below the frame on a real spring sampled frame by frame from reference footage, overshooting its resting place and settling back without an approximated ease

- **Id:** `hf-sheet-spring-up` · **Category:** mock-ui · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: sheet-spring-up)

## When to use it

Use it for a chat, message or notification re-enacted.

## How to fill it

`sheet-spring-up.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `width` | number | 668 | Sheet width in pixels. |
| `radius` | number | 34 | Sheet corner radius. |
| `tone` | enum: light, dark | light | Light is the reference near-white sheet; dark is the raised surface token. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
