---
name: opus-4-8-mode
description: Opus-class model routing and deep-work fallback for hard coding, architecture, security, debugging, roadmap, and creative product tasks. Use when the user asks for Claude Opus, Opus 4.8, "best model", "deep thinking", "work like Opus", or wants maximum-quality reasoning while controlling credits.
---

# Opus 4.8 Mode

## Overview

Use this skill to decide whether to call an Opus-class external model or to run an Opus-style workflow locally. Optimize for verified progress, not model prestige.

## Model Routing

Prefer local Codex plus deterministic tools for normal work. Use Opus-class routing only for:

- complex architecture or migration planning
- hard debugging after normal inspection is not enough
- security/threat-model work with meaningful risk
- large roadmap decomposition where a second high-quality pass helps
- creative product/UI direction when the user explicitly asks for top quality

Verified OpenCode/OpenRouter models:

```text
openrouter/anthropic/claude-opus-4.8
openrouter/anthropic/claude-opus-4.8-fast
openrouter/~anthropic/claude-opus-latest
```

Use OpenCode for an Opus pass when the user asks for it or the task clearly needs it:

```powershell
opencode run -m openrouter/anthropic/claude-opus-4.8 --prompt "Inspect the repo and propose the safest plan for ..."
opencode run -m openrouter/anthropic/claude-opus-4.8-fast --prompt "Give a fast second opinion on ..."
```

Claude Code accepts `--model opus` and full model names such as `claude-opus-4-8`, but do not claim direct Anthropic Opus access until Claude Code auth/model availability succeeds for the current account.

## Opus-Style Fallback

If Opus access is unavailable, too costly, or unnecessary, work in this mode:

1. Restate the real goal and success evidence.
2. Inventory facts from files, commands, docs, and current app state.
3. List the main risks and unknowns before choosing an approach.
4. Generate two or three plausible strategies for architecture, product, or creative work.
5. Pick the path that best fits the repo and explain the tradeoff briefly.
6. Implement in small verified passes.
7. Keep a short ledger of commands, decisions, blockers, and verification.
8. Ask only when credentials, payment, irreversible actions, or production changes are required.

## Credit Control

- Use `openrouter/anthropic/claude-opus-4.8-fast` for quick second opinions.
- Use full `openrouter/anthropic/claude-opus-4.8` only for genuinely hard/high-value work.
- Do not call Opus for simple file reads, package installs, formatting, routine tests, or obvious fixes.
- Prefer one focused Opus prompt over repeated broad prompts.
- Include exact repo path, target files, current error output, acceptance criteria, and what has already been tried.

## Output Standard

When this skill affects the work, report:

- whether Opus was actually called or only emulated
- which model was used, if any
- what evidence changed the plan
- what was verified and what remains blocked
