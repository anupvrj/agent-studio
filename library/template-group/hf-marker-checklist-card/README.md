# Marker Checklist Card

![preview](preview.webp)

A hand-lettered paper card: marker headline with an underline and a drawn ellipse around one word, then three checklist rows whose checks draw themselves on - typewriter labels, marker values. The paper-and-marker sibling of mk-specs-list's clean professional rows

- **Id:** `hf-marker-checklist-card` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 4.5 s
- **From:** HyperFrames registry (HyperFrames registry: marker-checklist-card)

## When to use it

Use it for one short line said big.

## How to fill it

`marker-checklist-card.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="marker-checklist-card.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `top` | string | THE POWER | First marker line. |
| `mid` | string | OF | Small connecting word under the underline. |
| `circled` | string | ONE | The word the marker ellipse draws around. |
| `rest` | string | FILE | The rest of the bottom line. |
| `l1` | string | WRITE | Typewriter label of row 1. |
| `v1` | string | HTML | Marker value of row 1. |
| `l2` | string | RENDER | Typewriter label of row 2. |
| `v2` | string | IN 4K | Marker value of row 2. |
| `l3` | string | SHIP | Typewriter label of row 3. |
| `v3` | string | TODAY | Marker value of row 3. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.36, 1.13, 1.89, 2.7, 3.51, 4.23 s
- `preview.webp`: looping preview, played at 1.5x
