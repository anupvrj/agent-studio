# CTA Close

![preview](preview.webp)

A display-scale action line lands per word and fills the frame with air, one generous CTA capsule pops beneath it with a single overshoot, and the finished close holds completely still.

- **Id:** `hf-cta-close` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 3.5 s
- **From:** HyperFrames registry (HyperFrames registry: cta-close)

## When to use it

Use it for showing how an app or a page is used.

- ask

## How to fill it

`cta-close.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="cta-close.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `action_line` | string | Make it happen | Two to four word action that closes the film. |
| `button_label` | string | Start now | Text displayed inside the single CTA capsule. |
| `accent` | enum: green, blue, violet | green | Contract color used by the CTA capsule. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the lockup holds until the frame cuts (this primitive closes films). |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.28, 0.88, 1.47, 2.1, 2.73, 3.29 s
- `preview.webp`: looping preview, played at 1.17x
