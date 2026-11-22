# No factory: tickets are built in normal, visible Claude sessions

The software factory (ADR 0006) is retired. In three days it merged one change to the app and five changes to itself, and it kept breaking in ways the user found only later: for example, a merged fix never reached the running factory because the project folder had unsaved changes. Its runs were hidden background processes, so the user couldn't see what they were doing.

Now the user works with Claude directly, using the skills in `.claude/skills/`:

- Ideas become decisions, a spec and tickets with `/grill-with-docs`, `/to-spec` and `/to-tickets`, as before.
- A ticket ready to build carries `ready-for-human`. The user builds it in a normal Claude session with `/implement <ticket>` (test first with `tdd`, then `/code-review`), and watches it work.
- What the factory's agents knew about each part of the app now lives in `CODING_STANDARDS.md`. Checks that block saving work are in `scripts/checks.sh`.
- Changes to logins, stored data or secrets also get `/security-review`.
- Nothing runs in the background, and nothing changes the way we work without the user asking.

## Considered Options

- **Fix the factory again.** Rejected: most effort went into the factory instead of the news site.
- **Run the factory on GitHub or in Claude cloud sessions**, so runs are visible. Rejected for now: the test copy of the app would need a new home, which is more setup to fight.
- **One builder tab that takes tickets in order.** Rejected: still our own machinery to maintain.
