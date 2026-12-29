# Blend Difference

![preview](preview.webp)

Auto-inverting text using mix-blend-mode: difference — flips between white and black per-pixel against the background

- **Id:** `hf-caption-blend-difference` · **Category:** caption · **Shape:** 16:9 (1920x1080) · **Length:** 6 s
- **From:** HyperFrames registry (HyperFrames registry: caption-blend-difference)

## When to use it

Use it for spoken words on screen, for the whole reel.

## How to fill it

`caption-blend-difference.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.48, 1.5, 2.52, 3.6, 4.68, 5.64 s
- `preview.webp`: looping preview, played at 2x
