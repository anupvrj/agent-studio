---
name: hyperframes-editable-layers
description: Build a HyperFrames project where every animated element sits in a plain named .layer wrapper so the user can drag, resize and rotate it in the browser editor without breaking the animation. Use for the video-editor stage and when checking a HyperFrames project.
---

# HyperFrames editable layers

`make_editable.py`, which wraps the elements of a finished project in layers, is in this skill's `scripts/` folder. Read the installed HyperFrames skills first: `hyperframes` (render contract and work loop), `hyperframes-cli`, and `hyperframes-registry` (450 ready-made blocks: check it before hand-building a transition, caption or chart). Registry blocks are 1920×1080 by default; adapt them to 1080×1920 and wrap them in layers.

## Project layout (`06-edit/`)
- `index.html`: the whole edit. 1080×1920, `#root`, one `.shot` per scene, one paused GSAP timeline registered on `window.__timelines`.
- `hyperframes.json`: the project file that `hyperframes init` writes.
- `assets/`: images, video, fonts, `vo.wav`, `music_ducked.wav`, each SFX file.
- `words.json` copy for captions; `README.md` on how to edit and re-render.
- Optional generator (`gen.py`) that rebuilds `index.html` from storyboard + words, so retiming stays in sync.

## The layer rule
1. Every element that animates sits inside a wrapper `<div class="layer" data-name="<human name>">`.
2. The wrapper holds position, size and rotation (inline `left/top/width/height/transform`) and is **never animated**.
3. All animation (scale, opacity, blur, motion) goes on the inner element.
4. Never wrap children of a `perspective` element, and never animate the wrapper from GSAP.
5. Names come from the storyboard's layer names, unique per scene.
If a generator writes positions on the animated element, run `python3 scripts/make_editable.py index.html index.html` afterwards.

## Audio and captions
- VO, music and every SFX are separate audio clips on the timeline (not one baked mix), using the stems and `cues.json`.
- Karaoke captions are driven by `words.json` (see `reel-captions`).

## Commands
Per the `hyperframes` skill, `npx hyperframes <command>` means `node <studio>/.claude/skills/hyperframes/scripts/plugin-cli.mjs <command>` run inside the project folder (`06-edit/`).
- Check: `… check` (fix every error before handing off).
- Preview / browser editor: `… preview` (in `06-edit/`).
- Render at 1x: `… render -o ../08-exports/<slug>-1x.mp4` (the renderer stage does this).
HyperFrames needs Node 22 or newer and FFmpeg. Free local features only: no HeyGen sign-in, cloud, paid `generate` or Pro features unless the user approved it in the brief.
