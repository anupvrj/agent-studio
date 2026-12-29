# Kinetic Center Build

![preview](preview.webp)

Words enter from the right and push the growing phrase left until the final line locks centered.

- **Id:** `hf-kinetic-center-build` · **Category:** kinetic-text · **Shape:** 16:9 (1280x720) · **Length:** 2 s
- **From:** HyperFrames registry (HyperFrames registry: kinetic-center-build)

## When to use it

Use it for one short line said big.

- reveal

## How to fill it

`kinetic-center-build.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="kinetic-center-build.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | string | Words push left. | Short phrase that builds one word at a time. |
| `font_size` | number | 72 | Maximum text size in pixels. Longer phrases shrink to stay inside the frame. |
| `entry_offset` | number | 88 | Horizontal distance each new word travels before it lands. |
| `color` | color | #171717 | Text color for the full phrase. |
| `font_weight` | enum: 500, 600, 700, 800 | 600 | Weight used by every word in the phrase. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.16, 0.5, 0.84, 1.2, 1.56, 1.88 s
- `preview.webp`: looping preview
