---
name: nisal-code-quality-guardian
description: Code quality improvement workflow for Nisal's repositories. Use when the user asks to improve code quality, "code quality eka wadi karanna", clean architecture, refactor, remove bugs, make code superb, professionalize a repo, reduce technical debt, improve maintainability, or review/repair frontend, backend, shared packages, tests, and configs.
---

# Nisal Code Quality Guardian

## Purpose

Use this skill to raise code quality without drifting into unrelated rewrites. Improve correctness, readability, maintainability, testability, and verification depth.

## Quality Pass

1. Inventory the repo structure, package scripts, tests, framework, and existing style.
2. Find high-leverage issues first: failing tests, unsafe logic, duplicated business rules, weak validation, brittle API contracts, poor state flow, and deployment blockers.
3. Keep edits scoped to the goal and surrounding ownership boundary.
4. Prefer local conventions over new abstractions.
5. Add or update tests when behavior changes, shared logic changes, or a previous bug can recur.
6. Verify with the strongest practical command set before finalizing.

## Code Quality Checklist

- Correctness: edge cases, null/undefined handling, async errors, race conditions, input validation, auth checks.
- Architecture: clear service boundaries, shared validators, no repeated business logic, no leaky UI/API coupling.
- Maintainability: readable names, smaller functions, focused modules, no dead code, no hidden side effects.
- Type safety: strict types where available, no unnecessary `any`, consistent DTO/schema use.
- Error handling: useful status codes, safe messages, structured logs, no swallowed errors.
- Performance: avoid repeated DB calls, heavy client bundles, blocking loops, unbounded queries, and unnecessary re-renders.
- Security: sanitize inputs, protect secrets, enforce ownership checks, rate-limit sensitive endpoints.
- UX quality: loading/error/empty states, accessible labels, responsive behavior, stable layout.

## Refactor Rules

- Refactor only where it directly improves the requested task or reduces real risk.
- Do not rewrite a whole app to match a preferred style.
- Avoid deleting user changes or generated artifacts unless asked.
- Preserve public API behavior unless the goal explicitly changes it.
- Explain any intentionally deferred cleanup.

## Verification Ladder

Use the first applicable commands, then move down only if blocked:

1. Targeted unit/integration tests for touched code.
2. Typecheck and lint.
3. Build.
4. API smoke test or browser verification.
5. Manual inspection with exact remaining risk when credentials or services block runtime checks.

