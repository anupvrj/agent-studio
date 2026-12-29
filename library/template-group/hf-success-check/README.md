# Success Check

![preview](preview.webp)

A success check primitive with ring pop, path draw, and subtle rotate blur

- **Id:** `hf-success-check` · **Category:** transition · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: success-check)

## When to use it

Use it for the cut between two scenes; use on a third of the cuts at most.

## How to fill it

`success-check.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `tint` | enum: green, blue, violet, amber | green | Colour pair, a pale halo behind a saturated mark. green and amber are literal state colours; blue and violet ride the composition theme tokens. |
| `size` | enum: small, standard, large | standard | Diameter of the halo and of the mark inside it. |
| `ring` | enum: subtle, standard, bold | standard | Opacity of the circle the tick sits in. |
| `spin` | enum: subtle, standard, bold | standard | Multiplies the rotation the timeline drives, so the mark swings less or more into place. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
