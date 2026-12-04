# 07 — Non-Functional Requirements

## 1. Performance and resource use

### NFR-001 — Bounded instrumentation overhead

The product MUST measure the runtime overhead introduced by each supported capture mode against an uninstrumented baseline using repeatable reference workloads. Release limits will be set from feasibility measurements and recorded before beta; the product MUST not advertise unmeasured overhead claims.

### NFR-002 — Bounded memory use

Trace buffers, snapshots, graph state and retained values MUST have configurable or documented limits. The system MUST define behavior when a limit is reached, such as truncation, eviction, sampling or stopping capture with a clear notice.

### NFR-003 — Responsive visualization

The UI MUST remain interactive for the trace and graph sizes declared in the release support envelope. Performance tests MUST cover large node counts, dense edges and high event rates.

### NFR-004 — Non-blocking work

Expensive analysis, event processing and graph calculations MUST not block the VS Code extension host or webview event loop for unbounded periods. Work should be incremental, cancellable and/or moved to an appropriate worker/process when justified.

## 2. Reliability and compatibility

### NFR-010 — Debugger resilience

Failure of the visualization collector MUST NOT crash the debugged application or leave the standard debug session in an unusable state.

### NFR-011 — Graceful degradation

If runtime instrumentation, source maps or a particular event category is unavailable, the product MUST continue with supported capabilities where possible and expose the missing coverage.

### NFR-012 — Lifecycle cleanup

The extension MUST release subscriptions, processes, sockets, temporary files, trace buffers and webview resources when sessions end or the extension deactivates.

### NFR-013 — Version compatibility

The project MUST maintain a tested support matrix for VS Code, Node.js, TypeScript and relevant build/runtime configurations. Unsupported versions must fail clearly rather than silently.

## 3. Correctness and traceability

### NFR-020 — Event integrity

Events MUST include sufficient identity and ordering metadata to avoid confusing repeated invocations or events from different sessions.

### NFR-021 — Honest representation

The UI MUST preserve provenance and confidence labels. Static or inferred edges MUST not be represented as confirmed runtime events.

### NFR-022 — Reproducibility

Reference scenarios and captured expected traces MUST be maintained so event normalization, correlation, graph projection and replay can be regression-tested.

## 4. Security and privacy

### NFR-030 — Least privilege

The extension MUST request only the runtime, workspace and process access needed for documented features.

### NFR-031 — Local-by-default data handling

The product MUST not transmit source code, runtime values or traces to remote services by default. Telemetry, if introduced, must be optional, minimal, documented and free of source/value contents.

### NFR-032 — Secret protection

Secrets and sensitive runtime values MUST be redacted or excluded according to user configuration before they are sent to the webview or persisted in a trace.

### NFR-033 — Safe instrumentation

Instrumentation must be isolated, reversible and limited to the selected debug session. The product must not silently rewrite the project's source files or persist modified output into the source tree.

### NFR-034 — Webview security

The webview MUST use restrictive content security policies, safe message validation, resource allowlists and safe rendering of untrusted values.

## 5. Maintainability and extensibility

### NFR-040 — Modular boundaries

VS Code integration, runtime capture, static analysis, event correlation, graph modeling, storage and visualization MUST have explicit interfaces and independently testable responsibilities.

### NFR-041 — UI-independent domain model

The event and execution graph models MUST not depend directly on React, DOM or webview APIs.

### NFR-042 — Documented contracts

Cross-module event schemas and message contracts MUST be versioned and documented.

### NFR-043 — Observability of the extension

The extension MUST provide structured diagnostic logs with configurable verbosity and without logging sensitive runtime values by default.

## 6. Usability and accessibility

### NFR-050 — Evidence clarity

Users MUST be able to understand whether a visual connection is observed, static or inferred without relying on color alone, and unavailable observation MUST be presented as an explicit coverage state rather than as a relationship.

### NFR-051 — User control

Users MUST be able to pause animation, reduce motion, filter event types and navigate via keyboard where practical.

### NFR-052 — Explainable inspection

A selected event or edge should explain its event type, source, destination, sequence/time context and limitations in plain language.

## 7. Verification of NFRs

NFR verification will use automated performance benchmarks, stress tests, compatibility CI, security review, privacy tests, accessibility review, trace correctness suites and manual usability evaluation. Numerical thresholds will be approved after reference workloads are established.
