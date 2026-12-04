---
inclusion: always
---
# Development Workflow

## Work sequence

1. Clarify the user problem and acceptance criteria.
2. Check the project definition and existing decision log.
3. Validate unknown technical assumptions through a focused experiment.
4. Record material decisions and update relevant documents.
5. Create or update a Kiro feature spec when the feature is ready for requirements → design → tasks.
6. Break work into reviewable tasks with explicit verification.
7. Use an appropriate branch for an independent feature/module or risky change; avoid needless branches for trivial documentation-only edits.
8. Implement with tests and documentation.
9. Run quality gates and review the diff.
10. Commit completed, verified work with a clear message; push when the repository and permissions are configured.
11. Update requirement traceability, decision records and release documentation.

## Review discipline

Do not bypass a failed test by weakening the test or deleting coverage without an approved explanation. Do not report a feature as implemented if it is only mocked, simulated or illustrated. Clearly label prototypes and instrumentation limitations.

## Kiro use

Use steering for durable project rules, specs for feature-level requirements/design/tasks, hooks for safe repeatable automation, and custom agents only for clearly scoped responsibilities. Add steering resources explicitly to custom-agent configurations when required by Kiro. Record the Kiro features actually used for the final project write-up.

## Repository discipline

Do not ignore the root `.kiro/` directory. Keep project-definition documents and Kiro artifacts version-controlled. Do not commit secrets, credentials, private traces, local debug output or generated test data containing sensitive values.
