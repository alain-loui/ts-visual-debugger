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

## ADR-009 — DAP is the debugger observation channel, not the full trace source

- **Status:** Accepted
- **Date:** 2026-12-04
- **Context:** VS Code exposes a read-access `DebugAdapterTracker`; DAP variable inspection occurs through a stopped-session request flow.
- **Decision:** Use DAP/debug-session APIs for lifecycle, control-state observation and paused-state inspection. Obtain continuous detailed data-flow events from a separate runtime instrumentation channel.
- **Reason:** DAP does not expose every assignment or data transfer as a continuous stream.
- **Consequences:** Instrumentation is a distinct subsystem with its own event schema, transport, failure handling and privacy controls.

## ADR-010 — Do not attach a second Inspector session by default

- **Status:** Accepted
- **Date:** 2026-12-04
- **Context:** The existing JavaScript debugger already controls the target runtime. Node documentation warns that breakpoints with a same-thread Inspector session are not recommended.
- **Decision:** The initial trace architecture will not create a second `inspector.Session` or Inspector WebSocket client.
- **Reason:** Avoid competing runtime/debug-protocol control and potential breakpoint interference.
- **Revisit condition:** A focused experiment proves coexistence and demonstrates capabilities that cannot be delivered through code instrumentation.

## ADR-011 — Runtime instrumentation uses a separate target-process channel

- **Status:** Proposed; feasibility validation required
- **Date:** 2026-12-04
- **Decision:** Evaluate a session-scoped Node preload plus module instrumentation and authenticated local IPC. `module.registerHooks()` is the leading load-hook candidate, not yet a production commitment.
- **Reason:** It can potentially transform eligible modules in memory while preserving source files and keeping DAP separate.
- **Validation:** CommonJS/ESM behavior, loader ordering, js-debug coexistence, source-map composition, application semantics, failure handling and performance.

## ADR-012 — Compiler APIs are hidden behind an adapter

- **Status:** Accepted
- **Date:** 2026-12-04
- **Decision:** Static analysis will depend on a compiler-neutral `CompilerAdapter`. Evaluate the TypeScript 6 compatibility API and TypeScript 7.1 Beta API separately.
- **Reason:** TypeScript 7.0 has no programmatic API, while TypeScript 7.1 introduces a redesigned API that is in beta according to the latest official announcement reviewed.
- **Consequences:** Compiler-specific nodes/types must not leak into the graph/event domain. Runtime source transformation is evaluated independently.

## ADR-013 — First trace-enabled launch lane is narrow

- **Status:** Accepted as sequencing decision
- **Date:** 2026-12-04
- **Decision:** First target local VS Code Desktop, direct Node `launch`, compiled JavaScript with source maps to TypeScript, one process/main thread, and separately validated CommonJS/ESM.
- **Reason:** Avoid claiming compatibility with npm launchers, attach sessions, custom loaders, workers and bundlers before tests exist.
- **Consequences:** Broader environments remain planned compatibility expansions, not permanent product exclusions.

## ADR-014 — Runtime telemetry uses local authenticated IPC

- **Status:** Proposed; feasibility validation required
- **Date:** 2026-12-04
- **Decision:** Evaluate session-scoped named pipes/Unix-domain sockets with one-time authentication, schema validation, bounded messages and backpressure.
- **Reason:** Keep source/runtime values local and separate trace telemetry from stdout/stderr and DAP.
- **Validation:** Cross-platform behavior, endpoint permissions, spoofing resistance, queue bounds, reconnect/cleanup and overhead.

## ADR-015 — Compiler source model, runtime evidence and graph are independent layers

- **Status:** Accepted
- **Date:** 2026-12-04
- **Decision:** Keep static source entities, runtime events, correlation and graph projections as separate versioned models.
- **Reason:** Preserve the distinction between possible code relationships and relationships actually observed during a session.

## ADR-016 — Graph renderer remains a benchmark decision

- **Status:** Proposed
- **Date:** 2026-12-04
- **Decision:** Use React for the UI shell and evaluate SVG, Canvas and hybrid rendering for the graph surface.
- **Reason:** Dynamic animated graphs can be event- and edge-heavy; the correct renderer depends on measured graph scale and interaction latency.

## ADR-017 — First Kiro spec uses Design-First for feasibility

- **Status:** Accepted
- **Date:** 2026-12-04
- **Decision:** Create `.kiro/specs/001-runtime-observation-feasibility/` as a Design-First spec with design, requirements and tasks artifacts.
- **Reason:** The immediate work is to test a proposed architecture and strict runtime constraints before committing the first production feature scope.
- **Reference:** https://kiro.dev/docs/specs/best-practices/
