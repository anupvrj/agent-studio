# Cursor Glyph Trail

![preview](preview.webp)

A tutorial cursor path: on a settings screen the arrow clicks through three steps, leaving a dotted trail spaced evenly by distance and a numbered marker at each click; each step's trail fades as the next move begins.

- **Id:** `hf-cursor-glyph-trail` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 3.5 s
- **From:** HyperFrames registry (HyperFrames registry: cursor-glyph-trail)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`cursor-glyph-trail.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="cursor-glyph-trail.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `glyphs` | string |  | Deprecated and ignored: the trail draws evenly spaced dots. |
| `density` | enum: low, med, high | med | Spacing between trail dots. |
| `path` | enum: sweep, arc, zigzag | sweep | How each move bends: sweep is a gentle curve, arc a deeper one, zigzag a straight line. |
| `fade` | number | 0.5 | Seconds a step trail takes to fade once the next move begins, clamped 0.3 to 1.5. |
| `accent` | enum: green, blue, violet | green | Trail and step marker color: green rides --brand, blue rides --accent, violet rides --accent-2. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the finished screen holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.28, 0.88, 1.47, 2.1, 2.73, 3.29 s
- `preview.webp`: looping preview, played at 1.17x
