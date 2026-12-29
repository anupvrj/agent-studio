# Ticker Takeover

![preview](preview.webp)

A mono ticker rolls through options, locks on a final word with an accent flash, and promotes it into a full-frame headline.

- **Id:** `hf-ticker-takeover` · **Category:** kinetic-text · **Shape:** 16:9 (1920x1080) · **Length:** 4.5 s
- **From:** HyperFrames registry (HyperFrames registry: ticker-takeover)

## When to use it

Use it for one short line said big.

- reveal

## How to fill it

`ticker-takeover.html` is the reusable part and design.html shows it in place. Mount it in your scene with `data-composition-src="ticker-takeover.html"` and set values in `data-variable-values`.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `options` | string | faster,smarter,together,everywhere | Comma-separated words shown by the ticker. |
| `final_word` | string | together | Word the ticker locks on and promotes. |
| `accent` | enum: green, blue, violet | green | Color used for the lock flash and promoted word. |

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.36, 1.13, 1.89, 2.7, 3.51, 4.23 s
- `preview.webp`: looping preview, played at 1.5x
