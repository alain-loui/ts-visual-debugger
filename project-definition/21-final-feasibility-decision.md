# 21 — Final Feasibility Decision

- **Decision date:** 2026-12-05
- **Status:** **CONDITIONALLY FEASIBLE; NOT IMPLEMENTATION-READY**
- **Scope:** Evidence through FSP-001 to FSP-010
- **Decision owner:** Awaiting explicit owner review

## 1. Executive decision

The proposed system is **technically feasible** as a VS Code debugger companion, but it is **not ready for unrestricted production implementation**.

Proceeding is authorized only to the narrowest implementation planning baseline, not to production code or feature implementation:

- Windows-first;
- VS Code Desktop;
- direct Node launch;
- compiled JavaScript with source maps;
- CommonJS and ESM separately scoped;
- Node `26.13.1` as the only debugger-proven runtime lane;
- overview/argument capture before deep/mutation capture;
- mutation/deep capture disabled or explicitly bounded until real integration evidence passes.

No claim of universal Node support, process isolation, ESM debugger parity, browser/webview rendering, or production overhead is approved.

## 2. FSP decision matrix

| FSP | Area | Verdict | Basis |
|---|---|---|---|
| FSP-001 | DAP and js-debug observation | PASS | Tracker observed js-debug without mutating DAP |
| FSP-002 | Launch bootstrap | PASS within scope; process isolation PARTIAL | Direct Node launch preserved behavior; spawnSync isolated, fork/cluster/workers unverified |
| FSP-003 | Module hooks | PARTIAL PASS | CJS/ESM hooks passed; CJS js-debug passed on Node 26, worker/child isolation partial |
| FSP-004 | Runtime event capture | PASS within scope | Direct-call CJS/ESM event capture passed on Node 22/24/26; Node 26 js-debug passed |
| FSP-005 | Source maps | PASS within CJS lane | External/inline CJS js-debug passed on Node 26; ESM and broader build lanes remain untested |
| FSP-006 | Async correlation | PASS within main-thread lane | Promise/timer/Emitter/microtask/cancellation evidence passed on Node 22/24/26 |
| FSP-007 | Secure transport | PASS within Windows named-pipe lane | Authentication, validation, bounded queue, reconnect and cleanup passed on Node 26 |
| FSP-008 | Compiler API | PASS within TS5.9/6 lane | Static source models, aliases, project references, diagnostics and supersession passed |
| FSP-009 | Graph renderer | PASS within synthetic lane | SVG/Canvas/Hybrid benchmark and evidence semantics passed; real webview remains untested |
| FSP-010 | Overhead/stability | PARTIAL PASS | Synthetic benchmark showed mutation/deep cliffs; real js-debug, transport integration and thresholds remain untested |

## 3. Architecture exit condition

The architecture may be implementation-ready only after the following blockers are closed:

1. Real combined js-debug plus instrumentation benchmark on Node `26.13.1`.
2. Real named-pipe transport under instrumentation, including throughput, gap and disconnect behavior.
3. Node 24/22 debugger and source-map verification.
4. ESM js-debug/source-map verification.
5. Worker/fork/cluster ownership policy and tested scoping.
6. Production thresholds derived from repeated real workload results.
7. Real browser/webview/React measurement and accessibility audit.
8. Real Trace Store/Graph Engine replay and checkpoint verification.
9. Long-running memory and cleanup test.

Until these are closed, no full implementation authorization is recommended.

## 4. Partial and failed consequence analysis

### FSP-002/003 process isolation

- Consequence: bootstrap propagation cannot be generalized to workers/children.
- Architecture revision: no redesign; add explicit process/thread ownership and fail closed/disabled for unrelated targets.
- Supported scope: direct main thread/one target process.
- Additional experiment: focused worker/fork/cluster/js-debug child-process integration.

### FSP-003 Node 24/22 debugger lane

- Consequence: hook availability does not prove debugger preservation.
- Architecture revision: narrow supported Node lane.
- Supported scope: Node 26 CJS debugger behavior; Node 22/24 remain loader/CLI experimental until debugger-tested.
- Additional experiment: repeat FSP-003 debugger controls on Node 24/22.

### FSP-005 CJS-only js-debug

- Consequence: original-source ESM behavior remains unproved.
- Architecture revision: no architecture change; gate ESM feature scope.
- Supported scope: external/inline CJS source maps on Node 26.
- Additional experiment: ESM breakpoint/stack/stepping/source-map composition.

### FSP-010 synthetic cliffs

- Consequence: mutation/deep capture may be impractical at stress scale.
- Architecture revision: capture levels remain separate; default to overview/argument only.
- Supported scope: low/medium overview/argument capture, mutation/deep explicitly opt-in.
- Additional experiment: real combined instrumentation, transport and renderer benchmark.

### FSP-009 synthetic renderer

- Consequence: deterministic renderer evidence is not browser proof.
- Architecture revision: keep renderer behind a presentation adapter.
- Supported scope: a benchmark-selected candidate only, not a final release claim.
- Additional experiment: real React/webview/Canvas/DOM browser benchmark.

## 5. Supported initial scope recommendation

| Area | Recommended implementation scope |
|---|---|
| VS Code | Desktop, local workspace |
| Debugger | direct Node launch using js-debug |
| Node | Node 26.13.1 first; Node 24/22 unapproved until debugger-tested |
| Module mode | CJS and ESM implemented separately; ESM debugger gate pending |
| Source map | external/inline CJS verified only |
| Process/thread | one target process/main thread |
| Workers/children | out of scope |
| Capture | overview/argument first; mutation/deep opt-in only |
| Transport | local Windows named pipe candidate |
| Compiler | TypeScript 5.9 and 6 compatibility adapters |
| UI | React shell with benchmark-driven renderer abstraction |

## 6. Implementation authorization

**Recommended authorization:** **NO production implementation authorization** at this time.

**Permitted next phase:** Prompt 18 — Establish the Production Implementation Baseline — may be authorized to create a narrow implementation baseline and feature-plan gates, but only if the owner separately approves the transition. No production code is authorized by this report.

**Required before production code:**

- owner acceptance of this narrow scope;
- closure of FSP-010 real integration blockers;
- performance thresholds approved from repeated evidence;
- additional platform matrix work;
- feature specifications and module acceptance tests.
