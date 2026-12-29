# Text Select Cursor

![preview](preview.webp)

An arrow turns into an I-beam over a document, drags a selection across a phrase character by character, raises a format toolbar, turns back into an arrow and clicks Bold.

- **Id:** `hf-cursor-text-select` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 4.2 s
- **From:** HyperFrames registry (HyperFrames registry: cursor-text-select)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`cursor-text-select.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="cursor-text-select.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | string | Spring release notes | Heading |
| `text` | string | Our spring release ships on Thursday. Teams can now share… | Paragraph |
| `phrase` | string | approve the final cut | Phrase to select |
| `accent` | color | #0a84ff | Accent |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.34, 1.06, 1.78, 2.55, 3.31, 3.99 s
- `preview.webp`: looping preview, played at 1.42x
