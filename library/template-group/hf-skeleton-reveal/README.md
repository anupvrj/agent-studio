# Skeleton Reveal

![preview](preview.webp)

A skeleton loader transition that pulses, then cross-fades into content

- **Id:** `hf-skeleton-reveal` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: skeleton-reveal)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

## How to fill it

`skeleton-reveal.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `name` | string | Jane Cooper | Primary line revealed once the skeleton fades out. |
| `detail` | string | jane@example.com | Secondary line under the name, such as an email or a role. |
| `tone` | enum: light, dark | light | Card palette. Light is the paper card, dark is a near-black card with the matching skeleton bars and text. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
