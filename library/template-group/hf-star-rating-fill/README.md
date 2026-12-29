# Star Rating Fill

![preview](preview.webp)

A token-driven star row whose colored layer sweeps to a rating, preserves the fractional final star, and can count the value in sync.

- **Id:** `hf-star-rating-fill` · **Category:** chart · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: star-rating-fill)

## When to use it

Use it for a comparison or change in numbers.

- prove

## How to fill it

`star-rating-fill.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="star-rating-fill.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `rating` | number | 4.8 | Target rating in star units from 0 to 5. |
| `starCount` | number | 5 | Number of stars shown in the row. |
| `showValue` | enum: yes, no | yes | Show or hide the synchronized numeric rating. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
