---
name: scene-templates
description: "the user's scene template library and how to pick a template for each beat: the soft SaaS pack T01-T19, captions C1-C4, transitions X1-X4, the trigger table, variety rules and the storyboard.json format. Use when designing scenes or a storyboard."
---

# Scene templates

## Source of truth
- Soft SaaS talking-head pack: `<studio>/library/toolkits/talking-head/TEMPLATES.md` (look, palette, captions C1-C4, templates T01-T19, transitions X1-X4, sound rules, trigger table). Read sections 2-6 before planning.
- Future templates: `packs/video/templates/<id>/` with `template.html`, `template.json`, `preview.mp4`, `README.md`. Prefer these when they exist.

## Picking rules
1. Tag each beat: hook, struggle/story, number, name/brand, good news, demo, list, CTA (use `intent` and `visual_idea` from beats.json).
2. Use the trigger lookup (TEMPLATES.md section 6) for the first choice; use an alternative when the first choice was used in the previous scene.
3. One main template per scene plus at most one accent (C2, C3 or T03).
4. **Never the same main template in two neighbouring scenes; never more than 3 times per video** (T19 and C1 exempt).
5. Full-frame by default. Split screen (T08) only when the moment needs two things at once.
6. Explainer mode: every beat is a designed scene on the light canvas. Head-talk mode: face stays on screen 60%+; inserts last 1.5-5 s and cut on phrase boundaries.
7. Transitions: X1 hard cut ~70%; X2 light leak only at section changes (2-3 per video); X3 at most twice.
8. Text inside Instagram safe zones: nothing important in the top 220 px or bottom 420 px of 1080×1920.

## storyboard.json
```json
{"canvas":{"w":1080,"h":1920,"fps":30},"style":"soft-saas","scenes":[
 {"id":"s01","beat":"b01","start":0.00,"end":1.42,"template":"T01","accent":null,"transition_in":"X1",
  "layers":[{"name":"headline","type":"text","text":"This tool replaced my editor","x":90,"y":520,"w":900,"h":300,"anim":"pop-in"}],
  "assets":["assets/s01-icon.png"],"caption":"C4","sound_hint":"whoosh in, thump on 'replaced'"}]}
```
`start`/`end` snap to word times from `words.json` once it exists (the retime pass). Layer names are unique and human-readable, because they become editable layer names in HyperFrames.

Also write `storyboard.png`: a grid of one thumbnail or text mock per scene with its template id and time, so the user can glance at it.
