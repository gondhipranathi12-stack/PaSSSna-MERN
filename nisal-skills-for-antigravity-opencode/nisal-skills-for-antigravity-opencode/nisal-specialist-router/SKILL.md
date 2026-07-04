---
name: nisal-specialist-router
description: Specialist-skill routing layer for Nisal's work. Use when the user asks for "special agents", "eka eka dewal walata agentla", "best skill use karanna", "auto skill use karanna", "skills automatically use karanna", "hama dema balala", "auto planning", "plugin use karanna", "AI support ganna", "superb widiyata", broad repo work, or any task that needs choosing multiple skills across planning, code quality, API, frontend, deployment, security, performance, GitHub, Vercel, Cloudflare, Figma, OpenAI, documents, or spreadsheets.
---

# Nisal Specialist Router

## Purpose

Use this skill to choose the smallest useful set of specialist skills and tools for a task. Route work quickly, avoid duplicated effort, and keep the user moving toward verified output.

## Routing Protocol

1. Identify the task type before editing.
2. Pick one primary specialist skill and at most three companion skills unless the task is a large roadmap.
3. Use `$nisal-auto-skill-runner` when the user wants skills chosen automatically or when a broad task needs multiple skills.
4. Use `$nisal-auto-planner` whenever the task has multiple meaningful steps or the user asks for auto planning.
5. Use `$nisal-plugin-ai-orchestrator` when plugins, connectors, Opus 4.8, Claude Code, OpenCode, or second-model support may help.
6. Use `$nisal-repo-memory` whenever the repo is one of Nisal's known projects or the user asks to use previous work.
7. Use `$nisal-roadmap-keeper` and `$run-to-completion` for large multi-step work.
8. Use `$nisal-fast-work-loop` when speed, cost, or "ikman karanna" matters.
9. Report connector/login blockers only after trying local inspection first.

## Skill Matrix

- API/backend goal: `$api-goal-runner`, `$nisal-api-hardener`, `$nisal-test-failure-fixer`.
- Auto skill selection: `$nisal-auto-skill-runner`, `$nisal-specialist-router`, `$nisal-work-pack`.
- Auto planning/roadmap: `$nisal-auto-planner`, `$nisal-roadmap-keeper`, `$run-to-completion`.
- Plugins/external AI: `$nisal-plugin-ai-orchestrator`, `$opus-4-8-mode`.
- Code quality/refactor: `$nisal-code-quality-guardian`, `$react-best-practices`, `$nextjs`, `$workers-best-practices`.
- Frontend/UI polish: `$nisal-frontend-polish`, `$verification`, `$agent-browser-verify`, `$shadcn`.
- Tests/build failures: `$nisal-test-failure-fixer`, `$gh-fix-ci`, `$verification`.
- Deployment/release: `$nisal-deploy-guardian`, `$vercel-cli`, `$deployments-cicd`, `$env-vars`, `$wrangler`.
- Security/performance: `$nisal-security-performance-sweep`, `$security-scan`, `$web-perf`, `$vercel-firewall`.
- GitHub/PR/CI: `$github`, `$gh-address-comments`, `$gh-fix-ci`, `$yeet`.
- OpenAI/AI app work: `$openai-docs`, `$openai-agents-sdk`, `$build-chatgpt-app`, `$ai-sdk`, `$ai-gateway`.
- Product/design: `$figma-use`, `$figma-generate-design`, `$creative-production:explore` when available.
- Docs/decks/sheets: use the relevant Documents, Presentations, or Spreadsheets skill.

## Operating Rules

- Prefer installed skills and local project scripts before browsing or inventing a new workflow.
- If a specialist skill gives stricter instructions than this router, follow the specialist skill for that domain.
- Do not call every possible skill. Choose only the ones that change the outcome.
- Keep a small decision ledger: selected skills, reason, and verification target.
