# Dart Cursor

![preview](preview.webp)

A bold outlined arrowhead that dives in from camera depth, flies nose-first with motion blur along its path, squashes on two clicks, and whips out of frame.

- **Id:** `hf-dart-cursor` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 3.6 s
- **From:** HyperFrames registry (HyperFrames registry: dart-cursor)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`dart-cursor.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="dart-cursor.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `tone` | enum: dark, light | dark | Tone |
| `target_x` | number | 34 | First click X |
| `target_y` | number | 58 | First click Y |
| `target2_x` | number | 64 | Second click X |
| `target2_y` | number | 46 | Second click Y |
| `enter_from` | enum: right, left, top, bottom | right | Enter from |
| `exit_to` | enum: right, left, top, bottom | right | Exit to |
| `blur` | number | 1 | Motion blur |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.29, 0.92, 1.54, 2.2, 2.86, 3.45 s
- `preview.webp`: looping preview, played at 1.22x
