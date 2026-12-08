# NOTES: quality-kit

## What it does and how to install it
`quality-kit` is a code-quality plugin for small Express APIs. Its one command, `/quality-kit:quality-check [api-folder]`, runs a read-only `reviewer` subagent, lint and the test suite together, then a `test-writer` subagent that adds the tests the review found missing, then verifies again. A skill (`api-conventions`) holds the project's route and test conventions, and a `PostToolUse` hook runs `eslint --fix` on every `.js` file Claude edits.

Install, on Claude Code 2.1.275 or later:
```
/plugin marketplace add dkchon/claude-multi-agent-workflow
/plugin install quality-kit@quality-kit-marketplace
```
For a local try-out, run `claude --plugin-dir .` from the repo root. The API to test against is `course-api/` (`cd course-api && npm install` once).

## One scoping decision: why the two agents differ
The `reviewer` gets only `Read, Grep, Glob` and the `sonnet` model. It judges code, which is the hard part of the job, and it must not be able to change what it is judging, so it has no `Write`, `Edit` or `Bash`. The `test-writer` is the opposite: it gets `Write`, `Edit` and `Bash` because it has to create test files and run `npm test`, but its job is copying an existing test pattern, so I gave it the cheaper `haiku` model. Its prompt also limits it to `tests/`, and it has to report a suspected route bug instead of "fixing" it. In the real run this paid off: four of its new tests failed against bugs the reviewer had found (no JSON error handler, weak `POST` and `PUT` validation), and nothing was changed to hide them.

## One orchestration decision: parallel versus sequential
Step 1 runs the reviewer, `npm run lint` and `npm test` in parallel because none needs another's output: they only read the code, and the slow part (the reviewer reading files) overlaps with the two npm commands. Step 2 (`test-writer`) runs after step 1 because it needs the reviewer's list of test gaps and the baseline test result, and it writes to `tests/`, so it must not run while the others read the same files. Step 3 (verify) runs after step 2 because it only means something once the new tests exist. I checked the order in the session transcript: the first API message contained the reviewer and both npm calls together, the second the `test-writer` alone, and the third the two verifying npm calls together.

## Local test: `claude --plugin-dir .` against `course-api/`
I loaded the plugin from the repo root with `claude --plugin-dir .` and ran `/quality-kit:quality-check course-api` against the real `course-api/` in this repo, in an interactive session. Result:

| | Tests | Pass | Fail | Lint |
|---|---|---|---|---|
| Before | 5 | 5 | 0 | clean |
| After | 28 | 15 | 13 | clean |

The reviewer reported five findings in the API, and the 13 failing new tests map to them: weak `PUT` validation (null, empty or non-string fields), weak `POST` validation (whitespace-only or non-string values), no JSON error for malformed JSON on `POST` and `PUT`, an HTML 404 for unknown routes, and a non-numeric id returning 404 where a test expects 400. I did not change any route to make them pass, because the workflow only finds problems and a person decides what the right behaviour is. The 13 failing tests are therefore not committed in this PR, so `course-api/` stays exactly as provided.

**One thing to know when you run it:** with `--plugin-dir .`, Claude Code treats the whole repo as the plugin folder and asks before editing any file in it ("sensitive file"), and that includes `course-api/tests/`. So `test-writer` can only add tests if you are asked and you approve. In a session in auto mode, or in `claude -p`, nobody can approve, the writes are refused and the agent stops and reports instead of working around the check; that is what happened in my first attempts. Switch to the default permission mode (Shift+Tab), then approve the writes to `course-api/tests/`. When the project is outside the plugin folder (the installed plugin, or a copy of `course-api/`), no prompt appears and the workflow runs without approvals: a run of the installed plugin in a clean project went from 5 tests to 19 (15 passing, 4 failing).
