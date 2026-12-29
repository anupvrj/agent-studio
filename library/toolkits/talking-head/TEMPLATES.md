# Talking-head reel templates (soft SaaS look)

Every template is written so it can be applied to a talking-head video without removing the background.

Code for every template lives in `tpl.py`. `plan_example_scene02.py` shows how one scene is put together, and README.md gives the full pipeline (prep, transcribe, split, plan, render, stitch).

---

## 1. What works in this format

The patterns worth copying:
- **Only about 1 in 3 cuts gets a sound effect.** Most cuts are clean. Sound marks a new idea, not every change.
- **Background music runs the whole time**, about 10–12 dB under the voice. Silence is never used.
- **Captions are small and calm**: 2–4 words, white, sentence case, at chest height. Big type is saved for one keyword every 5–10 seconds.
- **Graphics live on a light canvas** (#DCDCDC to #F2F1EE, or cream #F6EBDD), never on dark or saturated backgrounds.
- **The face stays on screen about 60–70% of the time.** Full-screen graphic inserts last 1.5–5s and then the video returns to the face.
- **No template repeats back to back.** Each new idea gets a different treatment.

---

## 2. Global look: "Soft SaaS"

Applied to every frame of the face footage (`tpl.soft_grade`):
- Contrast ×0.90 and blacks lifted +10, so nothing is crushed.
- Saturation ×0.92, with the skin-tone range protected.
- A light warm-neutral white balance (R +2%, B −1%).
- Highlights roll off softly above 225 and get a gentle 5% bloom, which gives the airy "product demo" feel.
- **No vignette and no dark overlays.** Any dimming behind text is at most a 25% white or gray wash.

Palette (`tpl.P`):

| Token | Hex | Use |
|---|---|---|
| canvas | #EEEDEA | Full-screen insert background |
| canvas_cream | #F6EBDD | Checklist and board backgrounds |
| card | #FFFFFF | Cards, pills, windows |
| ink | #1C1C22 | Headline text on light backgrounds |
| mute | #8A8A92 | Secondary text, ghost numerals (at 18% alpha) |
| accent | #4F5BD5 | Brand accent: logo, active item outline, links |
| coral | #F26B5B | Feature bubbles and highlights |
| mint | #2FB67C | Positive states: approved, live, ✓ |
| amber | #F4B740 | Warm highlight for numbers |

Fonts: **Inter** (Medium, SemiBold, Bold, ExtraBold) for everything, plus **Instrument Serif Italic** for emphasis words. Poppins and Anton are retired for this style.

---

## 3. Captions

| Id | Style | When |
|---|---|---|
| **C1 Clean phrase** (default) | Inter SemiBold 58px, white, 3px dark stroke at 60% plus soft shadow. 2–4 words per chunk, centred at y≈1180 (chest). Each phrase fades in over 3 frames while scaling 0.96→1. | Always on, except during full-screen inserts, which use C1-dark. |
| **C1-dark** | Same, in ink #1C1C22 with no stroke, placed under the card on the gray canvas. | Full-screen light inserts (T02, T04, T09–T12) |
| **C2 Serif keyword** | Instrument Serif Italic 150–190px, white, soft shadow, one word or short phrase. Blurs in over 6 frames; a small Inter lead-in line can sit above it. Replaces C1 while shown. | One per 5–10s, on the word that carries the idea ("approve", "3 din", "globally") |
| **C3 Label pill** | White rounded pill, ink Inter Bold 46px, optional logo on the left. Pops with a small overshoot. | Proper nouns and brands: ChatGPT, Chrome, your own product |
| **C4 Word punch** | Inter ExtraBold caps 120px, one word at a time. | Only in the first 3 seconds of a hook. Never more than once per video |

Hinglish is always written in Latin letters, never Devanagari.

---

## 4. Visual beat templates

Each template notes what line in the script should trigger it, and what sound to use.

### Face-on templates (the speaker stays visible)

**T01 Hook title card**
Full-frame light paper card, 0.8–1.4s. A 2-line headline in Inter ExtraBold ink or coral, with a small cutout or icon crossing it. Hard cut in and out.
*Trigger:* the opening question or hook line. *Sound:* one soft whoosh in and a low thump on the second word.

**T03 In-scene label**
White Inter Bold text placed in the room beside the head, revealing letter by letter over 0.4s, with a 2-line name and detail. Stays 1.5–2.5s, then fades.
*Trigger:* introducing a person, place, date or duration ("3-4 din", "raat bhar"). *Sound:* none, or a very quiet type tick.

**T05 Top-third card**
A rounded white card (radius 28, soft shadow) in the headroom above the speaker, 820×420. It holds an illustration, a screenshot or icons, and its content animates inside. It pops in with a 0.25s overshoot and leaves with a 0.2s scale-down.
*Trigger:* explaining an idea while staying on the face. *Sound:* soft pop in and nothing out.

**T06 Headroom headline**
Big white Inter Bold 110px title in the empty headroom. It reveals letter by letter with blur (each letter blurred to sharp over 5 frames, staggered 1 frame), with a small subtitle under it.
*Trigger:* naming a product, feature or milestone. *Sound:* a shimmer at −26 dB.

**T07 Word cycle**
One slot where words replace each other with a vertical blur slide (0.12s).
*Trigger:* quick spoken lists. *Sound:* none.

**T13 Ghost numeral + pill**
A huge "#1" in white at 22% opacity behind the lower-third area, plus a C3 pill with the point's name.
*Trigger:* numbered points while staying on the face. *Sound:* a soft tick on the number.

**T16 Logo pill**
A C3 pill with a brand logo at chest height, 1.2–2s.
*Trigger:* the first mention of a tool or brand. *Sound:* a soft pop.

**T19 Punch-in**
The camera jumps 1.00→1.12 (or back) on a jump cut or a key word. There is no ease on the cut itself, then a 0.12s settle.
*Trigger:* emphasis or a jump cut. *Sound:* none. **This is the only movement that may repeat often.**

### Full-screen light inserts (1.5–5s, then back to the face)

**T02 Gallery card**
Gray canvas #E4E4E4 with a soft radial falloff. A logo wordmark sits at the top, one rounded media card (radius 18) is centred, and the C1-dark caption sits under it. Cards swap on each phrase with a 0.15s slide and blur, or several cards arrange in a small grid.
*Trigger:* back-story or "what happened": "we did X, then Y". *Sound:* one whoosh on entry and nothing on the swaps.

**T04 Icon card build**
White tiles with an icon and label pop in one by one on a gray canvas, then regroup, zoom out, and an icon path draws (🏫 → 🎓 → 💼).
*Trigger:* counts, repetition ("3-4 din", "2 baar reject"), or a journey. *Sound:* very soft ticks on each tile at −30 dB, or none if there are more than 4 tiles.

**T09 Checklist board**
Cream canvas. A serif-italic coral title, then 3–5 pill rows. Upcoming rows are blurred, the current row is sharp with an accent outline, and done rows show a mint ✓. It comes back between items.
*Trigger:* several updates or items in one video ("good news 1… good news 2"). *Sound:* one soft click when a row activates.

**T10 Dial list**
Light gray. An arc on the left with dot markers, where items rotate along the arc like a dial and the active item is ink while the others are mute. A giant ghost numeral sits behind.
*Trigger:* sequential steps. *Sound:* a soft tick per step.

**T11 Stacked windows**
White canvas with 2–3 screen windows (browser chrome, radius 14, shadow 30px/12%) stacked with a slow drift, and a serif caption above that blurs in word by word.
*Trigger:* showing a product or several screens. *Sound:* one whoosh.

**T12 Feature bubbles**
A blush or white canvas with a screenshot in the centre. Coral circles with white labels pop around it, one per mention.
*Trigger:* listing features. *Sound:* soft pops, at most 3.

**T14 Before / after**
Two cards side by side over the blurred frame, with labels above.
*Trigger:* rejected→approved, old→new. *Sound:* a whoosh.

**T15 Post / status card**
A UI card (post, email, status badge) full-screen on light gray, with a slow 1.00→1.06 push. The caption stays under it.
*Trigger:* "approve ho gaya", "published", a review, a message. *Sound:* a shimmer on the status change.

**T17 Circle count**
A two-line headline (small mute line, big ink line), then a coral circle that fills with dots or avatars while a number counts up.
*Trigger:* numbers and stats ("60 installations", "41 from US"). *Sound:* soft ticks during the count, ending on a pop.

### Screen-recording templates

**T08 Split screen**
The top half (0–960) is a screen recording or b-roll with a 24px margin and radius 20 on a light canvas. The bottom half is the face. The caption sits on the seam.
*Trigger:* demoing while talking. *Sound:* none, since the split itself is the transition.

**T18 Screen focus**
The screen recording goes inside a light browser window on a canvas, with a slow zoom toward the region being talked about and a soft accent highlight ring on the relevant UI.
*Trigger:* "yahan pe dekho", "this is how it looks". *Sound:* a click when the highlight appears.

### Transitions

| Id | What | When |
|---|---|---|
| X1 Hard cut | Plain cut | Default, about 70% of all changes |
| X2 Soft light leak | A warm peach/white flash over 6–8 frames | Section change only, 2–3 times per video |
| X3 Curved band wipe | A big curved gray band sweeps across into a gray insert | Face → full-screen insert, at most 2 per video |
| X4 Blur swap | 4-frame gaussian blur out and in | Card-to-card swaps |

---

## 5. Sound rules

Music (`tpl.music_bed`):
- One soft bed runs through the whole video. Use a warm pad with a light pluck at 88–96 BPM, sitting 12 dB under the voice. The mix ducks another 3 dB whenever speech is present.
- The bed changes character by section: story and struggle get a pad only, good news gets pad plus pluck, the demo gets a light pulse, and the launch or outro gets a warmer, fuller sound. Cross-fade between sections over 1.5s.
- There is no music silence. A 0.3s drop-out is allowed right before one big reveal per video.

SFX budget:
- **At most 1 SFX per 3 seconds on average, and none on plain cuts.**
- Use SFX only on: a graphic entering (whoosh −24 dB), a pill or tile pop (−28 dB), a status reveal (shimmer −26 dB), a section change (soft riser into a thump, −22 dB), or a count-up (ticks −32 dB).
- Never put SFX on captions, on consecutive beats, or under emotional or personal lines. Let those breathe on the music alone.

---

## 6. Planning a scene (the "be smart" rules)

1. Read the scene's lines. Tag each one as **hook, struggle/story, number, name/brand, good news, demo, list, or call to action**.
2. Pick templates from the trigger table. Each scene gets **one main template and at most one accent** (C2 or C3 or T03).
3. **Never use the same main template in two neighbouring scenes**, and never use one more than 3 times in a whole video (T19 and C1 are exempt).
4. Keep the face on screen for at least 60% of each scene.
5. Keep full-screen inserts to 1.5–5s, in and out on phrase boundaries.
6. Add sound last, following section 5. Remove anything that doesn't mark a new idea.

Trigger lookup:

| Script cue | First choice | Alternatives |
|---|---|---|
| Opening question or hook | T01 | C4, T06 |
| "Mujhe yaad nahi… 3-4 din…" (duration or count) | T04 | T03, T17 |
| Struggle or feelings | T19 + C2 | T03 (time label) |
| Back-story ("last time humne…") | T02 | T05 |
| Good news / approved / published | T15 | T06, T14 |
| Brand or tool mention | T16 | C3, T06 |
| Numbered updates | T09 | T13, T10 |
| Screen demo | T08 | T18, T11 |
| Stats | T17 | T04 |
| Features list | T12 | T07 |
| Launch or event | T06 + T02 | T05 |
| Closing, emotional | T19 + C2, music swells | T03 |
