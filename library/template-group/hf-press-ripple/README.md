# Press Ripple

![preview](preview.webp)

A cursor decel-arrives from off-stage, lands slightly off-center on a caller-positioned target, compresses with it in lockstep, releases with two small click rings while the label swaps to a check, then exits off-stage while the confirmed state holds.

- **Id:** `hf-press-ripple` · **Category:** product-ui · **Shape:** 16:9 (1920x1080) · **Length:** 2.4 s
- **From:** HyperFrames registry (HyperFrames registry: press-ripple)

## When to use it

Use it for showing how an app or a page is used.

- demonstrate

## How to fill it

`press-ripple.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="press-ripple.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `label` | string | Get started | Text inside the default pill target. |
| `done_label` | string | Saved | Text beside the check once the default pill is pressed. |
| `target_x` | number | 50 | Zone center, percent of host width. |
| `target_y` | number | 50 | Zone center, percent of host height. |
| `press_at` | number | 0.9 | Seconds from mount start when the press begins. |
| `cursor` | enum: light, dark | light | Pointer tone. |
| `accent` | enum: green, blue, violet | green | Contract color for the click rings and the confirmation check. |
| `exit` | enum: none, fade, up | none | How the frame leaves. None holds the pressed state. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.19, 0.6, 1.02, 1.45, 1.89, 2.27 s
- `preview.webp`: looping preview
