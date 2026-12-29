---
name: jump-cut-editing
description: "Cut the user's talking-head footage into tight scenes: remove silences over 0.7 s, retakes and false starts, keep scenes to 10 s or less. Use for the cut-editor stage of the head-talk pipeline."
---

# Jump-cut editing

Toolkit reference: `<studio>/library/toolkits/talking-head/split.py` and README step 3.

1. From `words.json` and `footage.json`, find pauses over 0.7 s and cut them to 0.15-0.25 s.
2. Find retakes: the same sentence said twice; keep the later, cleaner take. False starts and "umm" at sentence starts go.
3. Group the kept speech into scenes of 10 s or less, cut on sentence ends.
4. Write `scenes.json` (`[{id,start,end,keep:[[a,b],…],text}]` in source time) and `scenes.md` for the user to read, plus `clips/sceneNN.mp4` and `edit_words.json` (word times after the cuts).
5. Never cut inside a word; add 2-frame audio crossfades at every cut so they do not click.
6. List what you removed in `cuts.md`, so the user can restore a line.
