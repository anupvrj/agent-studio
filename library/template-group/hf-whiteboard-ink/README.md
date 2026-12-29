# Whiteboard Ink

![preview](preview.webp)

A whiteboard sketch draws one measured stroke at a time while a pen nib follows the active tip. Preset sketches (bulb, flow, rocket) or your own multi-stroke SVG paths via the strokes slot; a path marked data-ink=accent rides the accent token.

- **Id:** `hf-whiteboard-ink` · **Category:** reveal · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: whiteboard-ink)

## When to use it

Use it for bringing one element in.

- reveal

## How to fill it

`whiteboard-ink.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="whiteboard-ink.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `sketch` | enum: bulb, flow, rocket | bulb | Authored preset sketch to draw. Ignored when the strokes slot holds custom paths. |
| `caption` | string | Draw the idea | Short line shown after the sketch completes. |
| `pen` | enum: show, hide | show | Show or hide the pen nib actor. |
| `accent` | enum: green, blue, violet | green | Color used by strokes marked data-ink=accent (one highlight stroke in each preset). |
| `exit` | enum: none, fade, up | none | How the completed lockup leaves. none holds the final frame. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
