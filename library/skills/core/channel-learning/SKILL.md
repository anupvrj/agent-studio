---
name: channel-learning
description: "Learn a creator's editing style from their Instagram channel: download up to N reels, cut every reel into frames locally (every frame of the hook, 4 fps after, one frame per cut, contact sheets), find the editing patterns that repeat across reels, rebuild or source each as a named component in library/components, and write a named style skill to library/skills/learned. Use in the Channel learner pipeline stages."
---

# Channel learning

Goal: from one channel, a **named style skill** plus **named, reusable components** that the video pipelines and the Create chat use later. Learn the editing language (cuts, pacing, captions, type, layouts, transitions, motion, sound moments), never copy the creator's content, faces or logos.

## Files (all under the run folder unless said)
- `channel/source/reelNN.mp4` and `.info.json`: the downloads.
- `channel/reels.json`: one row per reel (duration, fps, cuts, cuts per minute, views, caption, folder).
- `channel/reels/reelNN/`: `frames/hook_*.jpg` (every frame of the first 3 s), `frames/body_*.jpg` (4 fps), `cuts/cut_*.jpg` + `cuts/times.txt` (one frame per scene change and its time), `sheet-hook.jpg`, `sheet-1fps.jpg`, `sheet-cuts.jpg`, `audio.wav`.
- Analysis: `reels/reelNN/patterns.json`, then `patterns.json` and `patterns.md` for the channel.
- Build: `build/components/<name>/`, `build/skill/<style-name>/SKILL.md`.
- Installed (after the user approves): `library/components/<name>/`, `library/components/index.json`, `library/skills/learned/<style-name>/`, linked into `.claude/skills/`.

## 1. Fetch (cheap, no model work)
yt-dlp often cannot list an Instagram profile ("Unable to extract data"), but single reel links download fine: if the profile fails, ask the user for reel links (or the Studio collects them into channel/links.txt). Run `library/skills/core/channel-learning/scripts/fetch-channel.sh "<channel url | links.txt | folder>" "<run>/channel" <max>` (default max 12, never more than 30). It downloads with yt-dlp (retries once with Chrome cookies, as reference-breakdown does) and extracts every frame locally with ffmpeg. Nothing goes to a third-party website. If the download fails, stop with status needs_input and ask the user for reel links or a folder of videos.

## 2. Analyse (token rules)
- Look at the three contact sheets per reel first. Open single frames only to confirm a detail (a font, an easing, a transition midpoint), at most 12 per reel.
- Use `cuts/times.txt`, `reels.json` and `audio.wav` loudness (ffmpeg `ebur128`) for numbers; do not guess pacing from images.
- Per reel write `patterns.json`: `[{"kind": "hook|caption|type|layout|transition|motion|broll|graphic|sound|pacing", "name": "short-kebab-name", "what": "one line", "how": "measured details: sizes as % of frame, colours as hex, timing in s, easing", "at": [seconds], "frames": ["path"]}]`.
- Then merge across reels: same pattern = same kind and look. Keep a pattern only if it appears in at least 2 reels (or 1 reel for the hook if it is the top-viewed reel). Rank by how many reels use it, weighted by views. Write `patterns.json` (with `reels` and `count`) and `patterns.md` (the style in plain words, top patterns with example frames).

## 3. Build components
For each of the top patterns that is a visual element (caption style, title card, lower third, transition, graphic, layout), at most 8:
1. **Reuse first.** Search `library/components/index.json` and the `hyperframes-registry` catalogue for an existing match. If one fits, restyle it and record `source` (registry id or file) and its licence.
2. **Else find open source.** A permissive (MIT, Apache-2.0, CC0, OFL for fonts) snippet or font; record the URL and licence.
3. **Else rebuild** it yourself as a HyperFrames component.
Each component folder: `component.html` (self-contained, 1080x1920, every animated element in a named `.layer` wrapper, colours and fonts as CSS variables at the top, GSAP timeline on `window.__timelines`), `preview.png` (one frame at the key moment), `README.md` (name, what it is, when to use it, props to change, source, licence). Names: `<style-name>-<what>`, e.g. `bold-hindi-explainer-caption-pop`.

## 4. Style skill
`build/skill/<style-name>/SKILL.md` with frontmatter `name: <style-name>` and a description that says when to use it ("Use when the user asks for the <handle> style or a fast, bold explainer look..."). Body: the style in 10 lines (pacing, cuts per minute, hook shape, caption style, type, palette, layouts, transitions, motion, sound), a table of the components by name with when to use each, and 3 do/don't rules. Keep it under 150 lines. `<style-name>` is `style-<handle>` unless the user named it.

## 5. Install (only after the user approves)
Copy `build/components/*` to `library/components/`, add or update each entry in `library/components/index.json` (`name, kind, what, when, style, source, licence, path, preview`). Copy the skill to `library/skills/learned/<style-name>/`, link it with `ln -sfn ../../library/skills/learned/<style-name> .claude/skills/<style-name>`, and add a line to `library/skills/learned/INDEX.md`. Never overwrite a component of another style: add a suffix instead.
