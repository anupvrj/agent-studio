---
name: template-group
description: "Pick and fill one of 446 ready-made video scene templates (hooks, stats, captions, charts, mock UI, maps, transitions, lower thirds, vertical and landscape), each with its design HTML, key frames and a preview GIF. Use whenever a video needs a scene, a caption style, a transition or an overlay, before building one by hand."
---

# Template group

Folder: `library/template-group` in the Studio folder. Run the commands below from the Studio folder.

## 1. Find a template

1. Search `index.json`. It is large, so filter it instead of reading it whole:
   `jq -r '.templates[] | select(.category=="stat" and .aspect=="9:16") | [.id, .name, .description] | @tsv' library/template-group/index.json`
2. Categories: transition (80), kinetic-text (65), product-ui (39), motion-element (31), chart (24), caption (22), mock-ui (21), background (21), code (18), lower-third (18), camera (15), social-overlay (14), logo-outro (12), effect (11), reveal (9), map (9), 3d (7), stat (4), hook (3), list (3), diagram (3), cta (2), carousel (2), annotation (2), comparison (1), utility (1), table (1), screenshot (1), verdict (1), payoff (1), device (1), quote (1), before-after (1), steps (1), browser (1).
3. Look at `<id>/frames.jpg` (six key frames side by side), or `<id>/frames/01.png` to `06.png` for a template you rendered here, for two or three candidates, then read `<id>/README.md` for the one you pick.

Choose in this order for a vertical reel: `our-library` (the house look), `our-library-hyperframes` and `vertical`. `hyperframes` items are mostly 16:9 or small moves to place inside a scene.

## 2. Fill it

The `fill` field says how:

- `compile`: put `"template": "<compile_id>"` and `props` in storyboard.json, and `steps/compile.mjs` builds the scene. Outside that pipeline, copy the folder and edit design.html.
- `variables`: pass the settings listed in `params`. The README says whether to use `--variables`, `data-variable-values` or to paste a snippet.
- `edit`: change the words, colours and assets in design.html.

Copy the folder into the project first. Never edit the originals here.

## 3. Rules

- One look per video: set every scene to the same background, accent and font.
- Do not use the same template twice in a row. Change category every 3-6 seconds.
- Vertical safe area: no key text in the top 220 px or the bottom 420 px.
- Stay within `max_chars` and `max_items`, and within the template's length.
- Replace all placeholder words, names and pictures.
- Templates that look like real apps (Instagram, ChatGPT, Slack) are for commentary and tutorials, never for faking a real person's message.

## 4. Render and check

From the copied folder:

```bash
npx -y hyperframes@0.10.58 render -c design.html -o out.mp4
```

Look at a few frames of the result before you call it finished. A blank render gives no error.

## Keeping it up to date

```bash
node library/template-group/_tools/render.mjs      # renders only what is new or failed
node library/template-group/_tools/docs.mjs        # rewrites READMEs, index.json, INDEX.md, this file and the contact sheets
```
