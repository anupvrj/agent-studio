# Magnetic Cursor

![preview](preview.webp)

A soft dot pointer glides across an editor toolbar, is pulled into each button and morphs into its rounded hover plate while the icon leans toward it, presses one, and leaves as a dot.

- **Id:** `hf-magnetic-cursor` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 3.6 s
- **From:** HyperFrames registry (HyperFrames registry: magnetic-cursor)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`magnetic-cursor.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="magnetic-cursor.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `accent` | color | #3b82f6 | Accent |
| `tone` | enum: light, dark | light | Tone |
| `visits` | string | 0,3 | Comma-separated indexes 0-5: bold, italic, underline, link, list, image. |
| `press` | number | 2 | Pressed visit |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.29, 0.92, 1.54, 2.2, 2.86, 3.45 s
- `preview.webp`: looping preview, played at 1.22x
