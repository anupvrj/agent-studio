# Agent Studio

A local web UI to build and run Claude Code agent pipelines. Everything it makes is a plain file that Claude Code already understands, so nothing is locked into the UI.

## Start it

Run `npm run setup` in the project root. The [README there](../../README.md) says what it does on Mac, Linux and Windows. After that, from the project root or from `apps/studio`: `npm start`, `npm restart` (builds the newest code first), `npm stop`, and `npm run undo` for the version before the last restart.

The Studio is at http://localhost:4700 and only listens on this computer (127.0.0.1). The scripts are in `scripts/`: `setup.mjs`, `studio.mjs` (start and stop) and `windows.mjs`, which passes the commands on to WSL.

### Your account

The first time, the Studio asks for a name, an email and a password. This account is only for your copy: it is kept encrypted on your computer (of the password only a salted scrypt hash), works without internet and is never sent anywhere. Making it needs a code that the Studio shows outside the browser, so a program on your computer can not claim the Studio before you.

Other browsers sign in with the email and password. Forgot the password? Choose "Reset it on this computer" on the sign-in page and type the code the Studio shows. Settings, Account has your details and the signed in browsers.

Something with a **Beta** tag works but is still being tested.

For UI work, `npm run dev` serves the same app with hot reload.

## How it is built

- **UI:** Next.js (App Router) in `app/` and `components/`. Every screen has its own URL (`/projects/<id>/<step>`, `/agents/<name>`, `/workflows/<id>`, `/ai-models?tab=steps` …), with a collapsible sidebar and a ⌘K command bar.
- **Engine:** plain Node in `server/` (skills, rules, agents, pipelines, runner, scheduler). `server.js` runs both on one port: `/api/*` goes to the engine, everything else to Next.

## Screens

Overview (runs this week, success rate, spend, activity chart, recent runs, what needs you, next schedules, setup guide), Runs, Schedules, Pipelines, Agents, Skills, Rules, Settings (workspace folder, Claude Code version, where every file lives).

## What each screen writes

| Screen | Writes | Notes |
|---|---|---|
| Skills | `library/skills/{core,learned,vendor}/<skill>/SKILL.md`, enabled ones symlinked into `.claude/skills/` | New skill form, edit any file, upload (files, folder or .zip), GitHub import with a risk scan, "Ask Claude to review", update check against the pinned commit. Your `~/.claude/skills` are listed read-only. |
| Rules | `rules/<pack>/<rule>.md` | Upload .md files or write them here. Agents bake picked rules into their instructions; pipelines add packs to every stage. |
| Agents | `.claude/agents/<name>.md` (+ builder state in `.studio/agents/<name>.json`) | Name, goal, description, instructions ("Draft with Claude"), skills, rules, guardrails, tool tick-boxes, shell command patterns, MCP tools, blocked tools, permission mode, model, effort, max turns. "Test" runs it once. Works with `claude --agent <name>` too. |
| Pipelines | `pipelines/<id>.yaml` | Drag agents onto the canvas, connect them. Each stage lists output files; each link carries chosen outputs to the next stage. Optional approval gate per stage. |
| Runs | `projects/<run-id>/` | One folder per stage (`01-<stage>/`) with `prompt.md`, the outputs and `handoff.json`. Logs in `logs/`. Stop, retry, re-run from a stage, approve gates. |
| Schedules | `.studio/schedules.json` | Cron in local time, a fixed goal or a queue of goals (one per run), Run now. |

## How a run works

Each stage is one headless Claude Code session started in the suite folder:

```
claude -p --agent <agent> --output-format stream-json --verbose \
  --permission-mode <agent's mode> --allowedTools <ticked tools>   < prompt.md
```

The prompt tells the agent the run goal, where its input files are, which output files it must create, the pipeline's rules, and to finish with `handoff.json`. A stage fails if Claude Code errors, the agent reports `failed`, or a declared output file is missing, and later stages wait. Stages whose inputs are ready run in parallel (up to "Stages at once").

The exact command for every stage is shown under the stage in the Runs screen, so any stage can be re-run by hand in a terminal.

## Limits to know

- Schedules fire only while the Studio is running and the Mac is awake.
- Runs are headless, so a tool that is not ticked is refused rather than asked about. Approval gates in the pipeline are the place to pause for you.
- Deleting anything in the UI moves it to `.studio/trash/`.
