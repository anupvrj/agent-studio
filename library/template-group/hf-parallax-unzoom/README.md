# Parallax Unzoom

![preview](preview.webp)

Reveal transition — focus card scales down from full frame as siblings parallax in to form a grid (reverse of parallax-zoom)

- **Id:** `hf-parallax-unzoom` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 6 s
- **From:** HyperFrames registry (HyperFrames registry: parallax-unzoom)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

## How to fill it

`parallax-unzoom.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.48, 1.5, 2.52, 3.6, 4.68, 5.64 s
- `preview.webp`: looping preview, played at 2x
