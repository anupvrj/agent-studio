# Grid Card Assemble

![preview](preview.webp)

N capability cards (thin-line icon that draws on, mono label, optional muted body) stagger-assemble into a grid or vertical list with a fade plus short slide into slot, then hold perfectly still.

- **Id:** `hf-grid-card-assemble` · **Category:** motion-element · **Shape:** 16:9 (1920x1080) · **Length:** 4.5 s
- **From:** HyperFrames registry (HyperFrames registry: grid-card-assemble)

## When to use it

Use it for a small move inside a bigger scene.

- reveal
- tour

## How to fill it

`grid-card-assemble.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="grid-card-assemble.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `items` | string | Capture,Compose,Render,Publish | Comma-separated cards (3 to 12). "Label: body" adds a one-line muted body under the label. |
| `layout` | enum: grid, list | grid | Grid wraps by columns; list stacks vertically. |
| `columns` | number | 0 | Grid column count (grid layout only). 0 picks automatically: one row up to 3 items, then ceil(sqrt(N)). |
| `cues` | string |  | Comma-separated per-item entrance times in seconds. Blank entries use the default cascade. |
| `accent` | enum: green, blue, violet | green | Accent token family used by the card icons. |
| `exit` | enum: none, fade, up | none | How the assembled layout leaves the frame. Default none: the hold ends the film. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.36, 1.13, 1.89, 2.7, 3.51, 4.23 s
- `preview.webp`: looping preview, played at 1.5x
