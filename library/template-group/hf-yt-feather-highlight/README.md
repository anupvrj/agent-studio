# Feathered Spotlight

![preview](preview.webp)

Dims the frame except a feathered ellipse; the hole's position and size are CSS variables, so helpers glide the spotlight between targets

- **Id:** `hf-yt-feather-highlight` · **Category:** annotation · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: yt-feather-highlight)

## When to use it

Use it for pointing at a detail on a page or picture.

## How to fill it

`yt-feather-highlight.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="yt-feather-highlight.html"` and set values in `data-variable-values`.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
