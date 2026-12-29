---
name: hinglish-transcription
description: Transcribe the user's own speech with word timings using ElevenLabs Scribe, writing Hinglish in Latin letters, never Devanagari. Use for the transcribe stage of the head-talk pipeline.
---

# Hinglish transcription

1. Extract audio: `ffmpeg -i source.mp4 -vn -ac 1 -ar 16000 audio.wav`.
2. Transcribe with HyperFrames' free local transcriber first: `node <studio>/.claude/skills/hyperframes/scripts/plugin-cli.mjs transcribe source.mp4` (word timings). If the Hinglish comes out poor or in Devanagari, use the ElevenLabs connector (`creative_transcribe_audio`, Scribe) instead and log the credits in `spend.json`.
3. Convert any Devanagari to Latin-letter Hinglish as the user would type it ("mujhe yaad nahi", "3-4 din").
4. Apply fixes from `fixes.json` if the user gave one: `{"map":{"wrong":"right"},"timed":[[t,"wrong","right"]]}`. Fix brand names (ChatGPT, Claude).
5. Outputs: `words.json` (`[{"w":"mujhe","start":0.12,"end":0.34}]`) and `transcript.md` (sentences with timestamps).
On-screen captions later are proper English; the transcript stays in the user's own words.
