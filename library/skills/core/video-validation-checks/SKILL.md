---
name: video-validation-checks
description: "Check a HyperFrames reel before render: structure, missing assets, layer overlap, Instagram safe zones, font size and contrast, caption and SFX sync, repeated templates, English on screen, final length after 1.15x, and a visual frame review. Use for the validator stage."
---

# Video validation checks

Also use the installed `video-review-and-feedback` skill for contact sheets.

## Checks (each gets pass/fail, the owner stage and a fix hint)
| Id | Check | Owner |
|---|---|---|
| structure | `index.html` loads, timeline registered, every clip has a duration | edit |
| assets | every referenced file exists | edit |
| layers | every animated element is inside a `.layer` wrapper that is not animated | edit |
| overlap | no two text layers overlap unless marked `allowOverlap` | storyboard |
| safezone | important text not in top 220 px or bottom 420 px | storyboard |
| type | body text ≥ 40 px, captions ≥ 52 px, contrast ≥ 4.5:1 | storyboard |
| caption-sync | caption words within ±80 ms of `words.json` | edit |
| sfx-sync | every SFX within ±1 frame (33 ms) of its cut or word | sound |
| ducking | music is under the voice in every VO segment | mix |
| loudness | −14 ±0.5 LUFS, true peak ≤ −1.5 dBTP | mix |
| variety | no main template in two neighbouring scenes, max 3 per video | storyboard |
| english | on-screen text is proper English, spelled right | script |
| length | VO length / 1.15 ≤ 180 s and within ±10% of the target | script |
| visual | frames at every cut and mid-scene look right: no cut-off text, ugly crops, empty frames, glitches | edit |

## How
- Static checks: parse `index.html`, `storyboard.json`, `words.json`, `cues.json`, `loudness.json`.
- Visual: render a low-res preview or grab frames at each cut and mid-scene (`npx hyperframes render` with a low quality setting, or the preview server plus screenshots), build contact sheets in `contact-sheets/`, then look at them.

## Outputs
- `validation.json`: `{"pass":false,"checks":[{"id":"safezone","pass":false,"owner":"storyboard","where":"s05 headline","fix":"move up 140 px"}]}`
- `report.md`: one line per failure, worst first, then what passed.
Set handoff `status` to `failed` when any check fails, naming the owner stages in `summary`.
