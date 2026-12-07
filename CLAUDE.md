# PROFITNODE — Claude Code entry point

Before any change, read:
1. `docs/CLAUDE_CODE_HANDOFF.md`: current state, hard rules, recent work, open items, PowerShell test commands.
2. `AGENTS.md`: architecture, data model, every module's rules.

Hard rules (details in the handoff):
- Never write to C: (no temp files, browser profiles, clones or outputs). Use the A: drive.
- Work in the background; never take over the desktop.
- Test, then push to `main` immediately; `git pull --rebase` first; never force-push.
- Bump the `?v=` suffix in `pn_scripts.js` for every runtime script you edit; `route_memory_v1.js` stays last.
- Money is stored in canonical RSD (EUR is display/entry only, `PN_FX.EUR_RSD`); never make owner-entered amounts read-only.
- Render paths must never write to the ledger unless the content truly changed (a save loop already happened once).
- Never touch Supabase rows other than `primary` in `profitnode_ledger` (`radar` and `synclog-*` belong to other features).
