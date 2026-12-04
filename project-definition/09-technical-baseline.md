# 09 — Technical Baseline

## 1. Architectural direction

Use a **modular TypeScript extension** with explicit boundaries between VS Code integration, debugger integration, source analysis, runtime observation, event processing, graph modeling, trace storage and the webview client.

Do not introduce microservices at the outset. The product is an editor extension with local runtime integration; a modular extension architecture is the simpler starting point. Separate workers or processes may be introduced if performance, isolation or runtime constraints justify them.

The detailed proposed architecture is in `18-system-architecture.md`; current platform evidence is in `17-technical-feasibility-assessment.md`.

## 2. Proposed technology baseline

| Concern | Preferred technology/direction | Status |
|---|---|---|
| Extension language | TypeScript | Baseline |
| Runtime | Node.js | Baseline |
| Extension integration | VS Code Extension API | Baseline |
| Debugger | Existing VS Code JavaScript/Node debugger (`js-debug`) | Baseline direction |
| Debug observation | VS Code `DebugAdapterTracker` and `DebugSession` APIs | Baseline direction |
| Protocol | Debug Adapter Protocol (DAP) | Baseline |
| Static source model | Compiler-neutral adapter over TypeScript program/AST/semantic APIs | Baseline direction; concrete API open |
| Runtime instrumentation | Session-scoped Node preload and module transformation | Candidate; validate loader support |
| Runtime event transport | Session-scoped local IPC | Baseline direction |
| Async context | Node `AsyncLocalStorage`; `AsyncResource` for specific callback integrations | Preferred candidate |
| UI | VS Code Webview with React + TypeScript | Preferred |
| Graph rendering | SVG/Canvas hybrid candidate | Benchmark before final selection |
| Graph layout | Evaluate directed/hierarchical layout engines | Open |
| Testing | Unit, integration, VS Code extension, fixture, property and performance tests | Baseline direction |
| Packaging | VS Code VSIX / Marketplace tooling | Baseline |

## 3. TypeScript compiler-version constraint

TypeScript 7.0 is a native Go-based compiler release and does not ship a programmatic API. The TypeScript 7.1 Beta announcement describes a new API with separate sync, async, filesystem and AST entry points. The current stable TypeScript 6 API is available through `@typescript/typescript6` for tools that require programmatic access during the transition.

The product must place compiler-specific operations behind `CompilerAdapter`. Do not bind the graph or event domain to a concrete compiler API. Evaluate the TypeScript 6 compatibility API and TypeScript 7.1 Beta separately. A beta API must not become a production dependency until its stability and required feature coverage are reviewed.

Runtime instrumentation is a separate subsystem; the static-analysis API is not automatically the runtime source-transform engine.

## 4. Node.js module-hook constraint

Node's `module.registerHooks()` supports synchronous in-thread module customization and load hooks that can transform loaded source. Current Node documentation labels this API Release Candidate. It is the leading instrumentation candidate, not an accepted stable dependency. The minimum Node version, loader ordering, CommonJS/ESM behavior and interaction with `js-debug` must be proven in the feasibility spike.

The first implementation must not add a second Inspector session by default. DAP observation plus a separate instrumented event channel is the proposed approach.

## 5. Initial compatibility lane

The first trace-enabled support target is local VS Code Desktop and a directly launched local Node.js process. Start with compiled JavaScript with source maps to TypeScript. Test CommonJS and ESM separately. Attach sessions, npm/pnpm/yarn launchers, custom loader chains, workers and child processes are not assumed supported until separately validated.

## 6. Proposed source layout

After the architecture is approved, implementation modules are expected to align with the following responsibilities:

- `extension/` — activation, commands, views and session integration.
- `debug/` — DAP observation and launch configuration handling.
- `analysis/` — compiler adapters and workspace/source model.
- `instrumentation/` — runtime bootstrap, transformation adapters and trace SDK.
- `transport/` — local IPC and protocol validation.
- `events/` — event schemas, ordering and normalization.
- `correlation/` — mapping runtime evidence to static entities and invocations.
- `graph/` — domain graph, projections and history reconstruction.
- `storage/` — bounded session trace storage and snapshots.
- `webview/` — React UI, graph rendering and user interaction.
- `shared/` — versioned contracts shared across extension host and webview.
- `protocol/` — the minimal `trace-protocol` module shared by the target SDK and host ingress (envelope, payloads, framing, handshake); zero runtime dependencies, independently versioned, bundled into the bootstrap. The webview presentation contract under `shared/` is separate and is not consumed by the target process (ADR-022).
- `test/` — unit, integration, fixture, property and performance tests.

This is a conceptual layout. Final package boundaries follow the feasibility spike and approved design.

## 7. Core architectural contracts

- Runtime collectors emit versioned events; they do not directly manipulate the UI.
- Static analysis emits a source model; it does not claim runtime execution.
- DAP observation captures debugger state, not universal data-flow telemetry.
- Correlation preserves evidence provenance and confidence.
- The graph engine is a UI-independent domain component.
- The webview consumes validated presentation models, not raw arbitrary runtime objects.
- Trace history is bounded and session-scoped by default.
- Debug session lifecycle and trace lifecycle are separate but correlated.
- Compiler and instrumentation APIs are isolated behind adapters.

## 8. Key technical references

- [VS Code Extension API](https://code.visualstudio.com/api)
- [VS Code Debugging API](https://code.visualstudio.com/api/extension-guides/debugger-extension)
- [Debug Adapter Protocol](https://microsoft.github.io/debug-adapter-protocol/)
- [Microsoft JavaScript Debugger (`vscode-js-debug`)](https://github.com/microsoft/vscode-js-debug)
- [TypeScript 7.0 announcement](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/)
- [TypeScript 7.1 Beta announcement](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-beta/)
- [Node.js module customization hooks](https://nodejs.org/api/module.html)
- [Node.js Inspector API](https://nodejs.org/api/inspector.html)
- [Node.js async context tracking](https://nodejs.org/api/async_context.html)
- [VS Code Webview API](https://code.visualstudio.com/api/extension-guides/webview)
