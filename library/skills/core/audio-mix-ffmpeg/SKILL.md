---
name: audio-mix-ffmpeg
description: "Mix voice-over, music bed and sound effects locally with ffmpeg: duck music under the voice, place SFX, normalise to -14 LUFS and -1.5 dBTP, and export separate stems. Use for the voice-mixer stage."
---

# Audio mix with ffmpeg

ElevenLabs makes sounds; the mix itself is done locally with ffmpeg (fast and exact).

## Steps
1. Inputs: `vo.wav`, `music_plan.json`, `cues.json`, sound files. Resample everything to 48 kHz stereo.
2. **Music stem:** cut and fade each bed per `music_plan.json`, set gain (about −12 dB under the voice), then duck another 3-6 dB wherever the voice speaks:
   `[music][vo]sidechaincompress=threshold=0.03:ratio=8:attack=15:release=350[ducked]`
   Apply drop-outs with `volume=enable='between(t,A,B)':volume=0`.
3. **SFX stem:** place each cue with `adelay=<ms>|<ms>` and `volume=<gain>dB`, then `amix=inputs=N:normalize=0`.
4. **Preview mix:** `amix` of vo + ducked music + sfx (`normalize=0`), then two-pass `loudnorm=I=-14:TP=-1.5:LRA=11` (measure first, apply with the measured values).
5. Export `mix_preview.wav` and stems in `stems/`: `vo.wav`, `music_ducked.wav`, `sfx.wav` (each the full length, so the editor can keep them as separate clips).
6. Measure the result with `ffmpeg -i mix_preview.wav -af ebur128=peak=true -f null -` and write `loudness.json` (`{"lufs":-14.1,"true_peak":-1.6,"lra":7.2}`).

## Checks
- Integrated −14 ±0.5 LUFS, true peak ≤ −1.5 dBTP.
- Voice is always clearly above the music (spot check 5 points).
- No clipping, no audio stopping before the video ends.
