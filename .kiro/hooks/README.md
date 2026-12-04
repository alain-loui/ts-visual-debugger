# Kiro Agent Hooks — staged creation

No executable hooks are included yet. This is intentional: hooks execute shell commands or inject agent prompts when configured triggers occur. A hook should not be added until the target scripts, trigger, matcher, permissions, timeout and failure behavior are known and tested.

## Planned hook candidates

After the repository toolchain exists, evaluate hooks for:

- running the relevant lint/type-check/test command after source-file edits;
- validating tests and build status before a task is reported complete;
- checking that documentation or tests accompany selected changes;
- guarding sensitive operations or changes to release/security configuration.

These are candidates, not active automation. Avoid expensive full-suite commands on every save if they disrupt development. Prefer narrow checks on file-save and broader checks at task/commit boundaries.

## Required format

Current Kiro workspace hooks are standalone JSON files under `.kiro/hooks/`. The documented format uses a `version` field and a `hooks` array. Each hook defines a name, trigger, optional matcher and an action (`command` or `agent`). Confirm the current Kiro documentation before adding or migrating hook files.

Do not put placeholder JSON files in this directory. An invalid or unreviewed hook can run unwanted commands.

Reference: https://kiro.dev/docs/hooks/
