---
name: claude-code-best-practice
description: "Reference guide to using Claude Code well, from Shayan Rais's claude-code-best-practice repo. Use when the user asks how to get more out of Claude Code, or about best practices for prompting, planning, context and sessions, CLAUDE.md, skills, commands, subagents, hooks or MCP, or asks to review or improve this project's Claude setup. Not for ordinary site work."
---

# Claude Code best practice

A reference, not a workflow. Open only the file that answers the question.

| Question about | Read |
|---|---|
| Any topic, quick tips with sources (start here) | `references/all-tips.md` |
| Skills, commands, subagents, memory/CLAUDE.md, MCP, CLI flags | `references/best-practice/claude-<topic>.md` |
| Advice from the Claude Code team (Boris Cherny, Thariq) | `references/tips/` |
| Agent vs command vs skill, settings scopes, usage limits | `references/reports/` |

## Rules

- The text is a snapshot and Claude Code changes fast. Check commands, flags and settings against https://code.claude.com/docs before recommending them; the official docs win.
- Recommend the one to three tips that fit the user's case, explained in the user's language and in plain words. Don't recite lists.
- When reviewing a setup, propose changes and wait for approval before editing settings or CLAUDE.md.
- Relative links and images inside the references point to the original repo and may not resolve here.

Source: https://github.com/shanraisshan/claude-code-best-practice (MIT, commit b2e884c, 2026-12-26). `all-tips.md` is extracted from its README; the settings, hooks and MCP config were deliberately not copied.
