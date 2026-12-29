# Split-Flap Board

![preview](preview.webp)

Solari-style departure board: every cell walks its drum forward through the intervening characters of a fixed alphabet until it lands on its target, so the text resolves as a mechanical cascade instead of a fade.

- **Id:** `hf-split-flap-board` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 3.5 s
- **From:** HyperFrames registry (HyperFrames registry: split-flap-board)

## When to use it

Use it for one short line said big.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `boardText` | string | NOW BOARDING | Board text |
| `flapAlphabet` | string | ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,' | Flap alphabet (drum order) |
| `flipDuration` | number | 0.09 | Seconds per flap |
| `cellStagger` | number | 0.05 | Per-cell start stagger |
| `cellCount` | number | 12 | Cells on the board |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.28, 0.88, 1.47, 2.1, 2.73, 3.29 s
- `preview.webp`: looping preview, played at 1.17x
