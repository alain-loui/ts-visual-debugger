# FSP-004 Report — Runtime Event Capture

- **Experiment:** FSP-004
- **Branch:** `spike/fsp-004-runtime-event-capture`
- **Authorization:** explicit owner authorization to execute FSP-004
- **Run timestamp:** `2026-12-05T09:17:14.343Z`
- **Overall verdict:** **PASS within tested scope**

## 1. Environment

| Component | Exact observed |
|---|---|
| OS | Windows `win32 10.0.26100 x64` |
| Architecture | x64 |
| VS Code | `1.149.0` |
| TypeScript | `5.9.3` |
| Node 26 | `v26.13.1` |
| Node 24 | `v24.13.1` |
| Node 22 experimental | `v22.21.1` |

Machine-readable evidence:

- `spike/fsp-004/results/comparison.json`
- `spike/fsp-004/results/debugger-comparison.json`

## 2. Commands executed

```powershell
npm install
npm run build
npm test
npm run test:debugger
```

## 3. Per-Node verdict

| Node | Verdict | Evidence |
|---|---|---|
| `v26.13.1` | **PASS for the tested event-capture lane** | CJS/ESM output unchanged; function lifecycle, call bindings, recursion, exception, mutation, ordering, process ownership and privacy passed |
| `v24.13.1` | **PASS for the tested event-capture lane** | CJS/ESM output unchanged and the event-capture acceptance matrix passed |
| `v22.21.1` | **PASS for the experimental event-capture lane** | CJS/ESM output unchanged and the event-capture acceptance matrix passed |

Debugger verdict:

- baseline and hooked CJS js-debug sessions passed on Node `26.13.1`;
- both mapped to original TypeScript source and preserved stack/scopes/stepping/pause/continue behavior;
- Node `24`/`22` debugger controls remain untested.

## 4. Acceptance matrix

| Criterion | Result | Evidence |
|---|---|---|
| Invocation lifecycle | PASS | balanced function-enter/function-exit records |
| Call relationships | PASS | argument-bind and call-occurrence records |
| Exception behavior | PASS | exception plus paired function-exit/threw |
| Object observations | PASS | bounded object snapshots and object IDs |
| Mutation observations | PASS | instrumented property assignment events |
| Event sequencing | PASS | monotonic per-process sequence numbers |
| Recursion | PASS | four factorial invocations with distinct invocations/call occurrences |
| Process/thread identity | PASS | main-thread and process-instance token evidence |
| Privacy | PASS | password/secret values redacted in mutation and object snapshots |
| Trace gap append-only behavior | PASS | trace-gap plus gap-corrected record, no fabricated application event |
| CJS/ESM behavior | PASS | baseline/hooked output matched on 22/24/26 |
| js-debug compatibility | PASS on Node 26 CJS | baseline/hooked breakpoint, stack, scopes, stepping, pause, continue |

## 5. Confirmed capabilities

- TypeScript AST transformation of compiled JavaScript in memory.
- Function entry, exit, argument binding and return event creation.
- Distinct invocation IDs and call-occurrence IDs.
- Recursion and repeated call-expression identities.
- Exception pairing.
- Object snapshots with stable object IDs for live fixture objects.
- Property-mutation events.
- Sensitive key redaction.
- Monotonic per-process sequence numbers.
- Synthetic trace-gap append and gap-correction records.
- CJS `--require` and ESM `--import` execution on Node 22/24/26.
- Baseline/hooked CJS js-debug controls on Node 26.

## 6. Partial results

- FSP-004 does not implement a network or IPC transport.
- Async context, promise lifecycle and cancellation are not experimentally captured.
- Variable initialize/write events were not implemented.
- The syntax subset is intentionally limited to direct function declarations and direct calls.
- Source locations are marked `generated-only`; source-map composition remains FSP-005.
- js-debug controls are verified only on Node `26.13.1` CJS.
- Performance and throughput budgets are not claimed; FSP-010 remains necessary.

## 7. Unsupported or unresolved behavior

- Dynamic dispatch;
- spread/default/destructuring parameter bindings;
- custom thenables;
- callback APIs with context loss;
- worker/cross-process causal edges;
- getter/proxy invocation;
- closure-captured reads;
- alias lineage beyond shared object identity;
- universal Promise lifecycle;
- source-map-to-original-TS mapping.

Unsupported cases are represented as limitations or coverage gaps, not inferred relationships.

## 8. Failures

- No experiment failure remains in the final matrix.
- Earlier harness failures were corrected:
  - Windows ESM entry was corrected to a relative entry path;
  - the CJS extension filter was corrected;
  - password/secret mutation snapshots were redacted;
  - process ownership and gap assertions were corrected.

## 9. Untested scenarios

- macOS/Linux;
- js-debug attach mode;
- npm/pnpm/yarn launchers;
- Node 24/22 js-debug control lanes;
- high-volume transport/backpressure;
- full async/callback/promise semantics;
- worker, cluster and child-process capture;
- source-map composition;
- final production Trace Store/Graph Engine replay;
- multi-session and cross-process ordering.

## 10. Engineering decision

FSP-004 is **PASS within the tested direct-call, CJS/ESM, main-thread, in-memory event lane**.

The first runtime event system should preserve the existing contract dimensions and implement only the verified event subset. Async, mutation, source identity and transport expansion remain gated by later feasibility experiments.

FSP-004 must not be mistaken for a production runtime event implementation.
