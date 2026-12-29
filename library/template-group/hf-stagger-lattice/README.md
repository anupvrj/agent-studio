# Stagger Lattice

![preview](preview.webp)

A staggered grid reveal inspired by Anime.js v4 stagger utilities, implemented with GSAP for HyperFrames.

- **Id:** `hf-stagger-lattice` · **Category:** motion-element · **Shape:** 16:9 (1920x1080) · **Length:** 5 s
- **From:** HyperFrames registry (HyperFrames registry: stagger-lattice)

## When to use it

Use it for a small move inside a bigger scene.

## How to fill it

`stagger-lattice.html` is a snippet and design.html shows it wired up. Paste its markup, CSS and script into your scene and add its tweens to your timeline, as design.html does.

It has no named settings.

## Style

It was designed for 1920x1080. In a vertical reel, mount it inside a 1080-wide box, or look for the same name with the prefix `v-`. Match its colours to the scenes around it.

## Files

- `design.html`: the scene. Render it from this folder with `npx -y hyperframes@0.10.58 render -c design.html -o out.mp4`
- `frames.jpg`: six key frames, side by side at 0.4, 1.25, 2.1, 3, 3.9, 4.7 s
- `preview.webp`: looping preview, played at 1.67x
