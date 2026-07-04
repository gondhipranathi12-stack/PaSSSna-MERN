---
name: api-goal-runner
description: Sustained execution workflow for API, backend, integration, automation, OpenAI API, REST, GraphQL, webhook, server, auth, database, deployment, and bug-fix tasks that the user frames as a goal or asks to continue until done. Use when the user says phrases like "API task ekak", "goal ekak dunnama", "digatama karanna", "stop nokaranna", "nathara karanne nathuwa", "100% iwara wenakam", "complete wenakam", or asks Codex not to stop at planning and to finish the work end to end.
---

# API Goal Runner

## Overview

Use this skill when the user wants an API or backend-related goal executed continuously until it is implemented and verified. Combine goal tracking, repo-native commands, focused debugging, and repeated verification so Codex does not stop at a plan, partial patch, or first failed test.

This skill does not override system, developer, tool, safety, legal, or platform constraints. If the user explicitly stops, pauses, or narrows the task to explanation only, obey the newest instruction.

## Start Protocol

1. Restate the goal in one or two concrete deliverables.
2. If goal tools are available and the user explicitly framed the request as a goal, create or maintain a goal for the objective.
3. Create a short checklist for any task with more than two meaningful steps.
4. Start work immediately once the requested outcome is clear enough.
5. Use `$run-to-completion` as a companion workflow when available, especially for large roadmaps or "do not stop" wording.

If the repo or API target is unclear, inspect the workspace first. Ask a question only when discovery cannot resolve the ambiguity and a wrong assumption could cause real harm.

## API Task Workflow

1. Inventory the project.
   Identify package manager, app layout, API framework, routes/controllers/services, tests, scripts, env examples, deployment config, and existing docs.

2. Define acceptance checks.
   Convert the user's goal into observable checks such as passing tests, successful request/response behavior, valid auth flow, schema migration success, webhook handling, build success, or browser/API smoke test.

3. Implement in small passes.
   Read the relevant code before editing. Make the smallest coherent change, then run the smallest meaningful check.

4. Debug by evidence.
   When a command fails, inspect the actual error, logs, stack trace, network response, database result, or test assertion. Change one meaningful thing and rerun the relevant check.

5. Verify end to end.
   Prefer repo-native tests, typechecks, lint/build commands, API smoke requests, integration tests, or local dev server checks. If full verification needs credentials or external access, run the strongest local substitute and report the exact blocker.

6. Finish only when complete or blocked.
   Do not end after a plan, first implementation, first failure, missing dependency, or incomplete verification when there is still a safe next action.

## Persistence Rules

Repeat this loop until the goal is genuinely handled:

```text
inspect -> implement -> verify -> read failure -> fix -> verify again
```

Continue through:

- Missing dependencies that can be installed safely with the repo's package manager.
- Failing tests that provide actionable errors.
- Type, lint, build, CORS, route, auth, schema, serialization, and env wiring issues that can be investigated locally.
- Context changes discovered during implementation.
- Large tasks that need multiple checkpoints.

Stop only when:

- The requested API behavior is implemented and verified.
- A true external blocker requires user credentials, account access, production approval, missing files/assets, paid changes, or a business decision.
- Continuing would require destructive, unsafe, prohibited, or production-impacting action.
- The user explicitly says to stop, pause, or only report status.

## Goal Tool Use

When goal tools are available:

- Create a goal only when the user explicitly asks for a goal, says "goal ekak", or otherwise clearly requests persistent execution.
- Update the active goal only when it is actually complete or truly blocked according to the platform rules.
- Do not mark a goal complete because the turn is ending, context is low, tests are still failing, or the work merely has a plan.
- Keep checklist status aligned with the real work: one item in progress at a time, completed only after evidence exists.

When goal tools are unavailable, keep an inline progress ledger in the conversation and continue executing within the turn.

## API-Specific Checks

Prefer the strongest relevant checks from this list:

- Unit or integration tests for route handlers, services, validators, auth, database, queues, and webhooks.
- Typecheck, lint, build, and package scripts listed in `package.json`, `pyproject.toml`, `go.mod`, or equivalent.
- Local API smoke calls with `curl`, PowerShell `Invoke-WebRequest`, Postman collections, or repo scripts.
- Database migration or seed dry runs when available and safe.
- Contract validation for request/response schemas, status codes, pagination, errors, idempotency, and auth.
- Deployment config validation for Vercel, Railway, Cloudflare Workers, Docker, env vars, and redirects/rewrites.

Do not fake an API verification. If a live call cannot run because credentials or services are missing, say exactly what was checked locally and what remains blocked.

## Communication

Give short progress updates while working for a long time. Mention what was inspected, what changed, what check is running, and what the next failure or blocker is.

Final responses should be concise and include:

- What was completed.
- Important files changed.
- Verification commands and results.
- Remaining blockers, only if any.
