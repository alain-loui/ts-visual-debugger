# Design — Runtime Observation Feasibility

## 1. Workflow and purpose

- **Kiro workflow:** Design-First
- **Type:** Technical feasibility spike
- **Status:** Proposed for review
- **Primary goal:** Validate a debugger-companion architecture with a separate, session-scoped runtime instrumentation channel.

Design-First is appropriate because the work is specifically exploring feasibility under runtime, debugger, source-map and performance constraints. This document is a hypothesis and experiment design, not proof that the proposed hooks or transforms already work.

## 2. Hypothesis

A VS Code extension can preserve the existing JavaScript debugger as execution controller, observe its DAP/session state through public VS Code APIs, and obtain detailed application data-flow events from a Node.js preload/instrumentation layer that communicates with the extension host over authenticated local IPC.

## 3. Architecture under test

- VS Code Extension Host: session coordinator, DAP observer, launch configuration builder, compiler adapter, event ingress, normalizer, correlation, graph projection and trace storage.
- Existing js-debug: continues to control breakpoints, stepping, pause, continue and stack/variable UI.
- Target Node.js process: receives an opt-in bootstrap; candidate `module.registerHooks()` implementation transforms eligible app modules in memory and injects a runtime trace SDK.
- Runtime SDK: emits bounded, versioned events; uses `AsyncLocalStorage` for supported async context; serializes sanitized snapshots.
- Event transport: session-scoped local IPC with one-time token, bounded queue and explicit trace-gap behavior.
- Webview: not central to this spike except a minimal event/graph receiver may be used to validate end-to-end delivery.

## 4. Key constraints

1. DAP tracker is observational; it does not expose every assignment.
2. Do not open a second Inspector session by default.
3. Do not modify source files or persist transformed output in the project.
4. Do not overwrite the debugger-managed `NODE_OPTIONS` value.
5. The first launch test uses direct Node runtime launch; npm script launch and attach are deferred.
6. The Node synchronous module hook is a Release Candidate API; its use is provisional.
7. TypeScript compiler APIs are versioned behind an adapter due the TypeScript 6/7 transition.
8. Every event is labeled by evidence and capture method.
9. No raw arbitrary runtime object crosses the IPC or webview boundary.
10. Instrumentation failure must not crash the application or disable the standard debugger.

## 5. Experiment sequence

1. Observe DAP/session lifecycle and verify debugger control preservation.
2. Clone a supported Node launch config in memory and inject the preload.
3. Validate the Node module hook with both CJS and ESM fixture builds.
4. Instrument a minimal set of function entry/exit and argument/return events.
5. Compose source maps to original TypeScript locations.
6. Validate async context propagation and document gaps.
7. Validate the local IPC transport, schema, redaction and backpressure.
8. Compare TypeScript compiler API adapters.
9. Benchmark a graph renderer using synthetic fixtures.
10. Measure overhead and compare outputs against the uninstrumented baseline.

Full details are in `project-definition/20-feasibility-spike-plan.md`.

## 6. Alternatives to compare

| Alternative | Benefits | Risks/limitations | Status |
|---|---|---|---|
| DAP only | Lowest instrumentation complexity; preserves debugger model | Not continuous assignment/data movement telemetry | Retain as fallback/paused inspection only |
| Second Inspector session | Direct runtime inspection protocol | Same-thread breakpoint caveat; potential debugger conflict | Do not use by default |
| Node preload + synchronous module hooks | In-memory transformation at module load; separate from source files | Hook is Release Candidate; loader ordering and source maps need proof | Primary candidate |
| Out-of-tree pre-instrumented output | Avoids runtime loader hooks | Can change path/asset/package behavior | Secondary candidate |
| User build-tool plugin | Integrates with existing build pipeline | Per-tool integrations and project configuration | Later option |

## 7. Expected design outputs

- DAP observation adapter prototype;
- launch bootstrap prototype;
- CJS/ESM instrumentation fixture;
- event SDK and local transport prototype;
- source-map validation report;
- async-context report;
- TypeScript API adapter comparison;
- renderer benchmark; and
- ADR recommendations.

## 8. Non-goals

- production-quality full extension;
- universal Node.js or TypeScript support;
- a replacement JavaScript debugger;
- complete variable read/write/taint tracking;
- browser runtime support;
- multi-process or worker-thread tracing;
- persistent trace export; and
- final graph renderer or animation library selection.
