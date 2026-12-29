# Parallax Layers

![preview](preview.webp)

Behind-subject 3D text layering with vertical stretch effect

- **Id:** `hf-caption-parallax-layers` · **Category:** caption · **Shape:** 16:9 (1920x1080) · **Length:** 8 s
- **From:** HyperFrames registry (HyperFrames registry: caption-parallax-layers)

## When to use it

Use it for spoken words on screen, for the whole reel.

## How to fill it

`caption-parallax-layers.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="caption-parallax-layers.html"` and set values in `data-variable-values`.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.64, 2, 3.36, 4.8, 6.24, 7.52 s
- `preview.webp`: looping preview, played at 2x
