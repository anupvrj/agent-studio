---
name: look-preview
description: "Before anything is built, design the look of the Reel and show the user 4 sample frames (1080x1920 PNG) plus a one-page look.md that explains the palette, fonts, components, real photos and motion. The user approves or asks for changes before the storyboard. Use for the look stage."
---

# Look preview

Goal: the user sees how the video will look before any scene is built, and understands why each colour and component was chosen.

## Inputs
The approved `script.md` / `beats.json`, `reference/style-guide.md` and `style.json`, `research.md`, and the user's raw footage or images if any. Load `pro-reel-visuals` first and follow it.

## Steps
1. **Palette:** build it with the method in `pro-reel-visuals` section 1. Write each colour with its hex, role and the reason ("from the reference reel's paper tone", "hero accent: warm, high contrast on off-white, used only on the key word").
2. **Type:** one headline font and one body/caption font (free licences, already in `assets/fonts/` or Google Fonts), sizes and weights.
3. **Components:** pick the 5-7 components the video will reuse (resume mockup, photo card, before/after split, big number, kinetic headline, inbox UI, caption style). Sketch each once.
4. **Real material:** pick 2-3 real stock photos (Pexels, Pixabay or Unsplash, licence logged in LICENSES.md) and one realistic resume mockup that the video will use.
5. **Build 4 sample frames** as a small HyperFrames or plain HTML page at 1080x1920 and export PNGs with the HyperFrames snapshot command or a headless browser screenshot (no browser window may open on the user's screen):
   - `frames/01-hook.png`: the first frame of the video (must stop the scroll).
   - `frames/02-explain.png`: a typical explainer moment with a real photo or document.
   - `frames/03-before-after.png`: the before/after or proof component.
   - `frames/04-cta.png`: the ending.
   Use real script lines in the frames. Respect safe zones.
6. **Motion notes:** describe in 5-8 bullets how things move (easing, transitions, camera push-ins, how SFX hit). Frames cannot show motion, so say it.
7. Write `look.md` (palette with reasons, type, components, photos, motion notes, and "what I changed vs the reference and why") and `look.json` (`{"palette": {...}, "fonts": {...}, "components": [...], "photos": [...], "motion": {...}}`) for the storyboard and edit stages.
8. Make a contact sheet `look-sheet.png` with the 4 frames side by side; it is what the user sees first.

## Rules
- The look must follow the user's feedback: more colourful but controlled, real resumes and photos, strong placement, pro motion.
- If the user asked for changes, keep what the user liked and change only what the user named.
- Never open a browser window on the user's screen; render headless.


## Reuse, don't redraw (the user's rule)
With a reference video, make the sample frames from the reference's own frames and clips (cropped, with changed text laid on top) and real screenshots, not hand-drawn copies of the UI. Plan which reference clip or screenshot each scene reuses.


## Show every scene (the user's rule)
Besides the sample frames, render one 1080x1920 frame per beat in beats.json and write `all-scenes.png`: one contact sheet of all of them in order, each labelled with its beat number and the spoken line. The user approves the video from this sheet. Build each frame type once as a template and render all frames in one batch so this stays fast.
