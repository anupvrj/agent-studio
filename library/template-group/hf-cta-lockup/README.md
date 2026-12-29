# CTA Lockup

![preview](preview.webp)

A canonical closing lockup that reveals an action line, pops in an accent CTA capsule, settles supporting microcopy, and holds with confidence.

- **Id:** `hf-cta-lockup` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: cta-lockup)

## When to use it

Use it for showing how an app or a page is used.

- ask

## How to fill it

`cta-lockup.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="cta-lockup.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `action_line` | string | Start building today | Primary action statement shown above the CTA. |
| `button_label` | string | Get HyperFrames | Text displayed inside the CTA capsule. |
| `microcopy` | string | Free while in beta | Supporting detail shown below the CTA capsule. |
| `accent` | enum: green, blue, violet | green | Fill color used by the CTA capsule. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
