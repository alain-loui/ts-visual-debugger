# 27 — Complete Production Roadmap

- **Status:** Planning only; no production implementation authorized
- **Baseline:** Prompt 18 / ADR-034
- **Target lane:** Windows x64, VS Code Desktop, direct Node `26.13.1`, CJS first

## 1. Delivery sequence

The roadmap is intentionally staged. Later modules must not be implemented before their upstream contracts and tests exist.

| Phase | Deliverable | Gate |
|---|---|---|
| 0 | Repository foundation | Build/typecheck/test/package commands exist |
| 1 | Extension lifecycle and DAP observation | Baseline VS Code sessions and cleanup pass |
| 2 | Launch/bootstrap guard | Direct Node CJS launch clone and teardown pass |
| 3 | Static source model | Compiler adapter and source identities pass |
| 4 | Runtime event contract | Schema, envelope and gap contracts pass |
| 5 | Instrumentation overview/argument | Function/argument/return fixture and js-debug pass |
| 6 | Transport | Authenticated named-pipe client/server pass |
| 7 | Trace Store | Ordering, replay and bounded retention pass |
| 8 | Correlation and source maps | CJS source navigation pass |
| 9 | Graph Engine | Cursor, replay and evidence projection pass |
| 10 | Webview presentation | Versioned sanitized presentation contract pass |
| 11 | React UI and renderer | Browser/accessibility/throughput gate pass |
| 12 | Settings/privacy/diagnostics | Security, consent and cleanup gate pass |
| 13 | Integration/compatibility | End-to-end supported lane pass |
| 14 | Release | VSIX, docs, repository, demo and maintenance pass |
| 15 | Public repository/release | License, demo, repository audit and maintenance pass |

## 2. Module road map

### Module 1 — Repository and extension foundation

**Purpose:** establish the production package and build boundaries.

**Responsibilities:** VS Code activation, extension manifest, TypeScript build, lint, test, package scripts, root workspace layout.

**Inputs:** Prompt 18 baseline.

**Outputs:** production package manifest, VSIX build, test commands.

**Dependencies:** none.

**Interfaces:** package scripts and extension entry point.

**Implementation tasks:**

- create root production package manifest;
- create extension host TypeScript configuration;
- create webview build configuration;
- add lint, formatting, typecheck and test runners;
- create minimal activation/deactivation;
- add VSIX packaging.

**Tests:** activation/deactivation; package build; test/typecheck/lint.

**Acceptance:** extension loads and unloads without feature claims.

**Risks:** premature package fragmentation.

**Evidence:** passing build, VSIX, package manifest.

### Module 2 — VS Code extension lifecycle

**Purpose:** own VS Code commands and session lifecycle.

**Responsibilities:** activation, command registration, settings, session coordination, cleanup.

**Inputs:** VS Code Extension API.

**Outputs:** lifecycle services and session records.

**Dependencies:** repository foundation.

**Interfaces:** `SessionCoordinator`, command handlers, disposal.

**Implementation tasks:**

- register commands;
- discover supported workspaces/debug sessions;
- correlate trace lifecycle to debug lifecycle;
- implement disposal and cleanup.

**Tests:** activation, no-workspace, unsupported config, session termination, dispose.

**Acceptance:** no orphan resources or trace claims after termination.

**Risks:** session lifecycle edge cases.

**Evidence:** extension-host test logs.

### Module 3 — js-debug integration

**Purpose:** observe existing `js-debug` sessions without control replacement.

**Responsibilities:** tracker factory, allowlisted DAP events, session state, paused-state snapshots.

**Inputs:** VS Code DebugSession/DAP tracker.

**Outputs:** debugger lifecycle records and paused inspection requests.

**Dependencies:** extension lifecycle.

**Interfaces:** `DebugAdapterObserver`.

**Implementation tasks:**

- discover supported direct-Node debug type;
- register tracker;
- allowlist DAP categories;
- preserve mutation count at zero;
- expose paused-state snapshots separately.

**Tests:** start/pause/continue/step/terminate and tracker mutation count.

**Acceptance:** ordinary controls match baseline.

**Risks:** parent/child session complexity.

**Evidence:** FSP-001-style VS Code test evidence.

### Module 4 — Launch configuration and bootstrap

**Purpose:** start the supported CJS direct-Node lane without persistent config changes.

**Responsibilities:** validate launch config, clone in memory, inject session settings, guard preload existence.

**Inputs:** launch configuration, workspace, session token/process token.

**Outputs:** cloned launch configuration and bootstrap metadata.

**Dependencies:** js-debug integration.

**Interfaces:** `LaunchConfigurationBuilder`, bootstrap manifest.

**Implementation tasks:**

- direct Node validation;
- no persistent launch.json mutation;
- preserve runtimeArgs/NODE_OPTIONS;
- pre-launch bootstrap guard;
- cleanup temp artifacts.

**Tests:** happy path, missing bootstrap, unsupported npm, early exit, stop debugging.

**Acceptance:** FSP-002 scope passes.

**Risks:** loader propagation and child-process isolation.

**Evidence:** baseline/hooked launch JSON and app output comparison.

### Module 5 — Runtime instrumentation

**Purpose:** instrument overview/argument capture for eligible CJS modules.

**Responsibilities:** hook adapter, source transformation, SDK event generation, process ownership.

**Inputs:** source model version, eligible files, session/process IDs.

**Outputs:** runtime events and diagnostics.

**Dependencies:** launch/bootstrap, source model, event protocol.

**Interfaces:** `InstrumentationAdapter`, `RuntimeSdk`.

**Implementation tasks:**

- session/process ownership guard;
- CJS module hook;
- function enter/exit;
- argument-bind/return-value;
- fail-open fallback;
- explicit mutation/deep feature flag disabled;
- no source write.

**Tests:** baseline/hooked output, source mapping, exceptions, recursion, js-debug controls.

**Acceptance:** FSP-003/004 scope passes again under real integration.

**Risks:** mutation/deep overhead cliff.

**Evidence:** expected event sequence and debugger comparison.

### Module 6 — TypeScript source analysis

**Purpose:** build immutable static source models.

**Responsibilities:** compiler adapter, files/functions/classes/imports/static relations, source identities, supersession.

**Inputs:** workspace/tsconfig.

**Outputs:** versioned source entities and static relations.

**Dependencies:** repository foundation.

**Interfaces:** `CompilerAdapter`, `SourceModelStore`.

**Implementation tasks:**

- TypeScript 5.9/6 adapter;
- lexical and overload identities;
- project references;
- diagnostics;
- incremental update policy;
- beta adapter isolation.

**Tests:** files, nested functions, overloads, aliases, project references, diagnostics.

**Acceptance:** FSP-008 scope passes.

**Risks:** compiler API transition.

**Evidence:** static model snapshots and property tests.

### Module 7 — Source mapping

**Purpose:** resolve transformed and runtime locations to original CJS TypeScript.

**Responsibilities:** external/inline map composition, stale-map detection, unknown/generated status.

**Inputs:** build source maps and runtime generated locations.

**Outputs:** source correlation status and original location.

**Dependencies:** source model and instrumentation.

**Interfaces:** `SourceMapResolver`.

**Implementation tasks:**

- external map support;
- line/column composition;
- missing/malformed/stale handling;
- breakpoint/stack/step integration.

**Tests:** FSP-005 CJS lane plus nested/class/async locations.

**Acceptance:** breakpoint, stack and stepping map correctly.

**Risks:** bundler/build-tool variability.

**Evidence:** debugger and source-location comparison.

### Module 8 — Runtime event contracts

**Purpose:** define and validate runtime protocol payloads.

**Responsibilities:** envelope, taxonomy, framing, handshake, versioning, diagnostics.

**Inputs:** instrumentation events.

**Outputs:** validated frames and reject counters.

**Dependencies:** source model identities and trace model.

**Interfaces:** `trace-protocol`.

**Implementation tasks:**

- zero-runtime-dependency module;
- protocol/schema versions;
- event unions;
- trace-gap records;
- runtime validator.

**Tests:** malformed, unknown, oversized and incompatible frames.

**Acceptance:** FSP-007 and ADR-018–022 invariants pass.

**Risks:** forward compatibility drift.

**Evidence:** schema and negative test suite.

### Module 9 — Event collection and transport

**Purpose:** deliver bounded authenticated events locally.

**Responsibilities:** named-pipe client/server, batching, queue limits, backpressure, reconnect, cleanup.

**Inputs:** runtime frames.

**Outputs:** validated event batches and trace gaps.

**Dependencies:** event contracts.

**Interfaces:** `LocalEventTransport`.

**Implementation tasks:**

- Windows named pipe;
- one-time token;
- handshake;
- length framing;
- queue/drop policy;
- disconnect gaps;
- cleanup.

**Tests:** FSP-007 plus real target SDK integration.

**Acceptance:** no unauthenticated traffic or unbounded queue.

**Risks:** ACL/token/endpoint lifecycle.

**Evidence:** negative, overload and reconnect reports.

### Module 10 — Trace Store

**Purpose:** own retained trace history and checkpoints.

**Responsibilities:** ordered append, bounded retention, checkpoint/snapshot, replay prefix.

**Inputs:** validated runtime events and coverage records.

**Outputs:** replayable prefixes/checkpoints.

**Dependencies:** event normalization and transport.

**Interfaces:** `TraceStore`.

**Implementation tasks:**

- session/process keying;
- sequence ordering;
- gap persistence;
- bounded eviction;
- checkpoint policy;
- replay property test.

**Tests:** replay == rebuild, interleaved sessions, gaps, eviction.

**Acceptance:** ADR-023 invariants pass.

**Risks:** memory and ordering bugs.

**Evidence:** property tests.

### Module 11 — Graph Engine

**Purpose:** derive UI-independent graph state from trace prefixes.

**Responsibilities:** nodes, edges, occurrences, evidence, cursor projection.

**Inputs:** static entities and Trace Store prefixes.

**Outputs:** graph snapshots/patches.

**Dependencies:** static model, Trace Store, correlation.

**Interfaces:** `GraphEngine`.

**Implementation tasks:**

- observed/static/inferred edge projection;
- unavailable state handling;
- call occurrence projection;
- cursor/checkpoint projection;
- presentation-neutral domain model.

**Tests:** replay prefix, evidence preservation, unknown correlation, gap invariants.

**Acceptance:** static/inferred never upgrade to observed.

**Risks:** graph state drift.

**Evidence:** property/unit tests.

### Module 12 — Async correlation

**Purpose:** correlate supported Promise/async context continuations.

**Responsibilities:** AsyncLocalStorage context, Promise IDs, unknown coverage.

**Inputs:** runtime async events.

**Outputs:** known/unknown async correlation.

**Dependencies:** runtime SDK and event normalization.

**Interfaces:** `AsyncCorrelation`.

**Implementation tasks:**

- direct context propagation;
- Promise lifecycle;
- custom thenable unknown;
- worker/cross-process unknown;
- no timestamp causality.

**Tests:** FSP-006 fixture matrix.

**Acceptance:** no guessed parent edge.

**Risks:** context loss.

**Evidence:** event-sequence/replay tests.

### Module 13 — Timeline and replay

**Purpose:** provide cursor/time navigation over trace history.

**Responsibilities:** timeline cursor, seek, gap display, checkpoint navigation.

**Inputs:** Trace Store replay prefix.

**Outputs:** timeline state and Graph Engine cursor.

**Dependencies:** Trace Store, Graph Engine.

**Interfaces:** `TimelineState`.

**Implementation tasks:**

- prefix/seek;
- pause/reduced motion state;
- gap correction display;
- replay determinism.

**Tests:** cursor, replay, gap correction.

**Acceptance:** timeline never fabricates events.

**Risks:** presentation cursor/drift.

**Evidence:** replay property tests.

### Module 14 — React webview

**Purpose:** present graph, timeline and inspector.

**Responsibilities:** React shell, renderer adapter, sanitized presentation consumption.

**Inputs:** presentation contract patches.

**Outputs:** user commands/source navigation requests.

**Dependencies:** Graph Engine/presentation adapter.

**Interfaces:** webview message protocol.

**Implementation tasks:**

- presentation contract;
- SVG/Canvas/hybrid renderer abstraction;
- keyboard/accessibility;
- reduced motion;
- CSP.

**Tests:** browser/CSP/accessibility/interaction.

**Acceptance:** real webview gate, no raw runtime protocol.

**Risks:** DOM/GPU and accessibility.

**Evidence:** real browser benchmark and accessibility audit.

### Module 15 — Configuration, diagnostics and privacy

**Purpose:** control capture and surface failures.

**Responsibilities:** settings, exclusions, redaction, capture levels, diagnostics.

**Inputs:** user configuration and runtime diagnostics.

**Outputs:** effective session policy and coverage records.

**Dependencies:** all runtime modules.

**Interfaces:** `CapturePolicy`, diagnostics service.

**Implementation tasks:**

- workspace trust;
- capture level;
- redaction;
- exclusions;
- coverage UI;
- storage cleanup.

**Tests:** privacy, CSP, exclusions, settings, cleanup.

**Acceptance:** no secret/raw value leaks.

**Risks:** privacy breach.

**Evidence:** security test suite.

### Module 16 — Integration and compatibility

**Purpose:** prove the narrow supported lane end to end.

**Responsibilities:** VS Code test host, real js-debug, real transport, real fixture.

**Inputs:** all prior modules.

**Outputs:** end-to-end evidence.

**Dependencies:** modules 1–15.

**Implementation tasks:**

- CJS fixture;
- Node 26;
- Windows x64;
- direct launch;
- combined debugger/capture/transport/UI test.

**Tests:** breakpoint/step/pause/continue/termination and trace projection.

**Acceptance:** no application or debugger regression.

**Risks:** integration gaps.

**Evidence:** recorded end-to-end report.

### Module 17 — Performance and resource management

**Purpose:** enforce measured budgets and resource cleanup.

**Responsibilities:** queue, snapshot, history and renderer budgets.

**Inputs:** real workload/transport/renderer evidence.

**Outputs:** limits and diagnostics.

**Dependencies:** transport, runtime, Trace Store, renderer.

**Implementation tasks:**

- approved thresholds;
- drop policies;
- memory/CPU sampling;
- long-run cleanup.

**Tests:** burst, leak, disconnect and performance regression.

**Acceptance:** thresholds approved from real evidence.

**Risks:** performance cliff.

**Evidence:** FSP-010 follow-up real benchmark.

### Module 18 — Packaging and release

**Purpose:** package, document and distribute.

**Responsibilities:** VSIX, public docs, license, demo, release process.

**Inputs:** verified modules.

**Outputs:** release candidate and VSIX.

**Dependencies:** integration/performance/security gates.

**Implementation tasks:**

- package metadata;
- README;
- changelog;
- license;
- Marketplace assets;
- demo;
- signed/reviewed GitHub release.

**Tests:** clean install, upgrade, debug, uninstall.

**Acceptance:** release candidate checklist passes.

**Risks:** packaging/marketplace policy.

**Evidence:** VSIX install and release report.

### Module 19 — Public repository and release preparation

**Purpose:** prepare public open-source delivery after release evidence exists.

**Responsibilities:** public GitHub repository, license, demo, repository metadata, maintenance process.

**Inputs:** verified release candidate.

**Outputs:** public repository, demo assets, license, maintenance policy.

**Dependencies:** Module 18.

**Interfaces:** GitHub releases and repository documentation.

**Implementation tasks:**

- verify no secrets/private traces exist;
- add/verify open-source license;
- publish public README and support matrix;
- create demo video and deterministic demo fixture;
- define issue/security/support process;
- define release and rollback process;
- prepare Marketplace metadata only after owner approval.

**Tests:** secret scan, link check, clean-clone build, demo reproducibility.

**Acceptance:** public repository and release artifacts are reproducible and contain no private data.

**Risks:** accidental secret/private trace publication.

**Evidence:** clean repository audit and demo release.

## 3. Independent versus integration-dependent work

Independent after foundation:

- compiler source model;
- event contract definitions;
- presentation contract;
- Trace Store unit implementation;
- Graph Engine unit implementation;
- webview shell prototype with synthetic fixtures;
- documentation and settings UX.

Requires integration:

- launch/bootstrap;
- runtime instrumentation;
- local transport;
- source-map correlation;
- js-debug control preservation;
- real replay/renderer;
- release candidate.

## 4. Dependency sequence

```text
Repository foundation
  -> extension lifecycle
  -> js-debug integration
  -> launch/bootstrap
Static model -----------\
Event contracts ---------> runtime/transport integration
Runtime instrumentation -/
                          -> source-map correlation
                          -> Trace Store
                          -> Graph Engine
                          -> presentation adapter
                          -> webview
Transport ----------------/
Security/privacy -------------------------/
Performance -----------------------------/
Integration/compatibility ----------------/
Packaging/release ------------------------/
Public repository/release ----------------/
```

## 5. Roadmap gates

No module later than Module 5 should start until:

- real js-debug/instrumentation integration passes;
- worker/child scope remains excluded;
- source-map CJS lane passes.

No Trace Store/Graph Engine implementation should start until:

- envelope and trace-gap invariants pass;
- replay property tests are specified;
- source identities are version-qualified.

No webview implementation should start until:

- presentation contract is validated;
- real browser benchmark is available;
- evidence/coverage semantics are fixed.

No release work should start until:

- integration/performance/security gates pass;
- unresolved platform/support claims are removed;
- final thresholds are approved.

## 6. Detailed module specifications

Detailed specifications for all 19 roadmap modules are in `28-production-module-specifications.md`.
