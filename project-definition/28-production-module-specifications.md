# 28 — Production Module Specifications

- **Status:** Planning specifications; no production implementation authorized
- **Baseline:** `26-production-implementation-baseline.md`
- **Roadmap:** `27-production-roadmap.md`
- **Scope:** Narrow Windows x64 / VS Code Desktop / direct Node 26.13.1 / CJS / overview-argument lane

## Common implementation rules

Every module specification is subject to these rules:

- preserve js-debug as the execution controller;
- keep static, runtime, trace, graph and presentation responsibilities separate;
- preserve `observed`, `static`, `inferred` and coverage semantics;
- emit no fabricated runtime event or graph relationship;
- keep queues, snapshots and history bounded;
- keep source/runtime values local by default;
- surface unsupported behavior as diagnostics;
- avoid source-file mutation;
- expose explicit lifecycle and cleanup;
- use versioned, validated contracts;
- use tests and measured evidence before marking an acceptance criterion complete.

No interface in this document authorizes a module to implement broader Node, ESM, worker, bundler or mutation/deep capture support.

---

## Module 1 — Repository and extension foundation

**Purpose:** establish reproducible production package boundaries.

**Scope:** root package manifests, extension host build, webview build, scripts, VSIX tooling.

**Non-goals:** runtime instrumentation, UI features, compiler implementation or transport implementation.

**Responsibilities:**

- create the production extension entry point;
- define root lint/typecheck/test/build/package commands;
- isolate extension-host and webview compiler targets;
- keep spike harnesses outside production source.

**Internal components:** root package, extension package, webview package, build scripts, test scripts.

**Public interfaces:** package scripts and VS Code activation entry point.

**Data contracts:** none initially except package metadata and build outputs.

**State ownership:** build configuration only.

**Error handling:** build/typecheck errors fail CI and package creation.

**Lifecycle:** build, activation, test, package and dispose.

**Security:** dependency license/security review, CSP-safe webview build, no secrets in artifacts.

**Performance:** typecheck/build budget established only after baseline measurement.

**Dependencies:** VS Code API, TypeScript, test runners, bundler, VSIX tooling.

**Test strategy:** clean install, lint, typecheck, unit smoke, build and VSIX.

**Acceptance criteria:**

- clean workspace produces extension/webview builds;
- no FSP package manifest is reused as production source;
- activation/deactivation smoke test passes;
- VSIX package is reproducible.

**Observability:** build time, package size, test counts.

**Documentation:** README, package scripts, support matrix.

---

## Module 2 — VS Code extension lifecycle

**Purpose:** coordinate VS Code activation, commands, sessions and cleanup.

**Scope:** extension host only.

**Non-goals:** DAP protocol implementation, runtime tracing or graph projection.

**Responsibilities:**

- register commands/views/settings;
- discover supported workspaces;
- own session coordinator lifecycle;
- correlate trace lifecycle with debug-session lifecycle;
- dispose all services.

**Internal components:** activation controller, command registry, session coordinator, subscription registry.

**Public interfaces:** `activate(context)`, `deactivate()`, session coordinator event subscriptions.

**Data contracts:** session IDs, debug session metadata, session state.

**State ownership:** extension-host session lifecycle state.

**Error handling:** unsupported/no-workspace states produce visible diagnostics and no false trace session.

**Lifecycle:** activate -> session start -> session active -> termination/disposal.

**Security:** respect workspace trust and never start passive project execution.

**Performance:** activation bounded; no polling hot loop.

**Dependencies:** Module 1, VS Code Extension API.

**Test strategy:** extension-host activation, no workspace, unsupported config, normal termination, forced disposal.

**Acceptance criteria:**

- activation/deactivation produces no orphan subscriptions;
- trace lifecycle follows debug lifecycle;
- unsupported configs fail visibly.

**Observability:** session start/stop, unsupported config, cleanup counters.

**Documentation:** commands, settings, lifecycle limitations.

---

## Module 3 — js-debug integration

**Purpose:** passively observe supported js-debug sessions.

**Scope:** direct Node launch and tracked DAP allowlist.

**Non-goals:** replacing js-debug, injecting DAP, continuous variable stream, Inspector connection.

**Responsibilities:**

- create a read-only tracker;
- observe session lifecycle and allowlisted DAP state;
- request stopped-state data only through supported session APIs;
- emit paused-state snapshots as a separate family.

**Internal components:** tracker factory, session matcher, allowlist filter, paused snapshot adapter.

**Public interfaces:** `DebugAdapterObserver`, `DebugSessionSnapshot`.

**Data contracts:** DAP lifecycle subset, session metadata, host-side inspection snapshots.

**State ownership:** debugger-session state and suspended-state snapshot handles.

**Error handling:** unsupported DAP response is diagnostic, not thrown as runtime truth.

**Lifecycle:** tracker registration, session start, paused snapshots, termination.

**Security:** never log arbitrary DAP values, never mutate adapter traffic.

**Performance:** allowlist filtering and bounded message metadata only.

**Dependencies:** Module 2, VS Code API.

**Test strategy:** FSP-001-style tracker test plus normal controls.

**Acceptance criteria:**

- tracker mutation count is zero;
- breakpoint/step/pause/continue/termination match baseline;
- suspended references are never durable object IDs.

**Observability:** session ID, debug type, allowlisted message counts.

**Documentation:** supported DAP observations and paused snapshot limitations.

---

## Module 4 — Launch configuration and bootstrap

**Purpose:** clone and start a supported direct-Node CJS launch configuration.

**Scope:** direct Node only, CJS first.

**Non-goals:** attach, npm/pnpm/yarn, workers, cluster, fork, ESM and file mutation.

**Responsibilities:**

- validate launch config;
- deep clone;
- append bootstrap arguments;
- preserve runtime arguments and debugger-owned `NODE_OPTIONS`;
- create session/process token metadata;
- pre-launch guard and cleanup.

**Internal components:** launch validator, in-memory cloner, bootstrap manifest writer, temp resource cleanup.

**Public interfaces:** `LaunchConfigurationBuilder.build()`, `prepareSession()`.

**Data contracts:** supported launch shape, session token, process token, bootstrap path.

**State ownership:** cloned configuration and temporary session resources.

**Error handling:** missing bootstrap returns fail-open uninjected launch or explicit diagnostic based on user policy.

**Lifecycle:** build, start, termination, dispose.

**Security:** no launch.json write, no secret environment logging, temp resources session-scoped.

**Performance:** startup guard and clone must remain bounded.

**Dependencies:** Module 2/3.

**Test strategy:** happy path, missing bootstrap, unsupported launcher, early exit, stop debugging, cleanup.

**Acceptance criteria:**

- launch JSON remains byte-identifiable;
- `NODE_OPTIONS` is not overwritten;
- ordinary js-debug startup passes;
- cleanup leaves no session temp resources.

**Observability:** launch validation result, bootstrap loaded result, cleanup result.

**Documentation:** supported launch matrix and fail-open behavior.

---

## Module 5 — Runtime instrumentation

**Purpose:** produce overview/argument runtime events for eligible CJS modules.

**Scope:** one target process/main thread, CJS.

**Non-goals:** mutation/deep capture default, workers/children, universal syntax support, ESM.

**Responsibilities:**

- process ownership guard;
- synchronous module hook adapter;
- function enter/exit;
- argument and parameter binding;
- return value;
- fail-open fallback;
- redacted bounded snapshots.

**Internal components:** target bootstrap, hook adapter, AST/transform adapter, runtime SDK.

**Public interfaces:** `InstrumentationAdapter`, `RuntimeSdk.emit()`.

**Data contracts:** function-enter, function-exit, argument-bind, return-value envelopes.

**State ownership:** active invocation, call occurrence, process/thread IDs, event sequence.

**Error handling:** transformation/SDK failure never terminates application; emit coverage diagnostic.

**Lifecycle:** preload, registration, emission, deregistration, exit.

**Security:** no source writes, no getter/proxy execution, redacted values, no executable payload.

**Performance:** overview/argument only; capture budget enforced.

**Dependencies:** Module 4, event contracts, source model/source maps.

**Test strategy:** baseline/hooked output, recursion, exceptions, call occurrences, js-debug controls.

**Acceptance criteria:**

- exact event pair and call sequence pass;
- application output/side effects match baseline;
- unsupported syntax gets coverage notice;
- deregistration prevents future loads.

**Observability:** event count, drop count, transform errors, register state.

**Documentation:** capture matrix and unsupported syntax.

---

## Module 6 — TypeScript source analysis

**Purpose:** build immutable static source models.

**Scope:** TypeScript 5.9/6 compatibility.

**Non-goals:** runtime truth, beta API production dependency, automatic execution inference.

**Responsibilities:**

- parse files and projects;
- identify modules/functions/classes/methods/imports/exports;
- mint version-qualified static source IDs;
- extract static relations;
- publish immutable supersession models.

**Internal components:** compiler adapter, source model builder, ID minting, diagnostics.

**Public interfaces:** `CompilerAdapter`, `SourceModelStore.publishModel()`.

**Data contracts:** source entities, static relations, source model version.

**State ownership:** immutable source-model snapshots.

**Error handling:** explicit diagnostics and unsupported config result.

**Lifecycle:** initial build, incremental edit/supersession, eviction.

**Security:** workspace trust; never execute project scripts.

**Performance:** incremental updates bounded; source model memory retained according to policy.

**Dependencies:** repository foundation.

**Test strategy:** overloads, nested functions, aliases, project references, syntax/semantic errors, supersession.

**Acceptance criteria:**

- static entities use version-qualified IDs;
- spans are attributes;
- static relations never claim runtime execution.

**Observability:** build time, entity count, diagnostics, model version.

**Documentation:** compiler support matrix.

---

## Module 7 — Source mapping

**Purpose:** correlate generated/runtime locations to original CJS TypeScript.

**Scope:** CJS external/inline source maps Node 26.

**Non-goals:** ESM debugger mapping, bundlers, cross-model guesses.

**Responsibilities:**

- resolve source-map chains;
- normalize paths;
- return generated-only/unresolved status;
- preserve source-model version.

**Internal components:** map reader, resolver, stale-map validator.

**Public interfaces:** `SourceMapResolver.resolve()`.

**Data contracts:** generated location, original location, correlation status.

**State ownership:** source-map cache keyed by model/version.

**Error handling:** missing/malformed/stale map becomes explicit diagnostic.

**Lifecycle:** model publish, location resolve, model supersession.

**Security:** source paths are presentation data and must not expose raw secrets.

**Performance:** cache resolved locations with bounded size.

**Dependencies:** source model, runtime source locations.

**Test strategy:** FSP-005 CJS fixture and invalid/stale maps.

**Acceptance criteria:**

- breakpoint/stack/stepping pass;
- no basename guess;
- unresolved/generated-only is explicit.

**Observability:** resolved/generated-only/unresolved counters.

**Documentation:** supported map modes and unsupported build tools.

---

## Module 8 — Runtime event contracts

**Purpose:** provide the versioned runtime protocol.

**Scope:** protocol v1 and additive schema evolution.

**Non-goals:** webview presentation or static-analysis records.

**Responsibilities:**

- envelope/framing;
- handshake;
- payload union;
- schema validation;
- unknown/malformed rejection;
- trace-gap payload.

**Internal components:** schema module, validator, framing codec.

**Public interfaces:** handshake, `encodeFrame`, `decodeFrame`, `validateEnvelope`.

**Data contracts:** runtime envelopes and payload taxonomy.

**State ownership:** protocol compatibility state only.

**Error handling:** incompatibility disables SDK emission and emits coverage notice.

**Lifecycle:** handshake, active stream, incompatibility, shutdown.

**Security:** no executable fields or arbitrary host commands.

**Performance:** frame-size and event-count limits.

**Dependencies:** source identities and trace-gap contract.

**Test strategy:** negative/positive schema/property tests.

**Acceptance criteria:**

- malformed and wrong-version traffic never crashes;
- unknown kind is counted/rejected;
- trace gaps remain diagnostics.

**Observability:** accepted/rejected/unknown counters.

**Documentation:** protocol version and payload taxonomy.

---

## Module 9 — Event collection and transport

**Purpose:** transfer authenticated bounded runtime events locally.

**Scope:** Windows named pipe Node 26 narrow lane.

**Non-goals:** TCP/remote/unix/worker transport until separately proven.

**Responsibilities:**

- named-pipe server/client;
- one-time token;
- batching;
- bounded queue/backpressure;
- reconnect;
- gap emission;
- cleanup.

**Internal components:** pipe transport, ingress, client queue, gap creator.

**Public interfaces:** `start`, `send`, `disconnect`, `stop`.

**Data contracts:** runtime frames and synthetic gap records.

**State ownership:** connection, queue, sequence and session/process binding.

**Error handling:** disconnect fail-open, explicit gap certainty.

**Lifecycle:** connect, stream, disconnect/reconnect, shutdown.

**Security:** ACL/token/session/process binding, frame limits.

**Performance:** approved transport thresholds, bounded queue.

**Dependencies:** event contracts, target SDK.

**Test strategy:** FSP-007 plus real target integration.

**Acceptance criteria:**

- wrong auth/session/process rejected;
- queue bounded;
- disconnect and reconnect deterministic;
- cleanup removes endpoint.

**Observability:** throughput, queue depth, drops, rejection, gaps.

**Documentation:** named-pipe setup and limits.

---

## Module 10 — Trace Store

**Purpose:** own retained event history.

**Scope:** session-scoped bounded history.

**Non-goals:** graph projection or UI state.

**Responsibilities:** append, sequence, checkpoint, bounded eviction, replay prefix.

**Internal components:** event index, gap store, checkpoint store, eviction policy.

**Public interfaces:** `append`, `prefix`, `replay`, `checkpoint`.

**Data contracts:** validated runtime/diagnostic records.

**State ownership:** historical event records and checkpoints.

**Error handling:** sequence holes retained as gaps, never application events.

**Lifecycle:** session start, append, checkpoint, eviction, cleanup.

**Security:** local session-scoped storage, redaction already required.

**Performance:** bounded retention and append latency.

**Dependencies:** event contracts and ingress.

**Test strategy:** replay property, interleaved sessions, gap and eviction tests.

**Acceptance criteria:**

- replay(prefix) equals rebuild(prefix);
- eviction changes cost only;
- gap records cannot create application occurrences.

**Observability:** retained events, bytes, checkpoints, gaps.

**Documentation:** retention/eviction policy.

---

## Module 11 — Graph Engine

**Purpose:** derive UI-independent graph state from trace prefixes.

**Scope:** graph domain and cursor projection.

**Non-goals:** historical storage or React/DOM state.

**Responsibilities:** nodes, edges, occurrences, evidence projection, cursor state.

**Internal components:** node/edge domain, projection engine, cursor, evidence evaluator.

**Public interfaces:** `projectPrefix`, `projectCursor`, `applyPatch`.

**Data contracts:** presentation-neutral graph snapshots/patches.

**State ownership:** derived graph state only.

**Error handling:** unknown/unavailable stays unknown/unavailable.

**Lifecycle:** store prefix update, projection, cursor move.

**Security:** no raw runtime values.

**Performance:** incremental projection and checkpoint acceleration.

**Dependencies:** Trace Store and static/correlation models.

**Test strategy:** replay consistency, evidence preservation, gap invariants.

**Acceptance criteria:**

- static/inferred never upgrade;
- unavailable never edge;
- replay prefix deterministic.

**Observability:** graph state counts, projection time.

**Documentation:** graph evidence semantics.

---

## Module 12 — Async correlation

**Purpose:** correlate supported async continuation evidence.

**Scope:** `AsyncLocalStorage` supported main-thread lane.

**Non-goals:** universal promise causality or cross-worker/process inference.

**Responsibilities:** async context, Promise IDs, known/unknown parent evidence.

**Internal components:** async context registry, Promise lifecycle adapter.

**Public interfaces:** `AsyncCorrelation.observe()`.

**Data contracts:** async context and Promise lifecycle payload fields.

**State ownership:** live async context and Promise identity registries.

**Error handling:** context loss emits unknown.

**Lifecycle:** context creation/transition/end.

**Security:** no extra value serialization.

**Performance:** bounded registry and WeakMap usage.

**Dependencies:** runtime SDK and event normalizer.

**Test strategy:** FSP-006 matrix.

**Acceptance criteria:**

- no timestamp causality;
- unknown context never edge;
- Promise and async IDs never alias.

**Observability:** known/unknown context counts.

**Documentation:** supported async boundaries.

---

## Module 13 — Timeline and replay

**Purpose:** navigate trace history and graph cursors.

**Scope:** presentation timeline state.

**Non-goals:** owning history or graph truth.

**Responsibilities:** cursor, seek, gap band, checkpoint navigation.

**Internal components:** cursor state, timeline range, gap display adapter.

**Public interfaces:** `TimelineController`.

**Data contracts:** timeline presentation records.

**State ownership:** UI presentation cursor only.

**Error handling:** out-of-range cursor cannot synthesize event.

**Lifecycle:** session start, seek, stop.

**Security:** no raw values.

**Performance:** bounded range updates.

**Dependencies:** Trace Store and Graph Engine.

**Test strategy:** cursor/replay/gap correction.

**Acceptance criteria:** timeline never fabricates events.

**Observability:** cursor position and replay duration.

**Documentation:** timeline semantics.

---

## Module 14 — React webview

**Purpose:** present graph/timeline/inspection data.

**Scope:** VS Code webview only.

**Non-goals:** runtime authority or raw protocol consumption.

**Responsibilities:** React shell, renderer adapter, evidence-aware UI, accessibility.

**Internal components:** host/webview message bridge, graph renderer adapter, timeline, inspector.

**Public interfaces:** presentation patch messages and UI command messages.

**Data contracts:** separate presentation contract only.

**State ownership:** React/view state and timeline cursor presentation.

**Error handling:** invalid presentation message ignored with host diagnostic.

**Lifecycle:** webview create/reload/dispose.

**Security:** CSP, restricted resources, safe text rendering.

**Performance:** benchmark-selected renderer; reduced motion.

**Dependencies:** Graph Engine/presentation adapter.

**Test strategy:** real browser, accessibility, interaction, CSP, replay.

**Acceptance criteria:**

- no raw runtime protocol;
- no unavailable edge;
- evidence labeled without color alone;
- real browser gate passes.

**Observability:** frame/update latency, webview memory.

**Documentation:** supported UI interactions.

---

## Module 15 — Configuration, diagnostics and privacy

**Purpose:** control capture and prevent data exposure.

**Scope:** settings, exclusions, redaction, coverage and cleanup.

**Non-goals:** hosted storage or remote analytics.

**Responsibilities:** capture policy, sensitive-value redaction, diagnostic surfaces.

**Internal components:** settings registry, redaction policy, coverage service.

**Public interfaces:** VS Code settings and diagnostic APIs.

**Data contracts:** capture policy and coverage records.

**State ownership:** effective user/session policy.

**Error handling:** fail open and visibly report unsupported capture.

**Lifecycle:** settings load/change, session policy, cleanup.

**Security:** workspace trust, local-only, redaction before transport/storage/UI.

**Performance:** bounded diagnostics and settings checks.

**Dependencies:** all runtime modules.

**Test strategy:** privacy, exclusions, settings, cleanup, raw-value logging.

**Acceptance criteria:**

- secrets absent in logs, transport and presentation;
- unsupported cases visible.

**Observability:** coverage, rejection and redaction counters.

**Documentation:** capture/privacy/settings docs.

---

## Module 16 — Integration and compatibility

**Purpose:** prove supported lane end to end.

**Scope:** Node 26.13.1, Windows x64, CJS, direct launch.

**Non-goals:** Node 24/22/ESM/workers/bundlers as release support.

**Responsibilities:** real VS Code test host and fixture orchestration.

**Internal components:** extension integration suite, app fixtures, expected trace data.

**Public interfaces:** test scripts.

**Data contracts:** fixture expected output/events.

**State ownership:** test process/session state.

**Error handling:** missing fixture/bootstrap fails explicit.

**Lifecycle:** setup, run, stop, cleanup.

**Security:** fixture secrets synthetic, temp-only artifacts.

**Performance:** no thresholds before real evidence.

**Dependencies:** Modules 1–15.

**Test strategy:** debugger controls, source navigation, runtime events, transport, replay.

**Acceptance criteria:** all supported lane controls/output pass.

**Observability:** exact environment and test reports.

**Documentation:** compatibility matrix.

---

## Module 17 — Performance and resource management

**Purpose:** enforce real measured budgets and cleanup.

**Scope:** transport/runtime/store/renderer.

**Non-goals:** invented thresholds.

**Responsibilities:** thresholds, sampling, drop policy, leak detection.

**Internal components:** sampler, budget configuration, performance diagnostics.

**Public interfaces:** performance metrics and coverage.

**Data contracts:** metrics and threshold records.

**State ownership:** measured budget policy.

**Error handling:** budget exceeded produces diagnostic/drop policy.

**Lifecycle:** session sample, cleanup.

**Security:** metrics must not include source/runtime values.

**Performance:** overhead measured and bounded.

**Dependencies:** real integrated modules.

**Test strategy:** burst, long-run, disconnect, leak, renderer.

**Acceptance criteria:** approved thresholds pass repeated evidence.

**Observability:** CPU, RSS, heap, queue, latency, graph update.

**Documentation:** measured support envelope.

---

## Module 18 — Packaging and release

**Purpose:** create a reproducible VSIX release.

**Scope:** packaging and release candidate.

**Non-goals:** Marketplace publication or public launch before gates pass.

**Responsibilities:** metadata, assets, changelog, clean install, upgrade, uninstall.

**Internal components:** package scripts, release manifest, release checklist.

**Public interfaces:** VSIX and release notes.

**Data contracts:** extension package metadata.

**State ownership:** release artifacts.

**Error handling:** release build fails closed on missing evidence.

**Lifecycle:** build, verify, stage, release.

**Security:** secret scan and license review.

**Performance:** package size and startup measured.

**Dependencies:** Modules 1–17.

**Test strategy:** clean install/upgrade/uninstall and extension-host smoke.

**Acceptance criteria:** VSIX verified and release checklist complete.

**Observability:** build/package/sign/verification logs.

**Documentation:** install, support matrix, changelog.

---

## Module 19 — Public repository and release preparation

**Purpose:** publish reproducible public release artifacts.

**Scope:** GitHub repository, license, demo and maintenance.

**Non-goals:** private trace or secret publication.

**Responsibilities:** public repository audit, license, demo, support and maintenance.

**Internal components:** public docs, demo fixture, release workflow.

**Public interfaces:** GitHub repository/releases.

**Data contracts:** public metadata and synthetic demo data.

**State ownership:** repository release process.

**Error handling:** secret scan blocks publication.

**Lifecycle:** audit, demo, publish, maintain.

**Security:** secret/private trace removal.

**Performance:** clean clone/build.

**Dependencies:** Module 18.

**Test strategy:** secret scan, clean clone, demo, link validation.

**Acceptance criteria:** no private content, reproducible demo/build.

**Observability:** release and issue/support metrics.

**Documentation:** README, license, support, security and maintenance.

---

## Cross-module interface summary

| Interface | Producer | Consumer |
|---|---|---|
| `DebugSessionSnapshot` | js-debug integration | Session coordinator and correlation |
| `SourceModel` | static analysis | instrumentation and correlation |
| `RuntimeEnvelope` | runtime SDK | transport/ingress |
| `TraceGap` | SDK/ingress/supervisor | Trace Store/UI |
| `TracePrefix` | Trace Store | Graph Engine |
| `GraphPatch` | Graph Engine | presentation adapter |
| `PresentationPatch` | presentation adapter | React webview |
| `CapturePolicy` | settings/privacy | runtime and SDK |

No consumer may reinterpret the producer's evidence class or origin.

## Specification completion checklist

- [ ] every roadmap module has purpose, scope and non-goals;
- [ ] every module has responsibilities and internal/public boundaries;
- [ ] every module has contracts and state ownership;
- [ ] every module has lifecycle/error/security/performance requirements;
- [ ] every module has dependencies and test strategy;
- [ ] every module has acceptance, observability and documentation requirements;
- [ ] cross-module interfaces are explicitly named;
- [ ] no production implementation is included.
