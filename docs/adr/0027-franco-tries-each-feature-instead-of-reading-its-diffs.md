# Specs are built in one run, and Franco tries the feature instead of reading its diffs

Replaces ADR 0023. Agents build only in Claude sessions Franco starts; nothing builds on its own. The rewrite has grown past what he can read, so a spec is built in one `/implement-spec` run that commits each ticket and merges it into the run's integration branch. He tries the finished feature on screen, and only then does the branch reach `rewrite`. His reading was the last check on each ticket, so the reviews take its place: every ticket is reviewed by agents with a fresh context before it is merged, not once at the end of the run. A question only he can answer becomes an issue for him and stops its ticket, never a guess. What he finds on screen goes through `/retro`, so it becomes a check or a rule instead of happening again.

This accepts that code no person has read reaches `rewrite`. The last ticket built before this decision (#255) shows the risk: its tests were green while leaving the page by Back lost text, and it took a question from Franco and then the reviews to find it.

## Considered Options

- **Franco reads each uncommitted diff (ADR 0023).** Rejected: it no longer scales, and a diff nobody reads only holds the work back.
- **One review at the end of the run**, as `/implement-spec` does by itself. Rejected as the only one: the diff of a whole spec is too big to review well, and later tickets would already stand on the mistake.
- **The run merges into `rewrite` by itself.** Rejected: trying the feature is the only check left that a person makes.
- **The software factory (ADR 0006).** Still rejected: in three days it merged one change to the app and five to itself, and its runs were hidden.
