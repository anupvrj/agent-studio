# Text Match Cut

![preview](preview.webp)

This free text match cut template turns one line of type into another mid-move: the first line rides a zoom, a tracking change or a slide, and at its fastest point a second line takes over the same motion. It is the type version of the effect; the newspaper version, where one word stays fixed while pages change behind it, is not in the catalog.

- **Id:** `hf-text-match-cut` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 3 s
- **From:** HyperFrames registry (HyperFrames registry: text-match-cut)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

- connect

## How to fill it

`text-match-cut.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="text-match-cut.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `text_a` | string | Basic Interface Behavior | The line on screen before the cut. |
| `text_b` | string | Thoughtful Experience Design | The line that continues the move after the cut. |
| `mode` | enum: scale-down, scale-up, tracking-in, slide-left, slide-right, slide-up, slide-down | scale-down | Which property carries the cut. Both texts ride the same curve. |
| `sweep` | enum: on, off | on | Cyan-to-blue bar sweeping through the glyphs around the cut. |
| `background` | enum: navy, transparent | navy | The tutorial navy glow, or transparent so the host shows through. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.24, 0.75, 1.26, 1.8, 2.34, 2.82 s
- `preview.webp`: looping preview
