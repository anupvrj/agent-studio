---
name: sound-design-cues
description: Plan the music bed and place sound effects on cuts and meaningful actions only, from the user's music folder and the sound catalogues, writing cues.json and music_plan.json. Use for the bgm and sfx stage.
---

# Sound design cues

Also read section 5 of `library/toolkits/talking-head/TEMPLATES.md`.

## Libraries
- Music: the user's own music folder (your task names it; file names often say mood and length) and `library/sound/mine/`. The Studio comes without music.
- Sound effects: `library/sound/sound-catalog.json` lists the effects that come with the Studio (`id, file, category, mood, seconds, lufs, licence, tags`; `file` is relative to the catalogue). Never change it.
- The user's own sounds: `library/sound/mine/catalog.json`, same fields. Add every new sound you make or license there and save the file in `library/sound/mine/`, so it is reused next time.
- Missing sounds: generate with ElevenLabs (`eleven_text_to_sound_v2`, about 2-4 credits each; music with `eleven_music_v2_5`, instrumental, video length + 2 s). Generating spends credits: stay inside the run's budget and log it in `spend.json`.

## Music
- One bed for the whole video, or two with a planned switch at the twist (cross-fade 1.5 s).
- Mood from the format skill. 88-96 BPM warm pad with light pluck is the default soft SaaS bed.
- No music silence, except one 0.3 s drop-out right before the biggest reveal.

- **No music yet** (no music folder and nothing in `library/sound/mine/`): make one bed with ElevenLabs when it is connected and the budget allows. If not, write an empty `beds` list, carry on with voice and effects only, and say in `for_user` that the video has no music and that the user can add a music folder. Never take music from the web.

## SFX
- At most one SFX per 3 s on average, none on plain cuts, none on captions, none on two beats in a row, none under emotional lines.
- Meaningful map: whoosh on graphic entrances and transitions, keyboard typing on typed text, paper fold on newspaper cuts, pop on stickers and pills, shimmer on a status reveal, riser into the payoff, hit on the big number, cash register on money, camera shutter on photos, ticks on a count-up.
- Levels: whoosh −24 dB, pop −28 dB, shimmer −26 dB, riser/thump −22 dB, ticks −32 dB (relative to full scale before the mix).

## Outputs
- `music_plan.json`: `{"beds":[{"file":"…","start":0,"end":92.4,"gain_db":-12,"fade_in":0.5,"fade_out":1.5}],"dropouts":[{"at":61.2,"len":0.3}]}`
- `cues.json`: `[{"t":1.42,"sound":"whoosh-short-03","file":"…","gain_db":-24,"scene":"s02","reason":"card enters"}]`, times at 1x, snapped to scene cuts or word times.
