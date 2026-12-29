---
name: motion-style-analysis
description: "Learn the visual language of a reference video: graphics, animation and easing, fonts and type sizes, colours, captions, transitions, layout and safe zones. Writes reference/style-guide.md and style.json that the screen-writer and editor apply. Uses motion-art-direction and animation-principles. Use after reference-breakdown."
---

# Motion style analysis

Goal: a measured style guide our HyperFrames components can follow, so the video feels like the reference's family without copying it.

## Inputs
`reference/frames/` (hook frames and shot frames), `reference/shots.json`, `reference/breakdown.md`.

## Measure
- **Type**: font category (geometric sans, grotesk, serif, mono, handwritten), weight, case, size as % of frame height, line length, tracking, stroke or shadow, where text sits. Name the nearest free Google Font for each. Zoom into frames: `ffmpeg -i frame.png -vf crop=...,scale=2*iw:-1 zoom.png`.
- **Colour**: dominant palette. `ffmpeg -i frame.png -vf palettegen=max_colors=6 pal.png` per key frame, then list hex values and where each is used (background, text, accent).
- **Captions**: words per line, highlight style (colour, box, scale pop), position, timing vs speech.
- **Animation**: how elements enter and leave (slide, scale, mask wipe, typewriter, blur in), duration in frames, easing feel (snappy ease-out, bouncy overshoot, linear), stagger between elements. Compare consecutive frames in `reference/frames/*/hook/` to count frames per move.
- **Transitions**: list each type with count (hard cut, whip, zoom-through, match cut, mask, glitch, flash) and the sound used with it.
- **Graphics**: shapes, cards, arrows, stickers, emoji, UI mockups, charts, newspaper or screenshot cut-outs, background texture, grain, vignette.
- **Layout**: safe zones (keep to Instagram 9:16 safe areas), face vs graphics split, how much of the frame moves at once.
- Use `motion-art-direction` to turn this into one motion language (one easing family, one timing scale, one transition family) and `animation-principles` for the timing numbers.
- `node <studio>/.claude/skills/hyperframes/scripts/plugin-cli.mjs measure ink` helps find text boxes; HyperFrames Pro tools (`reverse-any-video`, `style-sampling`) only when the brief says the user has Pro.

## Write
- `reference/style-guide.md`: one section per item above, each with frame references (file names) and numbers.
- `reference/style.json`: `{"fonts":[{"role","family","weight","sizePct"}],"palette":[{"hex","use"}],"captions":{},"easing":{"enter","exit","durationsFrames"},"transitions":[{"type","count","sfx"}],"graphics":[],"safeZones":{}}`.
- 3-5 component specs for `components/` that capture the look (for example "headline card", "stat pop", "news clipping"), each with size, font, colours, enter/exit animation and timing.

## Rules
- Learn the language, never copy logos, characters, exact layouts or exact text.
- When there is no reference video, write the guide from the user's house style (`scene-templates`, the soft SaaS look) and say so.
