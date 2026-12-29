---
name: reel-captions
description: "Burned-in karaoke captions for a vertical Reel from words.json: chunking, styles C1-C4, timing and safe zones. Use when a stage builds or checks on-screen captions."
---

# Reel captions

## Chunking
1. Split the VO into 2-4 word chunks on natural phrase breaks, using `words.json` times.
2. A chunk starts at its first word's start and ends at the next chunk's start (no gaps, no overlaps).
3. Highlight the current word (karaoke): colour or weight change on the active word only.

## Styles (from `<studio>/library/toolkits/talking-head/TEMPLATES.md` section 3)
- **C1 clean phrase** (default): Inter SemiBold 58 px, white, soft dark stroke, at chest height (y ≈ 1180).
- **C1-dark** on light full-screen inserts: ink #1C1C22, no stroke.
- **C2 serif keyword:** Instrument Serif Italic 150-190 px, one keyword every 5-10 s.
- **C3 label pill:** brands and proper nouns.
- **C4 word punch:** one word at a time in caps, first 3 s of the hook only, once per video.

## Rules
- On-screen text is proper English. The user's Hinglish speech, when transcribed, is written in Latin letters.
- Caption words must match the VO and sit within ±80 ms of the word times.
- Keep captions out of the top 220 px and bottom 420 px.
- Hide C1 while a C2 keyword or a full-screen text card is showing.
