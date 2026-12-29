# Neon Border

![preview](preview.webp)

Two arcs of light travel the edge of a rounded panel and snap corner to corner, trailing a soft three-layer bloom. A lower third for a name and role.

- **Id:** `hf-lt-neon-border` · **Category:** lower-third · **Shape:** 16:9 (1920x1080) · **Length:** 4.8 s
- **From:** HyperFrames registry (HyperFrames registry: lt-neon-border)

## When to use it

Use it for naming a person, place or source over footage.

## How to fill it

Copy this folder to your project, then either edit design.html or pass settings when rendering: `--variables '{"name": "value"}'`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `name` | string | Dr. Maya Chen | Name |
| `role` | string | Host · Neuroscientist | Role |
| `accent` | color | #cc9149 | Accent |
| `movement` | enum: step, glide | step | Movement |
| `speed` | number | 1.6 | Speed |
| `cornerRadius` | number | 26 | Corner radius |
| `thickness` | number | 5 | Thickness |
| `arcLength` | number | 22 | Arc length |
| `glow` | number | 1 | Glow |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.39, 1.21, 2.03, 2.9, 3.77, 4.54 s
- `preview.webp`: looping preview, played at 1.61x
