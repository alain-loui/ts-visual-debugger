# 18 — System Architecture

- **Status:** Proposed architecture baseline; runtime instrumentation details remain provisional until the feasibility spike passes.
- **Architecture style:** Modular TypeScript extension with explicit process and trust boundaries.
- **Initial target:** Local VS Code Desktop debugging a directly launched Node.js TypeScript application.

## 1. Architectural goals

The architecture must:

1. Preserve the existing VS Code JavaScript debugger as the execution controller.
2. Capture detailed runtime evidence without treating DAP as a continuous variable trace.
3. Build a static source model independently of runtime observation.
4. correlate observed runtime events to source entities while preserving evidence provenance.
5. Maintain a time-aware execution graph and bounded trace history.
6. Render a responsive whole-codebase overview and focused runtime flow.
7. Keep source and runtime values local by default and redact values before UI/storage boundaries.
8. Keep the graph/domain model independent of VS Code UI and React.
9. Support controlled degradation when instrumentation or source mapping is unavailable.
10. Make each subsystem independently testable.

## 2. System context

```mermaid
flowchart TB
    Developer[Developer]
    VSCode[VS Code Desktop]
    Workspace[TypeScript Workspace]
    Debugger[Existing JavaScript Debugger]
    Runtime[Node.js Target Process]
    Extension[TypeScript Flow Debugger Extension]
    Webview[Flow Visualization Webview]

    Developer --> VSCode
    VSCode --> Extension
    Workspace --> Extension
    VSCode <--> Debugger
    Debugger <--> Runtime
    Extension <-->|DAP observation and debug session API| Debugger
    Extension <-->|Session-scoped local IPC trace events| Runtime
    Extension <-->|Versioned presentation messages| Webview
    Webview -->|Commands and selections| Extension
    Webview --> VSCode
```

The arrows represent logical relationships. The DAP observation channel is read-only; the runtime IPC channel is owned by the Flow Debugger bootstrap/collector.

## 3. Deployment and process boundaries

### 3.1 VS Code Extension Host

Runs the extension's control plane and domain services:

- debug session coordination;
- debug adapter tracker registration;
- launch configuration preparation;
- compiler adapter and source model management;
- runtime trace IPC server;
- event validation, normalization and ordering;
- source/runtime correlation;
- graph projection and trace history;
- privacy/redaction policy enforcement;
- webview provider and presentation message generation; and
- diagnostics and lifecycle cleanup.

The extension host must not render the graph directly or retain arbitrary runtime object references from the target process.

### 3.2 Target Node.js process

Runs the user's application plus a session-scoped bootstrap and runtime tracing SDK when trace mode is enabled:

- bootstrap initialization;
- module-load instrumentation adapter;
- inserted trace calls;
- invocation and async-context tracking;
- safe value summarization;
- event batching and local IPC transport; and
- tracing shutdown/deregistration.

The runtime SDK must not control application execution, issue arbitrary eval commands, or write transformed source into the user's project.

### 3.3 Webview

Runs the interactive UI in a separate, restricted environment:

- React application shell and controls;
- graph surface rendered by an SVG/Canvas/WebGL adapter;
- timeline and playback controls;
- node, edge and event inspectors;
- filtering, search, zoom and focus controls; and
- source-navigation requests sent to the extension host.

The webview receives versioned, validated, sanitized view models—not raw DAP messages, arbitrary Node objects, filesystem paths with secrets, or executable source strings.

## 4. Logical component architecture

| Component | Primary responsibility | Must not own |
|---|---|---|
| Extension Activation | Register commands, views, services and subscriptions | Runtime event interpretation |
| Session Coordinator | Track debug-session lifecycle and associate trace sessions | Debugger execution control |
| DAP Observer | Observe adapter messages and paused-state transitions | Inject or rewrite adapter messages |
| Launch Configuration Builder | Clone supported launch configuration and add trace bootstrap settings | Persistently rewrite user's `launch.json` |
| Compiler Adapter | Abstract compiler-specific project and source analysis | Runtime capture |
| Workspace Analyzer | Build files, modules, symbols, functions and static relationships | Claiming static calls actually executed |
| Instrumentation Planner | Select eligible application modules and instrumentation level | Mutating original source files |
| Runtime Bootstrap | Initialize trace SDK and loader integration | VS Code UI logic |
| Runtime Trace SDK | Emit function, variable, object and async observations | Graph layout or UI state |
| Local Event Transport | Authenticate, validate, batch and deliver trace events | General remote networking |
| Diagnostics and Coverage Service | Aggregate capture diagnostics, coverage statements, trace-gap notices and rejection counters | Application execution semantics |
| Event Normalizer | Validate schema, sequence and normalize event types | Guessing missing events |
| Correlation Engine | Map runtime events to static entities and invocation ancestry | Changing raw observations |
| Execution Graph Engine | Maintain graph nodes, edges, occurrences and projections | React/DOM dependencies |
| Trace Store | Retain bounded event history and checkpoints | Unbounded history |
| Presentation Adapter | Convert domain graph to UI view models and patches | Owning domain truth |
| Webview UI | Render and interact with graph and timeline | Parsing untrusted raw runtime values |

## 5. Component architecture

```mermaid
flowchart TB
    subgraph VSCode[VS Code Extension Host]
      Activation[Activation and Commands]
      Session[Session Coordinator]
      DAP[DAP Observer]
      Launch[Launch Configuration Builder]
      Compiler[Compiler Adapter]
      Analyzer[Workspace Analyzer]
      Ingress[Local Event IPC Server]
      Normalize[Event Validator and Normalizer]
      Correlate[Source and Runtime Correlation]
      Graph[Execution Graph and Timeline]
      Store[Bounded Trace Store]
      Presenter[Presentation Adapter]
      WebviewProvider[Webview Provider]
    end

    subgraph Target[Target Node.js Process]
      Bootstrap[Preload Bootstrap]
      Hooks[Module Instrumentation Adapter]
      App[Instrumented Application Modules]
      SDK[Runtime Trace SDK]
      Async[Async Context and Object Identity]
      Batch[Event Batch and Transport Client]
      Bootstrap --> Hooks
      Hooks --> App
      App --> SDK
      SDK --> Async
      Async --> Batch
    end

    subgraph UI[Webview]
      React[React UI Shell]
      Renderer[Graph Renderer Adapter]
      Timeline[Timeline and Inspector]
      React --> Renderer
      React --> Timeline
    end

    Activation --> Session
    Session --> DAP
    Session --> Launch
    Compiler --> Analyzer
    Launch --> Bootstrap
    DAP --> Normalize
    Batch --> Ingress
    Ingress --> Normalize
    Analyzer --> Correlate
    Normalize --> Correlate
    Correlate --> Graph
    Graph --> Store
    Graph --> Presenter
    Presenter --> WebviewProvider
    WebviewProvider <--> React
```

## 6. Runtime session sequence

```mermaid
sequenceDiagram
    actor User
    participant VS as VS Code
    participant Ext as Extension Host
    participant JS as Existing js-debug
    participant App as Node.js Process
    participant Hook as Runtime Bootstrap/Hook
    participant SDK as Trace SDK
    participant UI as Webview

    User->>Ext: Start Flow Debugging
    Ext->>Ext: Validate supported launch configuration
    Note over Ext,VS: Tracker factory is registered before the session starts
    Ext->>VS: Start cloned, non-persisted Node debug configuration
    VS->>JS: Start normal Node debug session
    JS->>App: Launch Node with debugger bootstrap and Flow preload
    App->>Hook: Load Flow bootstrap
    Hook->>Hook: Register eligible module instrumentation
    JS-->>Ext: Tracker observes DAP lifecycle and control/state messages
    App->>SDK: Instrumented code emits runtime events
    SDK->>Ext: Authenticated, bounded local IPC batches
    Ext->>Ext: Validate, normalize and correlate events
    Ext->>Ext: Update execution graph and trace history
    Ext->>UI: Send versioned graph patches
    UI-->>Ext: Selection/filter/playback/source navigation
    User->>VS: Pause, step or continue normally
    VS->>JS: Standard debug control
    JS-->>Ext: Observed DAP state transition
    Ext->>Ext: Align trace cursor and paused-state snapshot
    User->>Ext: Stop trace collection
    Ext->>App: Close session trace channel / disable capture
    User->>VS: End debug session
    JS-->>Ext: Session termination
    Ext->>Ext: Dispose sockets, buffers, temp files and webview state
```

The exact bootstrap ordering and debug adapter coexistence must be verified. The sequence is the intended logical flow, not an already validated implementation.

## 7. Launch and debugger integration

### 7.1 Companion-first strategy

Keep the original debug type and existing JavaScript debugger. The Flow Debugger command should select a supported Node `launch` configuration, clone it in memory, add the trace bootstrap configuration, and start the cloned configuration. It must not silently edit the user's `.vscode/launch.json`.

A launch configuration using `runtimeExecutable: node` is the first candidate because `runtimeArgs` are passed to Node itself. npm/pnpm/yarn launchers use `runtimeArgs` for the package manager rather than the underlying Node process, so they are not automatically covered by the same approach.

The extension registers a DAP tracker for the actual debug type used by the selected configuration. The supported type identifier must be discovered and tested rather than hard-coded based on assumption.

### 7.2 Responsibilities of DAP observation

DAP observation can provide evidence about debugger state and requests. Paused-state inspection may use stack, scopes, variables and evaluate requests where the adapter supports them. Any DAP variable references must be treated as suspended-state handles, not persistent runtime IDs. DAP messages must be filtered through an allowlist. The extension must not log or retain complete DAP messages by default because they may contain sensitive values.

On-demand DAP inspection is not continuous telemetry. It is represented through a separate host-side **inspection-snapshot record family** (suspended-state-scoped, never linked to durable object identities, never animated as runtime flow), produced by a deferred DAP-inspection adapter; `dap-inspection` is not part of the runtime event protocol's origin enumeration in the initial implementation (ADR-024).

### 7.3 No second Inspector client by default

The target process is already controlled by the existing JavaScript debugger. The first architecture does not open another `inspector.Session` or WebSocket Inspector connection. Runtime flow is emitted by instrumented code through the separate trace channel. An Inspector-based supplement can be reconsidered only after a proof that it does not disturb the existing debugger.

## 8. Source analysis architecture

`CompilerAdapter` exposes a compiler-neutral interface such as:

- load or refresh a project model;
- list source files and compiler project boundaries;
- enumerate declarations and source spans;
- resolve symbols and imports/exports when supported;
- derive static call/reference relations;
- incrementally update affected files; and
- return diagnostics and capability limitations.

The first adapter candidates are TypeScript 6's programmatic API (including the compatibility package for the TS 7 transition) and the TypeScript 7.1 Beta API. The adapter must own compiler-version differences. The graph and correlation components consume compiler-neutral IDs and spans.

Static relationships are labeled `static` or `inferred`. They are never promoted to `observed` without runtime evidence.

## 9. Runtime instrumentation architecture

### 9.1 Instrumentation stages

1. Bootstrap starts before the user's application entry point.
2. The loader adapter delegates to the existing loader chain.
3. The instrumentation filter excludes dependencies, generated files and user exclusions.
4. The source instrumenter adds trace calls to supported syntax without writing to source files.
5. The transformed source map is composed with the existing map to the original TypeScript location.
6. Runtime helper calls emit events with stable source-entity IDs and per-execution occurrence IDs.
7. The trace SDK batches bounded events and sends them through the local IPC channel.

The bootstrap applies to the selected main-thread process only. Hook registration via `--require`/`--import` propagates to worker threads by default, and js-debug may auto-debug child processes; the bootstrap must scope or disable instrumentation in workers and children in the initial lane, and worker/child interaction is an explicit FSP-003 test dimension rather than an incidental behavior.

### 9.2 Instrumentation levels

| Level | Intended data | Trade-off |
|---|---|---|
| Session overview | Module loads, function entry/exit, calls and exceptions | Lower volume; limited variable detail |
| Data-flow | Parameters, returns, local initialization/updates and supported object mutations | Higher volume and overhead |
| Diagnostic/deep trace | Selected expressions, branches and deeper value snapshots | Highest overhead; must be explicitly selected and bounded |

The exact event coverage and the syntax supported at each level must be determined by the runtime spike and published support matrix.

### 9.3 Safe value representation

Do not serialize arbitrary objects with unrestricted `JSON.stringify`. The runtime SDK needs a bounded snapshot serializer that:

- handles circular references;
- limits depth, property count, string length and total payload size;
- avoids invoking getters or arbitrary user code where possible;
- treats proxies, functions, symbols, native objects and accessors as special/opaque values when necessary;
- assigns object identity through a `WeakMap` without retaining objects solely for tracing;
- treats primitive equal values as observations, not proof that they share an origin; and
- redacts sensitive values before sending them to the extension host.

## 10. Event processing and correlation

The processing pipeline is:

`IPC frame → protocol/schema validation → session authentication → normalization → deterministic sequence ordering → version-aware source correlation → invocation/call-occurrence/async correlation → graph projection → bounded history`.

Every runtime record carries its origin (instrumentation or synthetic), capture completeness and per-target correlation status as independent dimensions, per `19` §3. Evidence class is exactly one of `observed`, `static` or `inferred`, computed at the graph-relationship layer, never on the raw records, and never used to upgrade certainty. `Unavailable` is exclusively a coverage/diagnostic state, never a relationship evidence class.

The target SDK and host ingress share a minimal `trace-protocol` module (envelope, discriminated payload unions, framing, handshake, version negotiation): zero runtime dependencies, no VS Code or extension-host imports, independently versioned, bundled into the single-file bootstrap. The webview does not consume this protocol; it consumes the separate presentation contract (ADR-022).

No stage may fabricate events to fill a gap. The system must preserve raw event identity, origin and source-model version before projecting events into visual edges.

The graph distinguishes:

- source definition identity;
- a specific runtime invocation of that definition;
- variable binding/assignment observations;
- object identity and mutation observations;
- event/time identity; and
- relationships between those observations.

Ordering is guaranteed only within documented process/session sequencing. Cross-worker and cross-process ordering is outside the first support lane.

## 11. Visualization architecture

### 11.1 UI shell

React + TypeScript is the proposed UI shell for controls, panels, filters, inspectors and timeline. The UI must not become the owner of source or runtime semantics.

### 11.2 Graph rendering

Use a renderer abstraction. The first implementation spike should compare:

- SVG for small graphs and precise interaction;
- Canvas for dense animated edges/particles; and
- a hybrid model with Canvas for graph geometry and DOM/SVG overlays for selection, labels and accessibility.

Do not render every runtime event as a permanent DOM element. Use batched patches, visible-range rendering, level-of-detail and graph filtering. The exact renderer, graph layout library and animation library remain provisional until measured.

### 11.3 Required interface areas

- whole-codebase structural map;
- focused runtime path view;
- execution timeline and replay controls;
- live call/invocation inspector;
- value and object inspector;
- evidence/coverage legend;
- source navigation and current execution highlight; and
- performance/coverage notices.

Animation must encode real events. A particle may move only when an event supports the represented transfer. Static dependencies must use a visually distinct representation and must not be animated as executed traffic.

## 12. Trace storage and history

Trace history is session-scoped and bounded by default. The initial default should be in-memory only. Export and persistent trace files are a later capability requiring explicit user action, redaction and format versioning.

The store should support:

- ordered event append;
- configurable maximum events/bytes;
- checkpoint/snapshot creation;
- truncation/eviction notices; and
- deterministic cleanup at session end.

Ownership is explicit (ADR-023): the Trace Store owns retained history and checkpoints; the Graph Engine owns projection at a cursor, deriving graph state from a store prefix and accelerating from checkpoints without treating them as a second source of truth; the timeline cursor is presentation state over the store. Replay must satisfy `replay(prefix) == rebuild(prefix)`, and checkpoint eviction changes replay cost, never replay results.

A trace gap or eviction must be visible to the user and must not be rendered as a complete history.

## 13. Security and privacy boundaries

- Require explicit opt-in before instrumenting a target process.
- Do not execute workspace build scripts just to analyze files.
- Use Workspace Trust and explicit launch authorization for runtime instrumentation.
- Prefer IPC endpoints unavailable to other hosts; authenticate with one-time tokens.
- Validate and bound every event and webview message.
- Redact values before webview or storage boundaries.
- Keep data local by default.
- Apply a restrictive webview Content Security Policy and resource allowlist.
- Never render values as executable HTML or code.
- Clean up sessions, pipes/sockets, temp files and trace buffers.

## 14. Failure and degradation behavior

| Failure | Required behavior |
|---|---|
| Runtime hook unavailable | Continue standard debugging; show that detailed trace mode is unavailable |
| Loader hook conflict | Abort instrumentation safely; do not break application launch |
| Trace transport disconnect | Stop/mark telemetry gap; do not crash or pause the app |
| Source map missing/invalid | Show generated location or unknown source; do not navigate to a guessed TS line |
| Compiler API unsupported | Retain supported basic file-level view or report analysis unavailable |
| Event queue full | Apply documented drop/backpressure policy and surface a trace gap |
| Webview reload | Rehydrate from bounded graph/history state without restarting debug session |
| Sensitive-value detection | Redact before UI/storage; avoid writing raw values to logs |

## 15. Initial support boundaries

The first implementation target is local VS Code Desktop and a locally launched Node.js process. The preferred test lane is compiled JavaScript with source maps to TypeScript, direct `node` launch, and single-process/main-thread execution. CommonJS and ESM must be tested separately.

Attach sessions, package-manager launchers, custom transpiler/loader chains, workers, child processes and broad bundler support remain later compatibility targets until proven.

## 16. Provisional technology choices

| Concern | Current direction | Status |
|---|---|---|
| Extension and domain code | TypeScript | Baseline |
| VS Code integration | VS Code Extension API | Baseline |
| Debug controller | Existing js-debug | Baseline direction |
| Debug observation | DAP tracker + DebugSession API | Baseline direction |
| Static analysis | CompilerAdapter over TS APIs | Baseline; API version open |
| Runtime transformation | Node preload + synchronous module hooks | Candidate; Release Candidate API |
| Instrumentation AST | Evaluate TypeScript/Babel-compatible transform options | Open spike |
| Async correlation | `AsyncLocalStorage`, with `AsyncResource` where required | Preferred candidate |
| Trace transport | Session-scoped local IPC | Baseline direction |
| UI shell | React + TypeScript webview | Preferred |
| Graph renderer | SVG/Canvas hybrid candidate | Open benchmark |
| Layout | Directed/hierarchical layout candidate | Open benchmark |
| Tests | Unit, integration, debug fixture, property and performance tests | Baseline direction |

## 17. Architecture approval gates

The architecture is ready for implementation feature specs only after the feasibility spike demonstrates:

1. normal breakpoints, pause, continue and stepping still work;
2. the Flow bootstrap can be injected into a supported launch without editing project files;
3. instrumented function entry/exit events arrive with stable source IDs;
4. the transformed source maps navigate to correct TypeScript locations;
5. an instrumentation/loader failure does not prevent ordinary debugging or application startup;
6. async context behavior and gaps are characterized; and
7. overhead, event volume and memory use are measured against a baseline.

