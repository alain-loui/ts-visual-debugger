# 05 — Product Capability Model

## 1. Capability map

| ID | Capability | Responsibility |
|---|---|---|
| CAP-01 | VS Code integration | Extension activation, commands, views, settings and source navigation |
| CAP-02 | Debug-session integration | Discover and observe supported debug sessions while preserving normal debugger behavior |
| CAP-03 | Static codebase intelligence | Parse the workspace and build source-level entities and relationships |
| CAP-04 | Runtime observation | Capture supported calls, returns, value changes, mutations, branches, exceptions and async context |
| CAP-05 | Event normalization | Convert sources of runtime evidence into a consistent, versioned event model |
| CAP-06 | Correlation and provenance | Connect runtime events to files, source locations, functions, variables and object identities |
| CAP-07 | Execution graph | Maintain structural and time-aware runtime graphs |
| CAP-08 | Trace history | Store, index, bound, snapshot and replay captured events |
| CAP-09 | Visualization | Render whole-codebase and focused graph views, animations, timeline and interactions |
| CAP-10 | Inspection and navigation | Inspect values/events and navigate to corresponding source |
| CAP-11 | Privacy and configuration | Control capture depth, redaction, exclusions, storage and user consent |
| CAP-12 | Quality and diagnostics | Expose unsupported cases, collector errors, coverage and performance information |

## 2. Conceptual subsystem boundaries

### Extension shell

Owns VS Code activation, commands, views, settings, debug session discovery and lifecycle cleanup. It delegates domain behavior to services.

### Debug integration adapter

Interfaces with supported debug sessions and the available Debug Adapter Protocol (DAP) observations/requests. It must not assume that standard DAP events expose every variable assignment or every data transfer.

### Static analysis service

Uses TypeScript compiler information to discover source entities and static relationships. It owns source identity and source-location mapping metadata.

### Runtime instrumentation and collector

Provides additional execution observations where the selected strategy supports them. It must be configurable, bounded, and reversible. The exact integration mechanism is a feasibility decision, not frozen by this document.

### Event normalization and correlation

Validates, orders, deduplicates where appropriate, correlates and annotates events. It retains provenance and capture confidence.

### Graph and trace model

Represents files, functions, variables, objects, calls, transfers, transformations, mutations and execution occurrences. It is independent of the user interface.

### Visualization client

Runs in a VS Code webview and renders the graph, timeline and inspectors. It receives bounded, sanitized presentation data through a defined message contract.

### Storage and diagnostics

Manages session-scoped trace history, snapshots, limits, cleanup, logs and user-visible coverage information.

## 3. Graph concepts

### Entity nodes

- Workspace, package, folder, file and module.
- Function, method, class and execution occurrence.
- Variable, parameter, value snapshot and object identity where supported.
- Runtime event and exception.

### Relationship edges

- Static import/export or dependency relationship.
- Potential static call relationship.
- Observed runtime call and return.
- Observed argument and return-value transfer.
- Observed assignment/transformation relationship.
- Observed object reference or mutation relationship.
- Supported asynchronous causal/context relationship.

Static, inferred and runtime-observed edge classes must be visually and semantically distinct.

## 4. Event provenance and confidence

Every displayed relationship must indicate the evidence class that created it. Graph relationship evidence classes are exactly three:

- **Observed:** collected from a supported runtime/debugger event.
- **Static:** derived from source analysis, not evidence that execution occurred.
- **Inferred:** derived through an explicitly documented correlation rule.

**Unavailable** is exclusively a coverage/diagnostic state — an assertion that the current capture mode or compatibility cannot observe a relationship class — expressed through coverage/diagnostic records (CAP-12), never as an evidence class on a graph relationship, an ordinary observed execution event, or a graph edge.

The UI should not animate a static potential call as if it definitely happened. Actual runtime data-flow animation should be driven by observed events or clearly labeled inferred events.

### Record families and dimensions

Records are separated into four families — runtime event records, coverage/diagnostic records, static-analysis records, and a deferred host-side inspection-snapshot family — each carrying an immutable origin. Capture completeness and per-target correlation are independent dimensions on runtime records; evidence class is computed at the relationship layer. Unavailable capabilities and incomplete observation are expressed through coverage/diagnostic records (CAP-12), never as ordinary observed execution events or graph edges. Full contract: `19` §2–§3.
