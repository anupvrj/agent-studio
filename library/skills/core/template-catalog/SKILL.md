---
name: template-catalog
description: "the user's reel template library (library/templates): how a director picks a template for every beat from index.json, fills its props, picks transitions and a caption style, and writes storyboard scenes {id, beat, cue_word, template, props, start, end} that steps/compile.mjs turns into the HyperFrames project with no AI. Use template \"custom\" plus a one-paragraph brief only when nothing fits. Use in the look and storyboard stages of reel-v2."
---

# Template catalog

The edit is compiled, not hand-built: `steps/compile.mjs` fills `library/templates/<id>/template.html` with each scene's props, adds transitions, captions from `words.json` and the audio stems, and checks the result with HyperFrames. A scene only costs an agent when it is `"custom"`. So **use templates first**; every template you pick is a scene that renders the same way every time.

## 0. The full template group
`library/template-group/` holds every scene template in one place: the 56 compiler templates below, the HyperFrames registry and vertical versions of its best blocks. Each folder has design.html, template.json, README.md, frames.jpg (six key frames side by side) and preview.webp.
- Search it: `jq -r '.templates[] | select(.category=="stat" and .aspect=="9:16") | [.id,.source,.fill,.compile_id,.description] | @tsv' library/template-group/index.json`. Do not read index.json whole.
- `fill: "compile"`: use its `compile_id` as `template` in the storyboard. Everything below applies.
- Any other `fill`: the compiler cannot fill it. Use `"template": "custom"` and name the folder in the `brief` (for example "start from library/template-group/v-mk-line-graph/design.html"), so the scene builder adapts it instead of starting from nothing.

## 1. Read the catalog
- `library/templates/index.json`: every template with `id, name, category, description, best_for, duration {min,max,default}, theme, props, source, preview`. Read it whole; it is short.
- Look at `library/templates/<id>/preview.png` for any template you are unsure about (540x960, taken at its key moment).
- `library/templates/<id>/template.json` has each prop's `default` and `description`. Copy the defaults' shape when you fill props.
- Optional search through the graph (cheaper than reading index.json whole): `graphify callees category_stat --graph library/templates/graphify-out/graph.json` lists every template of a category (category_hook, category_list, category_transition, category_caption...), `graphify def logo_card_fan --graph ...` gives one template's summary line, `graphify query "count up a number" --graph ...` finds nearby ones. Function names are template ids with `_` for `-`. Commands in `library/templates/README.md`.

Categories: hook, list, stat, screenshot, browser, device, quote, before-after, comparison, table, steps, verdict, payoff, kinetic-text, cta, mock-ui, social-overlay, chart, diagram, transition, caption, utility.

Hero templates (the house look, from the user's best reels): `logo-card-fan`, `repo-wall`, `hook-punch-question`, `headline-screenshot-mark`, `stat-count-carousel`, `word-stack-reveal`, `cta-send-card` (Claude skills reel, dark/indigo) and `url-type-card`, `phone-frame`, `step-progress-card` (LinkedIn reel, white grid). Prefer them. `hf-*` templates come from the HyperFrames registry (`source: hyperframes-registry`): good for chats, notifications, social follow cards and caption effects, but they carry their own look, so use them for a beat or two, not the whole reel.

## 2. Pick a template per beat
1. Say what the beat must make the viewer *see* (a number, a product, a person, a list, a verdict, a quote...).
2. Pick the category, then the template whose `best_for` matches. Check `duration`: the beat's length after retime must be within min..max, or split / merge beats.
3. Variety: no template twice in a row; no template more than 3 times in a reel (captions and transitions excepted); a pattern interrupt (category change) every 3-6 s.
4. One theme per reel (`look.json` `theme`): `default` (Repo Dive, light + dark stage), `anti-jobs` (white grid UI), `warm-paper` (cream + terracotta, real photos). Templates take the theme's colours and fonts through CSS variables, so any template works in any theme; its `theme` field is only the look it was designed in.
5. Respect the safe zones: no key text in the top 220 px or the bottom 420 px. Templates already do; keep props within `max_chars` / `max_items` so text does not overflow.

## 3. Fill the props
- Text props: write the on-screen words (short; English on screen). Stay within `max_chars`.
- Image / video props: a path the compiler can find, relative to the run folder (e.g. `09-assets/photos/x.jpg`) or the suite root. Images are copied into the project. Use real photos, screenshots and logos from the asset stage. Leave a prop out to keep the template's default asset only if it suits the topic (most defaults are placeholders from earlier reels).
- Timing props (`*_at`, in seconds from the scene start): set them to the cue word's time so motion lands on the word. Take word times from `words.json` after retime.
- Lists: give the items as the template.json default shows (strings or objects).
- `hf-*` blocks: the text props swap the block's visible words; for typed or scripted text use `"replace": {"old text": "new text"}`.

## 4. Transitions and captions
- Per scene: `"transition_in"` / `"transition_out"`: `hard-cut` (default) or one of `zoom-through`, `whip`, `push-up`, `flash`, `blur-swap`. Set both sides of a cut (`transition_out` on the scene before, `transition_in` on the next). Hard cuts on the beat are the norm; use a styled transition on at most a third of the cuts and `flash` once or twice.
- Captions: one style per reel in `look.json` -> `"captions": {"template": "<id>", "props": {...}}`. Default `caption-karaoke-bar` (`style: "boxed"` over busy scenes); `caption-blackbox` for white UI reels (top line); `caption-pill-underline` for warm/photo reels; `hf-caption-*` for effect styles (they group words themselves).
- Per scene: `"caption": false` for no captions over a scene that already shows the words big; `"caption_keys": ["word"]` to choose the highlighted word; `"caption_tone": "dark"` on dark scenes.

## 5. Write the storyboard
`storyboard.json`:
```json
{
  "title": "Why your friend got the call",
  "duration": 61.2,
  "scenes": [
    {"id": "s01", "beat": "hook", "cue_word": "friend", "template": "person-panel-hook", "start": 0, "end": 3.0,
     "props": {"lines": ["Why your friend", "got the interview"], "accent": "call, not you", "stamp_at": 1.8},
     "transition_out": "push-up"},
    {"id": "s02", "beat": "stat", "cue_word": "seven", "template": "photo-big-stat", "start": 3.0, "end": 7.4,
     "props": {"image": "09-assets/photos/recruiter.jpg", "number": "7", "unit": "seconds", "source_html": "Ladders eye-tracking<br>study, 2018", "number_at": 1.4},
     "transition_in": "push-up", "caption_keys": ["seconds"]},
    {"id": "s03", "beat": "proof", "cue_word": "detail", "template": "custom", "start": 7.4, "end": 10.2,
     "brief": "A real resume line zooms in until one typo fills the frame; a red pen circles it on 'detail' and the camera shakes once. Warm paper theme, Carlito for the page, terracotta pen."}
  ]
}
```
Rules: `start`/`end` in seconds, scenes back to back with no gaps, ids `s01`, `s02`... in order; `beat` names the script beat; `cue_word` is the word the scene's main motion lands on. After the voice-over, the retime stage moves `start`/`end` (and `*_at` props) to the word times.

## 6. When nothing fits: "custom"
Use `"template": "custom"` with a one-paragraph `"brief"` only when no template can show the beat (a unique diagram, a product-specific animation). The brief says what is on screen, what moves on which word, the theme, and any assets by path. The `custom` stage gives each brief to the scene-builder agent, which writes `<run>/<custom stage>/items/NN/<scene id>.html`; the compiler picks it up. Keep custom scenes to about 1 in 5 or fewer: each one costs an Opus call.

## 7. Check before you hand off
- Every scene has a template that exists in index.json (or "custom" + brief); durations within the template's min..max.
- No prop over `max_chars`; image paths exist.
- `node steps/compile.mjs --storyboard <file> --out /tmp/x --run <run> --no-check` exits 0 (2 means a template or asset is missing; the message says which).
