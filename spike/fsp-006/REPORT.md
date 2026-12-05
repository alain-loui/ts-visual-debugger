# FSP-006 Report — Asynchronous Execution and Correlation

- **Experiment:** FSP-006
- **Branch:** `spike/fsp-006-async-correlation`
- **Authorization:** explicit owner authorization
- **Run timestamp:** `2026-12-05T09:39:38.751Z`
- **Overall verdict:** **PASS within the tested main-thread async lane**

## 1. Environment

| Component | Exact observed |
|---|---|
| OS | Windows `win32 10.0.26100 x64` |
| Node 26 | `v26.13.1` |
| Node 24 | `v24.13.1` |
| Node 22 experimental | `v22.21.1` |

Evidence:

- `spike/fsp-006/results/comparison.json`
- `spike/fsp-006/results/node-v26-13-1.json`
- `spike/fsp-006/results/node-v24-13-1.json`
- `spike/fsp-006/results/node-v22-21-1.json`

## 2. Per-Node verdict

| Node | Verdict | Evidence |
|---|---|---|
| `v26.13.1` | PASS | 21 events, no sequence holes, replay deterministic, worker context unknown |
| `v24.13.1` | PASS | 21 events, no sequence holes, replay deterministic, worker context unknown |
| `v22.21.1` | PASS | 21 events, no sequence holes, replay deterministic, worker context unknown |

## 3. Acceptance matrix

| Criterion | Result |
|---|---|
| Promise creation/fulfillment/rejection | PASS |
| Async/await continuation | PASS |
| Timer context | PASS |
| EventEmitter callback context | PASS |
| Microtasks and `nextTick` | PASS |
| Concurrent Promise observations | PASS |
| Rejection and exception pairing | PASS |
| Cancellation/AbortController | PASS |
| Custom thenable unknown context | PASS |
| Worker cross-thread parent | PASS as unknown/no parent |
| Sequence ordering | PASS |
| Replay determinism | PASS |
| No timestamp causality | PASS |

## 4. Relationship evidence

Observed relationships:

- direct invocation context:
  nested async entry has a known parent invocation;
- Promise lifecycle:
  creation, fulfillment and rejection are observed for live Promise instances;
- timer and EventEmitter context:
  known where `AsyncLocalStorage` propagation preserved context;
- worker boundary:
  worker message observed, but cross-thread parent is explicitly false and context unknown.

Inferred relationships:

- no inferred edge was emitted in the harness.

Static relationships:

- none were emitted by this runtime experiment.

Cannot be established:

- custom thenable continuation causality;
- worker-to-main-thread parent invocation;
- universal Promise lineage.

## 5. Confirmed capabilities

- `AsyncLocalStorage` can preserve context through the supported Promise/timer/Emitter cases.
- A dedicated Promise lifecycle identity can be separated from async context.
- Custom thenables emit `promiseId: unknown` and `asyncContext: unknown`.
- Worker boundaries remain isolated and never receive a guessed parent.
- Cancellation produces an observed rejection/exception pair.
- Sequence ordering and replay prefix normalization are deterministic.
- Timestamps are absent from causality decisions.

## 6. Partial results

- `Promise.all`/`Promise.race` are represented as concurrent Promise observations, not a complete race/all semantic matrix.
- I/O callback APIs beyond timers and EventEmitter are not covered.
- Callback APIs without propagation are represented only by the custom thenable unknown case.
- Cross-process correlation is not tested.
- No js-debug comparison is included.

## 7. Untested scenarios

- macOS/Linux;
- child-process correlation;
- cluster correlation;
- real I/O callback provenance;
- custom callback API integration;
- `AsyncResource`;
- cancellation racing with fulfillment;
- transport-gap interaction;
- full replay projection through the Graph Engine.

## 8. Engineering decision

FSP-006 is **PASS within the tested in-process main-thread async lane**.

Supported Promise/timer/Emitter/microtask contexts can be correlated when direct evidence exists. Custom thenables and worker boundaries remain unknown and must not create graph edges.

FSP-006 does not prove universal async causality and must not be promoted into that claim.
