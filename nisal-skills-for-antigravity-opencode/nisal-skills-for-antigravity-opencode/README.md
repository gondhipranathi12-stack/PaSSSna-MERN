# Nisal Skills Bundle For Antigravity And OpenCode

This bundle contains the custom Codex skills made for Nisal's workflow.

## Included Skills

- `nisal-work-pack`
- `nisal-auto-skill-runner`
- `nisal-specialist-router`
- `nisal-auto-planner`
- `api-goal-runner`
- `nisal-plugin-ai-orchestrator`
- `nisal-code-quality-guardian`
- `nisal-fast-work-loop`
- `nisal-repo-memory`
- `nisal-api-hardener`
- `nisal-frontend-polish`
- `nisal-test-failure-fixer`
- `nisal-deploy-guardian`
- `nisal-security-performance-sweep`
- `nisal-roadmap-keeper`
- `opus-4-8-mode`

## How To Give This To Another Agent

Give the full folder, or the zip file generated beside this folder, to Antigravity or OpenCode.

Ask the agent to read:

1. `nisal-work-pack/SKILL.md`
2. `nisal-auto-skill-runner/SKILL.md`
3. Any companion skill referenced by those files that matches the task.

## Main Prompt

Use this as the default prompt:

```text
Use the Nisal skills bundle. Start with nisal-work-pack/SKILL.md and nisal-auto-skill-runner/SKILL.md. Automatically choose the right companion skills for my task, create a concise plan when needed, execute the work, verify it, and report only real blockers.
```

## API Goal Prompt

```text
Use api-goal-runner/SKILL.md with nisal-api-hardener/SKILL.md. Treat this as an API/backend goal and keep working until the implementation is verified or there is a real blocker.
```

## Plugin And External AI Prompt

```text
Use nisal-plugin-ai-orchestrator/SKILL.md and opus-4-8-mode/SKILL.md. Use available plugins/connectors or Opus/OpenCode-style external AI support only when it materially improves the task.
```
