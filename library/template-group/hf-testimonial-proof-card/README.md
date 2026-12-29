# Testimonial Proof Card

![preview](preview.webp)

A quote card whose testimonial reveals per-line through a soft mask, with an avatar disc (initials default, image slot), mono name and role, an optional company text mark, and one emphasis substring underlined in accent ink after the quote lands.

- **Id:** `hf-testimonial-proof-card` · **Category:** social-overlay · **Shape:** 16:9 (1920x1080) · **Length:** 4.5 s
- **From:** HyperFrames registry (HyperFrames registry: testimonial-proof-card)

## When to use it

Use it for a post, comment or follow prompt.

- prove

## How to fill it

`testimonial-proof-card.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="testimonial-proof-card.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `quote` | string | We shipped our launch video in a single afternoon | The testimonial line. Wraps inside the card; each rendered line reveals through its own mask. |
| `name` | string | Maya Chen | Attribution name in mono. Also seeds the avatar initials. |
| `role` | string | Head of Product | Attribution role in muted mono. Empty hides the line. |
| `company` | string | NORTHWIND | Company mark as wide-tracked mono text at the byline end. Empty hides it. |
| `emphasis` | string | single afternoon | First case-insensitive substring match in quote, expanded to whole words, gets the accent underline. Empty disables the draw. |
| `accent` | enum: green, blue, violet | green | Underline and glyph ink from the contract token map. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the card holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.36, 1.13, 1.89, 2.7, 3.51, 4.23 s
- `preview.webp`: looping preview, played at 1.5x
