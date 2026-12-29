---
name: voice-over-elevenlabs
description: Generate the voice-over in the ElevenLabs voice the user chose in Settings, one take per beat, with word-level timings, a full VO track and an MP3 copy. Use for the voice-over stage.
---

# The user's voice-over with ElevenLabs

Also read the installed `elevenlabs-voiceover` skill when it loads; this skill sets the house choices.

## House settings
- Voice: the one the user chose in Settings. Your task names it and its id. Never pick another one. If your task says no voice is chosen, stop with `needs_input` and ask the user to choose one in Settings.
- Model: `eleven_v4` with light emotion tags (`[warmly]`, `[excited]`, `[serious]`), one model for the whole video. If takes drift in accent or pitch, switch the whole VO to `eleven_multilingual_v2`, never per beat.
- Natural delivery: contractions, short sentences, no shouting.
- **Pace: the delivered voice is at least 1.15x the user's natural pace (about 178 words a minute or faster), made HERE, not at render.** the user renders the video himself in HyperFrames, so whatever speed vo.wav has is the speed of the Reel. Slow reels lose viewers.

## Steps
1. Read `beats.json`. Add up the VO words and estimate credits (about 1 credit per character on most plans). If the estimate is above the run's ElevenLabs budget in the brief, stop with `needs_input` and the estimate.
2. Create one ElevenLabs flow for the run and put every generation on it.
3. Generate one take per beat (`vo_beatNN.wav`), so one line can be redone later without touching the rest.
4. Get word timings: transcribe each take (or the joined track) with Scribe and keep word start/end times.
5. Trim breaths and gaps longer than 0.3 s between beats; keep 0.10-0.20 s natural pauses.
5b. **Speed it up naturally.** First ask ElevenLabs for a slightly faster read (`voice_settings.speed` about 1.08-1.12; eleven_v4 and multilingual_v2 both take it). Measure words per minute on the joined track. Then close the gap to the target with ffmpeg's pitch-preserving `atempo` on the whole joined track (never per beat): `ffmpeg -i vo_joined_1x.wav -af atempo=<factor> vo.wav`, where factor = 178 / measured_wpm (at least 1.0, at most 1.15). Listen-check two beats: no chipmunk pitch, no clipped consonants. If it sounds rushed, lower ElevenLabs speed and use a little more atempo, or the reverse. Keep `vo_joined_1x.wav` too.
6. Join the beats into `vo.wav` (48 kHz, mono or stereo, no normalising yet) and export `vo.mp3` (192 kbps). The user wants the voice as its own file.
7. Write `words.json`: `[{"w":"This","start":0.00,"end":0.18,"beat":"b01"}]`, times in seconds on the FINAL sped-up `vo.wav` (transcribe the final file, or divide the 1x times by the atempo factor and spot-check). Every later stage times scenes from these.
7b. In handoff.json add `"pace": {"wpm": <final>, "elevenlabs_speed": <x>, "atempo": <y>, "effective_speedup": <vs 155 wpm>, "seconds": <final length>}`.
8. Log credits in `spend.json`.

## Checks
- Every word in `beats.json` is spoken and present in `words.json` (fix mispronounced names by respelling in the TTS text only).
- Final `vo.wav` is 175-185 words a minute (the user's 155 × 1.15 or a touch faster) and sounds natural.
- Final `vo.wav` length is within the target length (it is already the posted speed).
