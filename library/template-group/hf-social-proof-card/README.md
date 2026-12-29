# Social Proof Card

![preview](preview.webp)

The app-store close as one mountable scene: wordmark, five stars, a proof line, three feature icons and a CTA capsule build in a quiet stagger and hold - measured from reference ad footage. For an animated star sweep use star-rating-fill; for a quote card use testimonial-proof-card; for a bare lockup use cta-lockup

- **Id:** `hf-social-proof-card` · **Category:** social-overlay · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: social-proof-card)

## When to use it

Use it for a post, comment or follow prompt.

## How to fill it

`social-proof-card.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="social-proof-card.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `brand` | string | HyperFrames | Wordmark at the top of the card. |
| `proof` | string | 12,000+ creators | Social-proof line under the stars. |
| `cta` | string | Start rendering free | Label on the closing capsule. |
| `f1` | string | Write\|plain HTML | First feature, \| breaks the line. |
| `f2` | string | Render\|pixel-perfect | Second feature, \| breaks the line. |
| `f3` | string | Own\|every line | Third feature, \| breaks the line. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
