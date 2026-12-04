# 04 — Product Scope

## 1. Product direction

The intended product is a complete VS Code debugging and visualization tool. The project will not be capped at a hackathon MVP. Development will be staged to reduce technical risk, but staged delivery does not change the long-term product intent.

## 2. Initial supported target

The first platform target is **Node.js applications written in TypeScript, debugged in VS Code using the established JavaScript/Node.js debugging infrastructure**. This is a starting compatibility target, not a statement that all Node.js execution patterns are immediately supported.

The first releases must publish a clear support matrix covering Node.js versions, VS Code versions, TypeScript versions, module systems, build tools and source-map conditions.

## 3. In scope

- VS Code extension integration and lifecycle.
- Integration with supported existing JavaScript/Node.js debug sessions.
- Static analysis of TypeScript workspaces.
- Discovery of files, modules, functions, declarations, imports, references and relevant relationships.
- Runtime observation of supported execution and data-flow events.
- Correlation of runtime events with static source entities.
- A time-aware execution graph and event history.
- Whole-codebase overview with focus/zoom/filter controls.
- Animated call and data-flow connections.
- Value/event inspection with privacy controls.
- Source navigation and execution highlighting.
- Configuration, diagnostics, logging and failure handling.
- Tests, documentation, packaging, release and maintenance.

## 4. Future scope, not an initial compatibility promise

- Browser-based TypeScript debugging.
- Web workers and worker-thread flows beyond the initial tested support matrix.
- Cross-process and distributed execution correlation.
- JavaScript-only projects beyond the initial compatibility tests.
- Framework-specific adapters for complex transpilation/build environments.
- Advanced object alias/provenance analysis.
- Team-shared traces and remote collaboration.
- Optional external integrations or hosted trace storage.

## 5. Explicit exclusions unless approved later

- Replacing the TypeScript compiler or Node.js runtime.
- Replacing the standard VS Code debugger as the default execution controller.
- Claiming a complete record of every runtime operation in arbitrary JavaScript.
- Automatically uploading project source or captured values to third-party services.
- Modifying user source files without explicit, reversible, documented consent.
- Using animation as a substitute for accurate event capture.
- Adding microservices solely for architectural fashion; the initial design should be a modular extension with well-defined internal boundaries.

## 6. Whole-codebase versus focused views

The intended experience includes a whole-codebase structural overview and the ability to zoom into active execution. The product should not be restricted to a graph containing only currently active functions. For performance and comprehension, it may collapse or virtualize inactive areas and use filters, but the user should be able to move between the workspace overview and a focused execution view.

## 7. Scope management

New capabilities require a documented user need, feasibility evidence, impact analysis, updated requirements and—when implementation-ready—a separate Kiro feature spec. Scope should not expand through unreviewed agent-generated assumptions.
