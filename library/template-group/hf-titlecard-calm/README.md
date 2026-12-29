# Titlecard Calm

![preview](preview.webp)

A restrained title card where a mono kicker and generous grotesque headline fade upward, drift almost imperceptibly, and exit cleanly.

- **Id:** `hf-titlecard-calm` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: titlecard-calm)

## When to use it

Use it for one short line said big.

- orient

## How to fill it

`titlecard-calm.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="titlecard-calm.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `headline` | string | Less, but better | Primary title displayed in the card. |
| `kicker` | string | DESIGN PRINCIPLE | Small uppercase label displayed above the headline. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
