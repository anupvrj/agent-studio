# Template library v1

Ready-made 1080x1920 reel scenes that `steps/compile.mjs` fills with a storyboard's props, with no AI, to build the edit. The director (screen-writer-agent, `template-catalog` skill) picks one template per beat. A scene that no template can show becomes `"custom"`, and scene-builder-agent writes it in the same format.

- **56 templates** are listed in `index.json`. 32 were built for the Studio. 24 were imported from the HyperFrames registry: 14 blocks and 10 caption engines.
- **Themes** live in `library/themes/*.json` (default, warm-paper, anti-jobs). A template reads only theme CSS variables (`--c-bg --c-ink --c-accent --c-accent-dark --c-dark --c-card --c-muted --c-mark --font-head --font-body --font-serif --font-mono`), so any theme can be used with it.
- `registry-import.json` records what was imported from the registry, what was skipped and why.

## A template folder

| File | What it is |
| --- | --- |
| `template.html` | A fragment: `<style>`, markup, one `<script>`. Every animated element sits in a plain `<div class="layer" data-name>` wrapper. The script only adds tweens to `tl` (the reel timeline), using `T(t)` (seconds after the scene starts), `D` (the scene length), `S` (the scene start) and `counter(sel)`. |
| `template.json` | Metadata: id, name, category, description, best_for, duration {min,max,default}, theme, props (type, max_chars, default), key_moment (used for the preview), notes, source and licence. |
| `preview.png` | The key moment with the default props, rendered by HyperFrames. |
| `assets/` | Images and video that the template uses by default. |

Template text uses Mustache-like syntax:
- `{{x}}` inserts escaped text, `{{{x}}}` inserts raw text and `{{json x}}` inserts JSON.
- `{{#list}}…{{/list}}` repeats a section and `{{^x}}` renders when x is empty. Inside a section, `{{@i}} {{@n}} {{@count}} {{@first}} {{@last}}` give the item's position.
- `{{= js }}` evaluates a JS expression; the expression cannot contain `}`.
- `/* KIT name */` pastes in a shared CSS kit from `_shared/`.

Special kinds:
- **Transition templates** are script-only and use `{{#in}}`/`{{#out}}`.
- **Caption templates** render one clip per phrase.
- **`hf-*` blocks** are mounted as sub-compositions; their text and images are swapped through `replace` / `images` in template.json.
- **`hf-caption-*` engines** are mounted once over the whole reel, with the reel's words.

## Commands

All commands run from the suite root. HyperFrames needs Node 22.19 or newer (`node --version` shows yours).

```bash
node library/templates/_tools/build.mjs                    # render every preview.png, rewrite index.json and the graph index
node library/templates/_tools/build.mjs logo-card-fan      # one template only
node library/templates/_tools/build.mjs --no-preview       # index.json only
node library/templates/_tools/import-registry.mjs          # re-import the HyperFrames registry blocks (writes registry-import.json)
node steps/compile.mjs --preview logo-card-fan --out /tmp/p --theme warm-paper   # one scene project to open or snapshot
```

To compile a whole reel by hand (the pipeline's edit stage does this itself):

```bash
node steps/compile.mjs --storyboard storyboard.json --words words.json --mix mix_preview.wav --cues cues.json --look look.json --out OUT --run RUN_DIR [--still-fallback]
```

## Graphify (asking the graph instead of opening files)

graphify's AST extractor does not read HTML or JSON. For that reason, `_tools/graph-index.mjs` writes `_index/catalog.mjs`, which has:
- one function per template, named after its id with `_` for `-`;
- one function per category and one per theme, each calling its templates.

`build.mjs` regenerates it. The graph is in `library/templates/graphify-out/` and is also merged into the global graph as `templates`.

```bash
cd library/templates
node _tools/graph-index.mjs && graphify update .           # after adding or changing templates
graphify callees category_stat                             # every stat template (category_hook, category_list, category_transition, category_caption, ...)
graphify callees theme_warm_paper                          # templates made for a theme
graphify def logo_card_fan                                 # one template's summary line and where it is listed
graphify query "count up a big number" --budget 800        # nearby templates
```

From another folder, add `--graph library/templates/graphify-out/graph.json`.

The Studio code has its own graph in `apps/studio/graphify-out/` (global tag `agent-studio`):

```bash
cd apps/studio
graphify extract . --code-only --global --as agent-studio  # full rebuild (local, no LLM); .graphifyignore skips node_modules, .next, public
graphify update .                                          # after code changes
graphify cluster-only . --no-viz                           # GRAPH_REPORT.md
graphify def launchFanOut; graphify callers runItem; graphify outline server/lib/runner.js
```

## Licences

- **Built templates:** each template.json `source` names the run it came from and the licence of every stock asset (Pexels photos and videos under the Pexels licence).
- **Registry blocks and caption engines:** HyperFrames registry v0.10.56, Apache-2.0. `hf-*` blocks that look like real apps (Instagram, TikTok, Spotify, Slack, ChatGPT, Claude) carry a note. Use them as parody or commentary, never to look like the real thing.
