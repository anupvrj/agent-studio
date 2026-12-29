# Split Tilt Cards

![preview](preview.webp)

Two equal-weight cards arrive from opposite wings with mirrored rotateY book-open tilts under one shared perspective, pill badges spring-pop at each inner edge, and the pair holds with a barely-there phase-opposed idle float. Card bodies are content slots with token skeleton defaults.

- **Id:** `hf-split-tilt-cards` · **Category:** motion-element · **Shape:** 16:9 (1920x1080) · **Length:** 4.5 s
- **From:** HyperFrames registry (HyperFrames registry: split-tilt-cards)

## When to use it

Use it for a small move inside a bigger scene.

- compare

## How to fill it

`split-tilt-cards.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="split-tilt-cards.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `label_a` | string | Before | Mono header on the left card. Blank hides it. |
| `label_b` | string | After | Mono header on the right card. Blank hides it. |
| `badge_a` | string | v1 | Pill badge that spring-pops at the left card inner edge. Blank disables it. |
| `badge_b` | string | v2 | Pill badge that spring-pops at the right card inner edge. Blank disables it. |
| `accent` | enum: green, blue, violet | green | Right-card tint, right badge, and right ambient glow color. |
| `exit` | enum: none, fade, up | none | Outgoing transition. None holds the final spread. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.36, 1.13, 1.89, 2.7, 3.51, 4.23 s
- `preview.webp`: looping preview, played at 1.5x
