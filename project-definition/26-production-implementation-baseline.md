# 26 — Production Implementation Baseline

- **Baseline date:** 2026-12-05
- **Status:** Planning/specification baseline approved; production feature implementation not authorized
- **Source of authority:** ADR-018 through ADR-033 and FSP-001 through FSP-010 evidence

## 1. Repository baseline

The repository is currently a project-definition and feasibility-harness workspace.

There is no root production `package.json`, root `tsconfig.json`, production extension manifest or established production test runner. Existing package manifests belong to disposable FSP harnesses and must not be reused as production dependencies or source layout.

Experimental evidence remains in `spike/fsp-001/` through `spike/fsp-010/`.

## 2. Implementation authorization

Authorized at this stage:

- implementation-baseline planning;
- architecture/module boundary documentation;
- feature-spec requirements/design/tasks;
- proof-of-boundary scaffolding only when it directly verifies an approved contract;
- test harnesses required for a future implementation feature;
- dependency and tool selection reviews.

Not authorized:

- production event capture;
- production runtime bootstrap or module hooks;
- production local IPC;
- production compiler adapter;
- production Trace Store or Graph Engine;
- production webview/renderer;
- mutation/deep capture;
- worker/child-process support;
- ESM debugger/source-map support;
- Node 24/22 support promises;
- packaging or Marketplace publication.

## 3. Binding architecture contracts

The implementation baseline must preserve:

- existing js-debug as the execution controller;
- DAP observation as read-only debugger state, not continuous tracing;
- separate static, runtime, Trace Store, Graph Engine and presentation contracts;
- runtime origin, completeness, correlation and evidence dimensions;
- evidence classes exactly `observed`, `static`, `inferred`;
- `unavailable` only as coverage/diagnostic state;
- session/process/thread ownership;
- source-model version handoff;
- trace-gap synthetic-record invariants;
- separate protocol and presentation contracts;
- bounded queues, history, snapshots and values;
- target-side redaction;
- fail-open instrumentation behavior;
- no source-file rewriting;
- no second Inspector session by default.

## 4. Supported implementation lane

| Area | Approved baseline |
|---|---|
| Platform | Windows x64 |
| Editor | VS Code Desktop |
| Launch | direct Node launch |
| Node | Node `26.13.1` first |
| Module mode | CJS first; ESM separately gated |
| Source output | compiled JavaScript with external maps |
| Process | one target process |
| Thread | main thread |
| Capture | overview/argument capture only |
| Mutation/deep capture | disabled until evidence closes the FSP-010 cliff |
| Transport | local named pipe candidate |
| Static analysis | compiler-neutral TypeScript 5.9/6 adapter |
| UI | React shell behind benchmark-driven renderer abstraction |

Node `24.13.1`, `22.21.1`, macOS/Linux, attach, npm/pnpm/yarn, workers, fork/cluster, bundlers and broad ESM are not production baselines.

## 5. Approved technology baseline

Approved directions:

- TypeScript for extension/domain code;
- VS Code Extension API;
- existing js-debug;
- VS Code DebugAdapterTracker and DebugSession APIs;
- compiler-neutral static-analysis adapter;
- separate runtime and webview contracts;
- session-scoped local IPC;
- bounded Trace Store;
- UI-independent Graph Engine;
- React TypeScript webview shell;
- versioned, schema-validated presentation messages.

Not approved:

- TypeScript 7.1 beta as a production dependency;
- a second Inspector session;
- TCP remote telemetry;
- hosted trace storage;
- remote source upload;
- a mutation/deep capture default;
- worker/child capture;
- bundler-specific loaders.

No third-party dependency may be added merely because a spike used it. Every dependency requires a manifest change, purpose, license/security review and verification plan.

## 6. Required module boundaries

Future implementation modules must separate:

- `extension/` activation, commands and views;
- `debug/` DAP/session integration;
- `analysis/` compiler adapter/source model;
- `instrumentation/` bootstrap, load-hook adapter and trace SDK;
- `transport/` local IPC;
- `events/` schema, validation and normalization;
- `correlation/` source/runtime correlation;
- `graph/` graph domain and replay projection;
- `storage/` bounded trace history;
- `presentation/` webview-safe presentation contracts;
- `webview/` React UI and renderer adapter;
- `shared/` versioned host-independent contracts;
- `test/` unit/integration/fixture/property/performance tests.

The module names may vary only if the steering boundaries remain explicit.

## 7. Test baseline

No root test command exists yet. A future root implementation package must expose the smallest useful quality gates:

```text
npm run lint
npm run typecheck
npm test
npm run test:unit
npm run test:integration
npm run test:fixtures
npm run build
npm run package
```

Additional required checks:

- VS Code extension-host test;
- js-debug breakpoint/step/pause/continue/termination fixture;
- runtime event expected-trace test;
- source-map map test;
- IPC authentication/schema/overload test;
- replay determinism property test;
- trace-gap invariant test;
- redaction/privacy test;
- cleanup test;
- performance regression test after thresholds are approved.

No feature may be marked complete from unit tests alone.

## 8. Quality and security gates

Before merge or feature completion:

- formatting and lint pass;
- typecheck pass;
- relevant unit/integration tests pass;
- runtime fixture output and side effects match baseline;
- js-debug controls remain usable;
- no raw runtime values enter logs or webview messages;
- no source file mutation;
- queues and history remain bounded;
- cleanup removes temporary resources;
- dependency changes pass license/security review;
- requirements traceability is updated;
- accepted ADRs are not silently changed.

## 9. Git and release baseline

- Repository: `alain-loui/ts-visual-debugger`;
- Git identity: `alain-loui` / `alain.loui.36@gmail.com`;
- Feature branches: `feature/<module-or-feature>`;
- Spike branches: `spike/<fsp-name>`;
- Documentation baseline branches: `docs/<topic>` or `baseline/<topic>`;
- Commits must describe the verified change;
- Add the required Copilot co-author trailer to commits created by Copilot;
- Do not amend existing commits;
- Do not push until remote permissions/configuration and owner intent allow it;
- No secrets or private trace files may be committed.

## 10. Release strategy

The initial package must remain a VSIX-based VS Code extension.

Before release-candidate work:

- a supported environment matrix must exist;
- real combined js-debug/instrumentation evidence must pass;
- mutation/deep capture thresholds must be approved;
- transport integration and cleanup must pass;
- real webview/browser/accessibility evidence must pass;
- Trace Store/Graph replay must pass;
- Node 24/22, ESM, worker/child and cross-platform support must be separately decided.

Marketplace publication remains future work.

## 11. Unresolved implementation blockers

The baseline must not hide:

- real combined js-debug plus instrumentation;
- real named-pipe under target SDK;
- Node 24/22 debugger/source-map parity;
- ESM debugger/source-map parity;
- worker/fork/cluster ownership;
- real browser/webview/accessibility benchmark;
- real Trace Store/Graph replay;
- long-run memory/cleanup;
- final release thresholds.

## 12. Baseline acceptance

This baseline is accepted only as:

- a repository and engineering baseline;
- a supported narrow implementation scope;
- a gate for future feature specifications.

It does **not** authorize production feature implementation.
