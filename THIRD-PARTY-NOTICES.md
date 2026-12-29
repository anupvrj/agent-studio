# Parts made by others

Agent Studio contains work by other people. Their licences apply to those parts, not the licence in LICENSE.md. The full texts are in `licenses/` or next to the files.

## Skills

In `library/skills/vendor/`, copied at the version in the folder name:

| Pack | Licence | Text |
|---|---|---|
| [heygen-com/hyperframes](https://github.com/heygen-com/hyperframes) | Apache 2.0 | `licenses/heygen-com-hyperframes.txt` |
| [nexu-io/openmotion](https://github.com/nexu-io/openmotion) | Apache 2.0 | `licenses/nexu-io-openmotion.txt` |
| [iart-ai/motion-skills](https://github.com/iart-ai/motion-skills) | MIT | `licenses/iart-ai-motion-skills.txt` |
| [Jakeschincariol/instagram-agent-skill](https://github.com/Jakeschincariol/instagram-agent-skill) | MIT | `licenses/Jakeschincariol-instagram-agent-skill.txt` |
| [bradautomates/claude-video](https://github.com/bradautomates/claude-video) | MIT | `licenses/bradautomates-claude-video.txt` |

## Scene templates

- Templates in `library/template-group/` whose name starts with `hf-` or `v-`, and those in `library/templates/` that start with `hf-`, come from the [HyperFrames registry](https://github.com/heygen-com/hyperframes) under Apache 2.0, unless their `template.json` names another licence. The `v-` ones were changed for this project: they were laid out again for vertical video. The pictures inside them come with the registry.
- [GSAP](https://gsap.com) animates the templates. It is free under [GreenSock's standard licence](https://gsap.com/community/standard-license/), which does not allow it in some tools that compete with Webflow's animation builder.
- three.js is under the MIT licence; its text is next to the files.
- The Claude logo in some templates belongs to Anthropic. It is there to show which product a scene talks about.

## Photos

These photos come from [Pexels](https://www.pexels.com/license/), which allows free use and changes. Do not show the people in them in a bad light, and do not sell the photos as they are. They are placeholders: use your own pictures in your videos.

| Used in | Photographer | Photo |
|---|---|---|
| `person-panel-hook`, `split-photo-compare` | Ketut Subiyanto | [4307713](https://www.pexels.com/photo/4307713/) |
| `person-panel-hook`, `split-photo-compare` | Shantanu Kumar | [16474886](https://www.pexels.com/photo/16474886/) |
| `cta-comment-phone` | MART PRODUCTION | [8217475](https://www.pexels.com/photo/8217475/) |
| `browser-count-card` | Vishnu R Nair | [1105666](https://www.pexels.com/photo/1105666/) |
| `photo-big-stat` | cottonbro studio | [3205566](https://www.pexels.com/photo/3205566/) |
| `quote-card-photo` | cottonbro studio | [5971459, a frame of the video](https://www.pexels.com/video/5971459/) |
| `page-stamp`, `macro-word-squiggle` | kaboompics | [4207707](https://www.pexels.com/photo/4207707/) |

The websites, repositories, logos and the resume in the other templates are made up.

## Fonts

Inter, Instrument Serif, Geist, Carlito, JetBrains Mono and the other fonts are under the SIL Open Font License 1.1. The texts are next to the font files, or at the address inside the font.

## Other files

- `apps/studio/public/logos/`: from [Simple Icons](https://simpleicons.org), CC0 1.0. The names and logos are trademarks of their owners.
- `library/toolkits/talking-head/selfie_seg.tflite`: the selfie segmentation model of [MediaPipe](https://github.com/google-ai-edge/mediapipe), Apache 2.0.
- The sound effects in `library/sound/sfx/` were made for the Studio with `library/sound/make-sfx.py`.

Packages that setup downloads, such as Next.js, React and LangGraph, come with their own licences in `node_modules/`. FFmpeg, Python, yt-dlp, Claude Code and Codex are separate programs with their own terms.
