# 09 — Technical Baseline

## 1. Architectural direction

Use a **modular TypeScript extension** with explicit boundaries between VS Code integration, debugger integration, source analysis, runtime observation, event processing, graph modeling, trace storage and the webview client.

Do not introduce microservices at the outset. The product is an editor extension with local runtime integration; a modular monolith/extension architecture is the simpler starting point. Separate worker processes or workers may be introduced if performance, isolation or runtime constraints justify them.

## 2. Proposed technology baseline

| Area | Preferred baseline | Status |
|---|---|---|
| Main implementation language | TypeScript | Selected direction |
| Extension platform | VS Code Extension API | Selected direction |
| Extension runtime | Node.js extension host | Selected direction for desktop extension |
| Debug integration | VS Code Debug API and DAP observations; existing JS/Node debugger | Provisional; validate API access and compatibility |
| Existing debugger reference | Microsoft `vscode-js-debug` | Preferred integration target; do not fork by default |
| Static source analysis | TypeScript Compiler API | Preferred baseline |
| Runtime observation | Instrumentation plus debugger/runtime protocol evidence | Feasibility decision required |
| Initial runtime | Node.js TypeScript applications | Initial scope baseline |
| Visualization shell | VS Code Webview | Preferred baseline |
| Webview framework | React + TypeScript | Preferred, subject to bundle/performance review |
| Graph rendering | SVG for semantic/interactive elements; Canvas or hybrid rendering if scale requires it | Open implementation choice |
| Graph layout | Evaluate ELK.js or equivalent during visualization spike | Not selected |
| Animation | Controlled request/frame scheduling or a suitable animation library | Open implementation choice; evidence-driven |
| Testing | Unit, integration, VS Code extension tests, runtime fixtures, property-based tests | Required strategy; tools to select during setup |
| Build/package | TypeScript build/bundling and VSIX packaging | Tooling to confirm during setup |
| Repository | Git + public GitHub repository | Required for intended distribution/hackathon alignment |

## 3. Debugging integration strategy

The preferred starting direction is to **complement the existing VS Code JavaScript/Node.js debugger**, not immediately replace it with a custom debugger adapter.

The extension should use supported VS Code debugging APIs and DAP-level information for session lifecycle and available debug state. It must not assume DAP exposes every assignment or data transfer. A separate runtime observation mechanism may be required for deeper data-flow capture.

A custom DAP adapter or fork of `js-debug` is not approved at this stage. It may be considered only if feasibility evidence shows that required capabilities cannot be delivered safely through a companion architecture and an architecture decision records the trade-offs.

## 4. Runtime instrumentation options to investigate

The feasibility phase must compare options such as:

- TypeScript compiler transforms or a controlled build-time transform.
- Runtime loader/preload instrumentation for supported Node.js module systems.
- Debugger/Inspector protocol observations and the extent of safe coexistence with the active debugger.
- Source-map generation and mapping accuracy for transformed code.
- Selective instrumentation versus broad instrumentation.

No single technique is approved until tests show that it can coexist with supported debugger configurations, preserve source navigation, avoid modifying user files unexpectedly, and provide acceptable overhead.

## 5. Conceptual module layout

The eventual source tree is expected to separate:

- `extension/` — activation, commands, views and configuration.
- `debug/` — session tracking and DAP/debugger integration.
- `analysis/` — TypeScript project loading, AST/symbol analysis and source identities.
- `instrumentation/` — transformation/runtime setup and source-map support.
- `collector/` — runtime event ingestion and transport.
- `events/` — event schemas, validation, ordering and normalization.
- `correlation/` — mapping runtime evidence to static entities.
- `graph/` — domain graph, projections and history reconstruction.
- `storage/` — bounded session trace storage and snapshots.
- `webview/` — React UI, graph rendering and user interaction.
- `shared/` — versioned contracts shared across extension host and webview.
- `test/` — unit, integration, fixture, property and performance tests.

This is a conceptual structure only. The final package boundaries should be established after the technical design and build-system spike.

## 6. Core architectural contracts

- Runtime collectors emit versioned events; they do not directly manipulate the UI.
- Static analysis emits a source model; it does not claim runtime execution.
- Correlation preserves evidence provenance and confidence.
- The graph engine is a UI-independent domain component.
- The webview consumes validated presentation models, not raw arbitrary runtime objects.
- Trace history is bounded and session-scoped by default.
- Debug session lifecycle and trace lifecycle are separate but correlated.

## 7. Key technical references

- [VS Code Extension API](https://code.visualstudio.com/api)
- [VS Code Debugging API](https://code.visualstudio.com/api/extension-guides/debugger-extension)
- [Debug Adapter Protocol](https://microsoft.github.io/debug-adapter-protocol/)
- [Microsoft JavaScript Debugger (`vscode-js-debug`)](https://github.com/microsoft/vscode-js-debug)
- [TypeScript Compiler API](https://github.com/microsoft/TypeScript/wiki/Using-the-Compiler-API)
- [Node.js Inspector API](https://nodejs.org/api/inspector.html)
- [VS Code Webview API](https://code.visualstudio.com/api/extension-guides/webview)

These references are starting points for validation, not proof that every desired integration is supported.
