# Scramble Reveal

![preview](preview.webp)

A deterministic hacker-style text reveal that cycles fixed glyph rows and locks the target string from left to right.

- **Id:** `hf-scramble-reveal` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 3 s
- **From:** HyperFrames registry (HyperFrames registry: scramble-reveal)

## When to use it

Use it for one short line said big.

- reveal

## How to fill it

`scramble-reveal.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="scramble-reveal.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | string | HYPERFRAMES | Target string that resolves from deterministic wrong glyphs. |
| `accent` | enum: green, blue, violet | green | Color used by the text, prefix, and optional terminal frame. |
| `style` | enum: terminal, clean | terminal | Terminal frame or clean text-only presentation. |
| `exit` | enum: none, fade, up | none | Optional departure. Default none: the locked string holds until the frame cuts. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.24, 0.75, 1.26, 1.8, 2.34, 2.82 s
- `preview.webp`: looping preview
