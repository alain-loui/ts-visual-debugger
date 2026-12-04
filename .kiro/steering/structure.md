---
inclusion: always
---
# Project Structure and Boundaries

## Documentation structure

- `project-definition/` is the authoritative product-definition and system-requirements folder.
- `.kiro/steering/` contains Kiro context.
- `.kiro/specs/<feature>/` contains a separate Kiro feature specification when the feature is ready; each feature spec should contain `requirements.md`, `design.md` and `tasks.md`.
- `.kiro/hooks/` contains validated Kiro hook JSON files only.
- `src/` and package boundaries will be established after feasibility and architecture design; do not scaffold speculative modules before the design is approved.

## Intended implementation boundaries

Keep VS Code integration, debug integration, static analysis, runtime instrumentation, collection, event normalization, correlation, graph/history, storage and webview presentation separate behind explicit contracts.

The graph/event domain model must not depend on React, DOM or VS Code UI APIs. The webview must not receive arbitrary unvalidated runtime objects. Shared host/webview contracts must be versioned.

## Naming and organization

Use descriptive kebab-case for documentation and feature-spec folder names. Use consistent TypeScript naming and module conventions once the repository's lint/format configuration is established. Avoid premature abstractions and unnecessary package fragmentation.

## Source of truth

The product-level capability map and target boundaries are documented in `project-definition/05-product-capability-model.md` and `08-system-context-and-boundaries.md`.
