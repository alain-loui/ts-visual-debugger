# TypeScript Flow Debugger

> **Project foundation and architecture baseline. Product implementation has not started.**

TypeScript Flow Debugger is a Visual Studio Code extension that aims to make execution and data movement understandable across a TypeScript codebase through a dynamic, interactive visualization. The product will combine a static structural view, runtime observations, a time-aware execution graph and an animated interface that distinguishes observed facts from static or inferred relationships.

The product is being engineered as a complete developer tool, not as a deadline-limited demonstration.

## Authoritative project information

- [`project-definition/`](project-definition/README.md) — product definition, system requirements, technical feasibility, architecture, event contracts, risks and decisions.
- [`.kiro/steering/`](.kiro/steering/product.md) — persistent Kiro project context and engineering constraints.
- [`.kiro/specs/`](.kiro/specs/README.md) — feature and feasibility specs using Kiro's requirements/design/tasks workflow.
- [`.kiro/hooks/`](.kiro/hooks/README.md) — reserved for executable hooks after project scripts and safe triggers exist.

## Current stage

**Stage:** Feasibility design prepared; prototype experiments are the next work.

The product-definition baseline, preliminary technical feasibility assessment, proposed system architecture, runtime event model and executable spike plan are in place. The architecture keeps the existing VS Code JavaScript debugger as execution controller, observes debugger state through DAP/session APIs, and proposes a separate session-scoped runtime instrumentation channel for detailed data-flow events. DAP alone is not assumed to provide every assignment or transfer.

The first Kiro spec is [`001-runtime-observation-feasibility`](.kiro/specs/001-runtime-observation-feasibility/README.md). It is a Design-First feasibility spike. The experiments have not yet been executed, and no production extension code has been started.

## Read in this order

1. [`project-definition/00-project-charter.md`](project-definition/00-project-charter.md)
2. [`project-definition/06-functional-requirements.md`](project-definition/06-functional-requirements.md)
3. [`project-definition/07-non-functional-requirements.md`](project-definition/07-non-functional-requirements.md)
4. [`project-definition/17-technical-feasibility-assessment.md`](project-definition/17-technical-feasibility-assessment.md)
5. [`project-definition/18-system-architecture.md`](project-definition/18-system-architecture.md)
6. [`project-definition/19-runtime-event-and-correlation-model.md`](project-definition/19-runtime-event-and-correlation-model.md)
7. [`project-definition/20-feasibility-spike-plan.md`](project-definition/20-feasibility-spike-plan.md)
8. [`.kiro/specs/001-runtime-observation-feasibility/`](.kiro/specs/001-runtime-observation-feasibility/README.md)

## Architecture status language

- **Accepted:** Product or architectural direction agreed for the current baseline.
- **Proposed:** Preferred design that still requires feasibility evidence.
- **Open:** Not decided; do not silently assume an answer.
- **Supported:** Verified in an explicit compatibility test matrix.

## Important constraints

- Accuracy before visual spectacle.
- Standard debugging must remain usable.
- DAP is not a continuous variable trace source.
- Static, observed and inferred relationships remain distinct; unavailable observation is a coverage state, never a relationship.
- Do not create a second Inspector session by default.
- Do not modify user source files to enable tracing.
- Source and runtime values remain local by default.
- Runtime events, values, queues and graph history are bounded.
- The compiler API and runtime instrumenter remain behind replaceable adapters.
- No feature is complete until its acceptance criteria and tests pass.

## Hackathon context

Kiroween requirements are documented separately in [`project-definition/15-kiroween-submission-alignment.md`](project-definition/15-kiroween-submission-alignment.md). Competition eligibility and deadlines do not control product architecture or engineering quality.
