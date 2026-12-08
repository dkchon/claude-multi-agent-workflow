---
description: Run the full quality workflow on an Express API folder: review, lint and test in parallel, then fill test gaps and verify
argument-hint: [api-folder, default course-api]
allowed-tools: Agent, Read, Grep, Glob, Bash(npm --prefix:*)
---

Run the quality workflow on the API in `$ARGUMENTS` (use `course-api` if that is empty). Call that folder the API folder. Run npm for it as `npm --prefix <api-folder> test` and `npm --prefix <api-folder> run lint`, which works from any directory.

## Step 1: run these three in parallel
These are independent, so start all three in a single message and wait for all of them:
- the `reviewer` subagent on the API folder, asking for its findings and test gaps
- `npm --prefix <api-folder> run lint`
- `npm --prefix <api-folder> test`

## Step 2: wait for step 1, then close the test gaps
This step depends on the reviewer's test gaps and on the baseline test results, so don't start it until step 1 has fully finished.
- If the reviewer listed no test gaps, skip this step.
- Otherwise run the `test-writer` subagent once. Give it the API folder, the full test-gaps list and the step 1 test results. Don't pass it the `bug` findings, because it only writes tests.

## Step 3: wait for step 2, then verify
Run the lint and test commands again, now that tests have been added, and compare with step 1.

## Report
End with a short report, nothing else:
- **Review:** the reviewer's findings, most severe first, each with `file:line`
- **Tests added:** names, or "none needed"
- **Before and after:** test count and pass/fail, lint result
- **Needs a human:** any `bug` finding, or any new test that fails (do not fix routes yourself)
