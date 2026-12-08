# quality-kit

A Claude Code plugin that reviews, lints and tests an Express API with one command, using two scoped subagents. It is also its own marketplace, so it installs by name.

## What's in it

| Piece | Name | What it does |
|---|---|---|
| Command | `/quality-kit:quality-check [api-folder]` | Runs the whole workflow (see below). The folder defaults to `course-api`. |
| Subagent | `quality-kit:reviewer` | Read-only (`Read`, `Grep`, `Glob`; model `sonnet`). Reviews routes, store and tests against the project's conventions and returns findings plus a list of test gaps. |
| Subagent | `quality-kit:test-writer` | Can edit (`Read`, `Grep`, `Glob`, `Write`, `Edit`, `Bash`; model `haiku`). Adds the missing tests to `tests/`, runs them and reports. It never changes route code. |
| Skill | `quality-kit:api-conventions` | The route, store, error-format (`{ "error": "message" }`, 400/404) and supertest conventions. Claude loads it on its own when you add or change an endpoint or a test. |
| Hook | `PostToolUse` on `Edit\|Write\|MultiEdit` | Runs `eslint --fix` on each `.js` file Claude edits, using the nearest ESLint install. It blocks only when real lint errors remain, so Claude fixes them. If ESLint is missing or can't run (old version, no config), it skips with a note and never blocks the edit. |

## The workflow

```
/quality-kit:quality-check course-api

Step 1 (parallel)   reviewer  ||  npm run lint  ||  npm test
Step 2 (waits for 1) test-writer fills the gaps the reviewer found
Step 3 (waits for 2) lint + test again, then a short report
```

The report lists the review findings, the tests added, before and after test counts, and anything that needs a human. The workflow never edits route or server code; a failing new test means the review found a real bug.

## Install

Claude Code 2.1.275 or later:

```
/plugin marketplace add dkchon/claude-multi-agent-workflow
/plugin install quality-kit@quality-kit-marketplace
```

To try it from a local checkout without installing:

```
claude --plugin-dir .
```

Run `/reload-plugins` after editing a component.

> **Testing tip:** when you load the plugin with `--plugin-dir`, Claude Code treats every file in that folder as plugin code and asks before agents edit it, including `course-api/tests/`. For the `test-writer` step, run in the default permission mode (not auto mode, not `claude -p`) and approve the writes, or test against the installed plugin or a copy of the API outside the plugin folder, where no approval is needed.

## Layout

```
.
├── .claude-plugin/
│   ├── plugin.json
│   └── marketplace.json
├── agents/        reviewer.md, test-writer.md
├── commands/      quality-check.md
├── skills/        api-conventions/SKILL.md
├── hooks/         hooks.json, lint-on-edit.js
├── course-api/    the Express API used to test the plugin
├── README.md
└── NOTES.md
```

Only the two manifests live inside `.claude-plugin/`. The hook script is referenced as `${CLAUDE_PLUGIN_ROOT}/hooks/lint-on-edit.js`, so it resolves wherever the plugin is installed.
