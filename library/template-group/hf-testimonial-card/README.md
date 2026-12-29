# Testimonial Card

![preview](preview.webp)

Reveals a customer quote at reading pace, then settles its avatar, author name, and handle beneath as a clean proof beat.

- **Id:** `hf-testimonial-card` · **Category:** social-overlay · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: testimonial-card)

## When to use it

Use it for a post, comment or follow prompt.

- prove

## How to fill it

`testimonial-card.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="testimonial-card.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `quote` | string | This changed how we ship. | Customer testimonial copy revealed at reading pace. |
| `author` | string | Ken Tanaka | Name attributed to the testimonial. |
| `handle` | string | @ken | Role or social handle shown beneath the author name. |
| `rating` | number | 5 | Visible customer rating from zero to five stars. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
