---
name: pro-reel-visuals
description: "Make the user's explainer Reels look like a pro editor cut them: an attention-grabbing but controlled colour system, real resume images and stock photos mixed with motion graphics, strong composition and element placement, and pro animation (eased, staggered, sound-synced, camera moves, matched transitions). Use in the look, storyboard, asset and edit stages, and when reviewing visuals."
---

# Pro Reel visuals

The user's feedback on the first video: colours felt arbitrary, components and placement were basic, animation was basic, and it never used real resumes or photos. This skill is the fix. Also load `motion-art-direction`, `scene-templates`, `openmotion-motion-graphic-placement`, `openmotion-smooth-wipes`, `openmotion-push-in-type`, and the installed `motion-scene-design`, `motion-animation-patterns` skill when they are available.

## 1. Colour: chosen, not guessed
Write the reasoning in `look.md`. Build the palette in this order:
1. **Base** from the reference reel's dominant tones (`reference/style.json`), so it feels like the style the user asked for.
2. **One hero accent** with high energy (warm: coral, tangerine, hot yellow; or electric blue) used ONLY on the thing the viewer must look at this second: the key word, the number, the fix. Never two accents fighting.
3. **One "wrong" colour and one "right" colour** for before/after stories (muted red / fresh green or the accent), used consistently every time.
4. **Neutrals** for paper, text and UI (off-white, ink, one mid-grey).
5. Check contrast: text at least 4.5:1 on its background; captions readable on any photo (add a scrim or solid box).
"Colourful but not too much" = about 70% neutral, 20% base colour, 10% hero accent per frame. Colour changes by chapter are allowed (a tint per mistake) if they come from the same palette.

## 2. Real material, not only drawings
- Every video mixes three layers: **real** (photos, screenshots, real-looking documents), **graphic** (shapes, highlights, arrows, stickers, charts) and **type** (kinetic headlines, captions).
- For resume and career topics: use **realistic resume mockups** (a filled-in, plausible resume built as HTML at real typography sizes, or a licensed photo of a printed resume), real **stock photos of people** (job seeker at a laptop, recruiter scanning, interview), and real UI (an inbox, an applicant tracking screen, LinkedIn-like job card built as a mock, never a real company's branding).
- Free licensed stock only: Pexels, Pixabay, Unsplash, with every file in LICENSES.md. Grade photos to the palette (slight tint, matched contrast) so they sit with the graphics.
- At least one real photo or real-looking document in every 2-3 scenes. Faces in the first 3 seconds raise attention when the topic allows it.

## 3. Composition and placement
- 1080x1920 safe area: keep text out of the top 220 px and bottom 420 px. Design for the center 640 px band first.
- **One focal point per moment.** Scale it big (the hero element fills 50-70% of the frame width). Everything else is smaller, dimmer, or gone.
- Layer depth: background (photo or texture, slightly blurred/darkened) → mid (document, card, UI) → foreground (highlight, sticker, arrow, kinetic word). Add soft shadows so layers separate.
- Break the grid on purpose: tilt a card 3-6°, let a sticker overlap a corner, crop a photo off-frame. Avoid the "centred box under a header bar" look in every scene.
- Vary scene templates: no template twice in a row; alternate full-bleed photo, document close-up, split before/after, big-number, kinetic type.
- Text: max 5 words on screen per beat (the caption carries the rest). Headline 80-120 px, key word in the hero accent.

## 4. Animation like a real editor
- **Easing vocabulary:** entrances `power3.out` / `expo.out` (fast in, soft land), exits `power2.in`, emphasis `back.out(1.6)` for small overshoot. Never linear except for continuous drifts.
- **Timing scale:** 0.25 s micro (highlight, tick), 0.4 s standard (card in), 0.6-0.8 s hero (full-frame reveal). Stagger lists by 0.06-0.08 s.
- **Always alive:** a slow camera push-in (scale 1.00→1.04 over the scene) or parallax drift on every hold longer than 1.5 s. Nothing sits dead still.
- **Motivated transitions:** match cuts (the circled word becomes the next headline), whip-pans with motion blur on topic changes, masked wipes that follow the direction of movement, zoom-through into a detail. One transition family per video, plus hard cuts on the beat.
- **Hit the audio:** big visual changes land on the VO stress word or a music beat (±2 frames). SFX on every hit: whoosh on wipes, pop on stickers, pen scratch on strike-throughs, soft thump on numbers.
- **Kinetic type:** words appear with the voice (from words.json), the key word pops (scale 1.15 → 1, accent colour).
- **Highlights and annotation:** marker sweeps across real text, red pen strikes, circles drawn on, arrows that draw in, so viewers see exactly what is wrong and what is fixed.
- Restraint: at most two things move at once; the rest holds.

## 5. Self-check before handing off
Grab 6 frames across the video and ask: Is there one clear focal point? Is there a real photo or document in the last 3 scenes? Does the accent colour sit only on the key thing? Would this frame look at home in a top creator's feed? Fix anything that is "a box with text in it".
