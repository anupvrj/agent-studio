# Context Menu Cursor

![preview](preview.webp)

A cursor right-clicks a file, a context menu blooms from its tip, the hover highlight tracks the item under it, and the chosen action plays out: duplicate, rename, move to trash, or a confirmation toast.

- **Id:** `hf-cursor-context-menu` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 3.9 s
- **From:** HyperFrames registry (HyperFrames registry: cursor-context-menu)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`cursor-context-menu.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="cursor-context-menu.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `items` | string | Open,Rename,Duplicate,Share,Move to Trash | Menu items |
| `pick` | number | 2 | Chosen item (0 = first) |
| `tone` | enum: light, dark | light | Tone |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.31, 0.98, 1.65, 2.35, 3.06, 3.68 s
- `preview.webp`: looping preview, played at 1.31x
