# 14 — Decision Log

This log records the current baseline and prevents provisional design choices from being mistaken for proven facts. Add new entries rather than silently rewriting the history of a material decision.

## ADR-000 — Establish the product-definition baseline

- **Status:** Accepted
- **Date:** 2026-12-04
- **Decision:** Keep product definition and system-level requirements in `project-definition/`; keep Kiro steering, feature specs and hooks under `.kiro/` according to their distinct purposes.
- **Reason:** Avoid competing sources of truth and follow Kiro's documented project organization.

## ADR-001 — Product direction

- **Status:** Accepted as product direction
- **Decision:** Build a VS Code TypeScript debugging extension that visualizes observed data movement and execution relationships across the codebase with an animated graph, event history and inspection.
- **Reason:** This is the central user need and product vision established for the project.

## ADR-002 — Initial runtime target

- **Status:** Baseline; support details open
- **Decision:** Start with Node.js applications written in TypeScript.
- **Reason:** Provides a constrained first runtime environment for feasibility and compatibility work.
- **Not implied:** Universal Node.js support, browser support or support for every bundler/module system.

## ADR-003 — Debugger integration strategy

- **Status:** Provisional
- **Decision:** Begin by complementing the existing VS Code JavaScript/Node.js debugger rather than immediately building an independent debugger adapter.
- **Reason:** Avoid rebuilding execution control before proving that the companion architecture is insufficient.
- **Validation:** Determine available DAP/debug APIs, runtime instrumentation coexistence and preservation of normal debugger behavior.

## ADR-004 — Static analysis approach

- **Status:** Preferred baseline; validate during spike
- **Decision:** Use the TypeScript Compiler API for initial TypeScript source analysis.
- **Reason:** It provides compiler-level source and symbol information suitable for building a source model.
- **Validation:** Project references, incremental analysis, scale and source mapping.

## ADR-005 — Visualization host

- **Status:** Preferred baseline; validate during spike
- **Decision:** Use a VS Code webview for the custom interactive graphical interface.
- **Reason:** The required animated graph, timeline and inspectors need more flexible UI rendering than basic tree views alone.
- **Validation:** Webview security, performance, accessibility and messaging.

## ADR-006 — Initial architecture style

- **Status:** Accepted baseline
- **Decision:** Start as a modular TypeScript extension with explicit subsystem boundaries. Do not introduce microservices by default.
- **Reason:** The product's initial deployment is local to VS Code and the target runtime; avoid unnecessary operational complexity.

## ADR-007 — Whole-codebase and focused visualization

- **Status:** Accepted product requirement
- **Decision:** Provide both a whole-codebase structural overview and focused runtime exploration.
- **Reason:** The product's distinguishing purpose is to connect observed data movement to the broader codebase, while retaining a usable view for active execution.

## ADR-008 — Kiro artifact staging

- **Status:** Accepted
- **Decision:** Create authoritative project-definition documents and valid steering files now. Defer feature specs until feature requirements and technical approaches are ready. Defer executable hooks until actual project scripts and safe triggers exist.
- **Reason:** Kiro feature specs have a requirements → design → tasks workflow; hooks execute commands or prompts and should not be invented before their actions can be validated.

## Decision process for future entries

Each new decision should state: ID, title, status, date, context, decision, alternatives considered, consequences, validation evidence and affected requirements/documents. Use `Proposed`, `Accepted`, `Superseded` or `Rejected` consistently.
