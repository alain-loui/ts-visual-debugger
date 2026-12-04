# TypeScript Flow Debugger

> **Project definition starter pack — documentation baseline, not an implementation release.**

TypeScript Flow Debugger is the working name for a Visual Studio Code extension that helps developers understand live program execution through a dynamic, interactive, animated visualization of their TypeScript codebase. It aims to show observed function execution, data transfers, value transformations, object relationships, execution paths, and connections between files and modules while a debug session is running.

The intended product is a serious, maintainable developer tool. The project is not being constrained to a hackathon deadline or a throwaway prototype. Delivery will proceed through verified engineering stages, with the first supported runtime target being Node.js TypeScript applications unless feasibility work establishes a different sequence.

## Where authoritative project information lives

- [`project-definition/`](project-definition/README.md) contains the human-readable product definition, system-level requirements, constraints, risks, assumptions, and decision records.
- [`.kiro/steering/`](.kiro/steering/product.md) contains concise persistent instructions for Kiro. These files guide Kiro but do not replace the authoritative project definition.
- [`.kiro/specs/`](.kiro/specs/README.md) is reserved for feature-level Kiro specifications. Feature specs will be created when the related requirements and technical approach are ready for Kiro's requirements → design → tasks workflow.
- [`.kiro/hooks/`](.kiro/hooks/README.md) is reserved for real, validated Kiro hook configurations. Hooks will be added after project scripts, safe triggers, and expected actions have been established.

## Current project status

**Stage:** Product definition and requirements baseline.

**No implementation has been started by this starter pack.** The architecture is a proposed baseline with explicitly open feasibility questions. In particular, capturing detailed variable updates and data-flow events while preserving compatibility with the existing VS Code JavaScript debugger requires technical spikes before implementation decisions are frozen.

## How to begin

1. Read [`project-definition/00-project-charter.md`](project-definition/00-project-charter.md).
2. Read the problem, vision, scope, functional and non-functional requirements.
3. Review [`project-definition/10-assumptions-constraints-and-open-questions.md`](project-definition/10-assumptions-constraints-and-open-questions.md) and [`project-definition/14-decision-log.md`](project-definition/14-decision-log.md).
4. Open the project root in Kiro.
5. Review the `.kiro/steering/` files and adjust them only through documented decisions.
6. Conduct feasibility spikes before generating feature specs or implementing runtime instrumentation.

## Important status language

- **Baseline:** accepted as the current project direction, but can be changed through a recorded decision.
- **Provisional:** the preferred starting approach, pending feasibility evidence.
- **Open:** not yet decided; do not silently assume an answer.
- **Future capability:** part of the intended product direction, but not necessarily part of the first supported release.

## Hackathon context

The attached Kiroween 2026 information is summarized in [`project-definition/15-kiroween-submission-alignment.md`](project-definition/15-kiroween-submission-alignment.md). Hackathon participation requirements are treated separately from product requirements. The product will continue to be engineered regardless of the event deadline; this does not imply that a late submission would remain eligible.
