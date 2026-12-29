# Multiplayer Cursors

![preview](preview.webp)

Labeled collaborator cursors with token-derived colors and soft glows drift from spread positions into a shared center zone, proving live multiplayer presence.

- **Id:** `hf-multiplayer-cursors` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 6 s
- **From:** HyperFrames registry (HyperFrames registry: multiplayer-cursors)

## When to use it

Use it for showing how an app or a page is used.

- prove

## How to fill it

`multiplayer-cursors.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="multiplayer-cursors.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `cursorCount` | number | 4 | Number of labeled collaborator cursors. |
| `labels` | string | Ana,Ken,Wen,Mia | Comma-separated cursor names, in order. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.48, 1.5, 2.52, 3.6, 4.68, 5.64 s
- `preview.webp`: looping preview, played at 2x
