# Tickets are built in sessions Franco starts, and he reads each diff before it is committed

Replaces ADR 0020. Agents build only in Claude sessions Franco starts with the upstream skills (`/implement` for one ticket, `/implement-spec` for a whole spec); nothing builds on its own. He starts ticket by ticket and reads each change, and moves to bigger runs with `/implement-spec`, which work in background subagents, as the changes keep needing no fixes from him. The agent leaves each ticket's work uncommitted, so Franco reads the diff before anything is saved; he says when it is committed, pushed and merged. Each fix he has to make goes through `/retro`, so it becomes a check or a rule instead of happening again.

## Considered Options

- **The agent commits and pushes each ticket's branch, and Franco decides only the merge (ADR 0020).** Rejected: reading the uncommitted diff is his review, and a commit made before it saves work he has not seen yet.
- **The software factory (ADR 0006).** Rejected in ADR 0012: in three days it merged one change to the app and five to itself, and its runs were hidden.
- **Our own `/build` and `/build-spec` skills** with every review step inside. Rejected for now: Franco wants to learn the upstream skills fully before replacing any.
- **Franco approves every plan before code.** Rejected: it does not scale to `/implement-spec`, where tickets run in parallel in the background.
