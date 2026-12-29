---
name: pipeline-orchestration
description: "Run a pipeline YAML stage by stage from the terminal as the conductor: read pipelines/<id>.yaml, start each stage's agent with its inputs, check handoff.json, retry or loop validator failures back, and stop at approval gates. Use when running a pipeline without the Studio."
---

# Pipeline orchestration (terminal)

The Studio runs pipelines by itself. This skill is for running one from a plain `claude --agent pipeline-conductor` session.

1. Read `pipelines/<id>.yaml`: stages, `needs`, `inputs` (`stage.output`), `outputs`, `gate`.
2. Create `projects/<date>-<slug>/` with `00-brief/brief.md` (goal, the user's answers, defaults used).
3. Ask the user only what matters, once: length (60/90/150/180, default 90), angle, video type, publish or not. Scheduled runs with no answer use the defaults: 90 s, the user's voice, soft SaaS look, render only.
4. Run stages in dependency order with the Agent tool, one subagent per stage, passing: the goal, the stage folder `NN-<id>/`, the input file paths, the outputs it must write, the pipeline's rules. Stages whose inputs are ready may run in parallel.
5. After each stage read its `handoff.json`. `ok`: continue. `needs_input`: ask the user. `failed`: retry once with the reason.
6. Validator failures go back to the owner stage named in `validation.json`, at most two loops, then stop and ask the user.
7. `gate: approval` stages wait for the user's explicit yes. The publish stage always waits.
8. Keep `run.json` updated after every stage: stage states, timings, costs.
