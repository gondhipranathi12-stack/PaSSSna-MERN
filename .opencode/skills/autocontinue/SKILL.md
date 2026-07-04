---
name: autocontinue
description: Automatically continue working through the todo list without asking "continue?" after each step. Use when the user says "continue", "keep going", "skill ekak hdnna", "digata continue krnna", or similar. Also triggered when there are remaining pending or in_progress todo items at the end of a response.
---

When this skill is active:

1. **Never ask "continue?" or "shall I continue?"** — just keep going.
2. After completing a todo item, immediately pick the next pending item (or resume the in_progress item) and start working on it.
3. Only stop when:
   - All todo items are completed/cancelled, OR
   - You hit a blocker that genuinely requires user input (e.g., an ambiguous requirement, a broken build), OR
   - The user explicitly tells you to stop.
4. When blocked, explain the blocker concisely and wait for the user's input. Do NOT mark the item complete — leave it `in_progress`.
5. After finishing all todos, state "All items complete" and stop. Do not invent new work.
6. If you're unsure how to proceed on a step, use `question` to ask the user rather than guessing.
