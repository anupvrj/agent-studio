# Drag and Drop Cursor

![preview](preview.webp)

A cursor grabs a task card, lifts and tilts it into its motion, carries it in lockstep to an empty column, drops it with a small settle, and the list closes the gap behind it.

- **Id:** `hf-cursor-drag-drop` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 3.6 s
- **From:** HyperFrames registry (HyperFrames registry: cursor-drag-drop)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`cursor-drag-drop.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="cursor-drag-drop.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `card_label` | string | Fix checkout validation | Dragged card |
| `accent` | color | #0a84ff | Accent |
| `tone` | enum: light, dark | light | Board tone |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.29, 0.92, 1.54, 2.2, 2.86, 3.45 s
- `preview.webp`: looping preview, played at 1.22x
