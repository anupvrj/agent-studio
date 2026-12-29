# Modal Morph

![preview](preview.webp)

A small card expands into a full panel, shared-element style: both layouts measured once at mount, the container morphs by transform only (never width/height tweens) while keyed children counter-scale and re-flow onto their own measured targets as pure functions of time.

- **Id:** `hf-modal-morph` · **Category:** motion-element · **Shape:** 16:9 (1920x1080) · **Length:** 4 s
- **From:** HyperFrames registry (HyperFrames registry: modal-morph)

## When to use it

Use it for a small move inside a bigger scene.

- demonstrate

## How to fill it

`modal-morph.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="modal-morph.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `from_scale` | number | 1 | Multiplies the authored card footprint, clamped 0.5 to 1.5. |
| `expand_at` | number | 1.2 | Seconds after mount when the card grows into the panel. |
| `register` | enum: calm, snappy | calm | Morph feel. Snappy is faster with a settle capped at 1.02 of the target rect. |
| `accent` | enum: green, blue, violet | green | Accent color: green rides --brand, blue rides --accent, violet rides --accent-2. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the settled panel holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.32, 1, 1.68, 2.4, 3.12, 3.76 s
- `preview.webp`: looping preview, played at 1.33x
