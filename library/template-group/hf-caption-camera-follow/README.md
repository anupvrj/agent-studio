# Camera Follow Captions

![preview](preview.webp)

One sentence written across a world far larger than the frame. Each word is sized against everything already written, so the block grows geometrically and the camera pulls back at a steady rate to keep landing the new word at the same size. Old words stay lit and simply become small.

- **Id:** `hf-caption-camera-follow` · **Category:** caption · **Shape:** 16:9 (1920x1080) · **Length:** 9 s
- **From:** HyperFrames registry (HyperFrames registry: caption-camera-follow)

## When to use it

Use it for spoken words on screen, for the whole reel.

## How to fill it

`caption-camera-follow.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="caption-camera-follow.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `accent` | enum: gold, green, blue, violet | gold | Colour of the highlighted words. gold is the original. |
| `framing` | enum: tight, standard, wide | standard | Air the camera leaves around the written block, so the words land larger or smaller in frame. |
| `smear` | enum: off, subtle, standard, heavy | standard | Scales the radial motion blur each camera move carries, from none to a heavy streak. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.72, 2.25, 3.78, 5.4, 7.02, 8.46 s
- `preview.webp`: looping preview, played at 2x
