# FSP-006 Readiness Assessment

- **Assessment date:** 2026-12-04
- **Experiment:** FSP-006 — Asynchronous Execution and Correlation
- **Status:** **READY FOR OWNER REVIEW; EXPERIMENT NOT AUTHORIZED**
- **Source basis:** Documents `18`, `19`, `20`, ADR-018 through ADR-024, FSP-003 evidence and FSP-004/FSP-005 readiness assessments

## 1. Executive conclusion

FSP-006 is ready to be a bounded experiment of observable and absent async correlation.

The existing runtime model can represent:

- `asyncContextId`;
- `promiseId`;
- invocation ancestry;
- process/thread ownership;
- known or unknown async context;
- promise lifecycle at an observed instrumented site;
- unknown/incomplete correlation;
- trace gaps for proven capture discontinuity.

The experiment must not derive causality from wall-clock timestamps or temporal adjacency.

## 2. Supported identity distinctions

| Identity | Meaning | FSP-006 rule |
|---|---|---|
| `invocationId` | One executed function invocation | Create for each instrumented entry |
| `callOccurrenceId` | One executed call expression | Link a caller, call site, and known callee only |
| `asyncContextId` | A propagated/executing async context | Mint from SDK-observed context creation or transition |
| `promiseId` | A live Promise instance | Separate weak-registry namespace; never alias `objectId` |
| `processId` | Launcher-issued target process instance | Never infer from PID alone |
| `threadId` | Scoped execution thread | Never imply cross-thread ancestry |

Temporal ordering is separate from identity and causality.

## 3. Promise versus async context

A Promise identity and an async context identity represent different things:

- `promiseId` identifies a live Promise lifecycle instance;
- `asyncContextId` identifies propagated execution context;
- `promise-lifecycle.continuation` may occur in an observed async context;
- a Promise observed later receives `promiseId` with `creation-unobserved`;
- if the Promise or context cannot be observed reliably, mark the relevant field unknown.

The experiment must test Promise creation, fulfillment, rejection and continuation independently from the parent invocation.

## 4. Synchronous baseline

Before async cases, the fixture should prove:

- nested synchronous calls preserve a known caller;
- recursion yields distinct invocation IDs;
- repeated call expressions yield distinct call occurrences;
- unknown/uninstrumented callee calls do not create a guessed callee edge.

This baseline establishes that async correlation claims can be compared against a known synchronous ancestry.

## 5. Promises and async/await

Test cases:

- promise resolved by direct `await`;
- promise rejected and caught;
- promise rejected and propagated;
- chained `.then()` callbacks;
- nested `.then()` chains;
- `Promise.all`;
- `Promise.race`;
- concurrent async functions;
- continuation after a timer;
- continuation after an I/O callback;
- custom thenable.

Observable rules:

- continuation correlation is `known` only when propagation evidence exists;
- direct instrumented call-site linkage may establish invocation ancestry;
- Promise lifecycle may be observed separately from async context;
- custom thenables and context-loss paths use `asyncContext: unknown`;
- no promise relationship is fabricated from `Promise` timing or output similarity.

## 6. Timers

Timers should test:

- `setTimeout`;
- `setInterval`;
- repeated timers;
- timer callback nested calls;
- timer callback scheduled in one async context;
- timer callback invoking a second async chain.

A timer callback may receive context propagation if Node provides it. Context success may make correlation known; context loss or unsupported scheduling makes it unknown.

Timer adjacency must never create parent invocation evidence.

## 7. Event emitters and callbacks

Test standard callback APIs and `EventEmitter` patterns:

- callback passed directly;
- callback stored and invoked later;
- nested callback chain;
- emitter `.on()` listener;
- emitter `.once()` listener;
- emitter invoked after a source context ends;
- callback API that does not preserve context.

The result is known context only when captured propagation proves it.

## 8. Microtasks and task queues

The fixture should distinguish:

- Promise jobs;
- `queueMicrotask`;
- `process.nextTick`;
- I/O callback tasks;
- timer tasks;
- overlapping queued work.

The harness should verify event order within a process without claiming causality for every queue transition.

The runtime sequence may prove `A happened before B`; it does not prove `A caused B`.

## 9. Concurrent and nested async operations

The fixture should include concurrent operations with identical source call expressions:

- two invocations from one async function;
- two timers from separate scheduling operations;
- simultaneous Promise chains;
- nested async calls;
- concurrent exceptions;
- cancellation or abandoned work.

The fixture must verify that:

- invocation IDs are distinct;
- call occurrences are distinct;
- async context IDs are not shared unless propagation evidence supports sharing;
- a later event cannot be attached to whichever invocation is temporally nearest.

## 10. Error propagation

Test:

- async throw caught in caller;
- Promise rejection caught by `.catch`;
- Promise rejection handled by `await`;
- uncaught rejection;
- propagated rejection across chains;
- cancellation/rejection where no completion exists.

The `exception` and `promise-lifecycle.rejected` records remain separate unless a direct event pair proves their relationship.

## 11. Cancellation

Where supported, test:

- explicit AbortController cancellation;
- cancellation followed by catch/completion;
- abandonment before completion;
- cancellation racing with fulfillment.

Cancellation is a runtime observation only if an instrumented site observes it. Context loss or an uninstrumented abort path remains unknown rather than inferred.

## 12. Worker boundaries

Workers and child processes remain outside the initial FSP-006 supported lane.

The experiment should not execute cross-worker causality claims. It may verify that:

- each process/thread uses its own scope;
- cross-thread continuations remain unknown;
- no parent invocation crosses process/thread boundaries;
- independent sequences are not merged into one causal timeline.

FSP-003's worker/fork/cluster partial isolation result means FSP-006 must reject cross-process propagation until ownership is proven.

## 13. Missing context and coverage

The result for unsupported context must be explicit:

- `asyncContext: unknown`;
- `promiseId: unknown` where no live instance can be identified;
- `parentInvocation: unknown` where propagation/call instrumentation cannot prove parentage;
- synthetic coverage/diagnostic records for instrumented failures;
- no trace-gap record for ordinary unsupported context.

Unknown is not evidence of a relationship and must not create a graph edge.

Correlation gaps should be diagnosed in four explicit ways:

1. `parentInvocation: unknown` — propagation or call evidence did not establish a parent;
2. `asyncContext: unknown` — no supported context was observed;
3. `promiseId: unknown` — no instrumented site established a live promise identity;
4. synthetic coverage/diagnostic records — SDK or harness behavior could not capture the intended observation.

A transport sequence hole is a trace-gap, not an async-correlation gap. It must not be used to infer an async parent or Promise relationship.

## 13.1 Relationship classification

| Relationship | Observed evidence | Inferred evidence | Cannot be established |
|---|---|---|---|
| Caller invocation | Instrumented call expression plus caller/callee entries | None in FSP-006 | Dynamic calls, uninstrumented callee, missing call-site data |
| Promise continuation | Observed live promise plus observed continuation in a known context | No causal inference is permitted | Custom thenable or context-loss continuation |
| Async parent | Successful direct propagation through `AsyncLocalStorage` or direct call instrumentation | Explicit, tested correlation rule only if approved later | Timer/callback context loss or timestamps alone |
| Promise phase | Observation at creation/continuation/fulfillment/rejection site | A later-observed live Promise may receive `creation-unobserved` | Universal Promise lifecycle without an instrumented site |
| Cross-worker/process relation | Independent process/thread identities only | None | Causality across process/thread boundaries |
| Exception propagation | Direct throw/catch/await/callback pairing | None in the first lane | Only timing or matching message/location |

`inferred` relationships must remain visually and semantically distinct in the graph contract. FSP-006 does not permit inferred async edges to be upgraded to observed.

## 13.2 Recommended implementation boundary

The implementation boundary for FSP-006 should be:

- use `AsyncLocalStorage` for supported async propagation;
- add `AsyncResource` only for an identified callback or integration case that cannot preserve context otherwise;
- mint `promiseId` in a dedicated WeakMap namespace;
- preserve process and thread scope in every context record;
- emit unknown context/correlation rather than a guessed parent;
- never derive causality from sequence adjacency or timestamps;
- emit synthetic coverage records for missing or unsupported observations;
- keep worker and child-process correlation outside the initial implementation lane.

This boundary preserves the runtime model and keeps unsupported async behavior visible instead of silently approximate.

## 14. Deterministic replay

FSP-006 must verify replay invariants:

- replay of a known prefix matches incremental graph building;
- unknown context remains unknown after replay;
- timestamps never alter replay ordering;
- sequence is the process-order authority;
- gap/correction records do not synthesize async edges;
- Promise and async identities survive in the Trace Store.

## 15. Fixture matrix

| Fixture | Observed | Unknown/unsupported |
|---|---|---|
| nested sync calls | known parent and call occurrences | dynamic callee |
| async/await | propagated context when proven | context-loss case |
| Promise `.then()` | promise lifecycle and continuation | unobserved creation |
| Promise rejection | lifecycle and exception where paired | causal relationship when only timing exists |
| `Promise.all` | observed child phases | aggregate causality outside direct evidence |
| `Promise.race` | observed winner/completion | loser causality |
| timer callback | known context if propagated | unknown scheduling context |
| EventEmitter | listener invocation if instrumented | unknown source emitter context |
| callback API | known/unknown context per mechanism | unsupported callback context |
| microtask/nextTick | process sequence | no fabricated parent |
| concurrent operations | distinct IDs | shared context where not proven |
| custom thenable | unknown async context | no parent guess |
| worker/child | independent scope | no cross-boundary edge |
| cancellation | observed abort/race | abandoned or unobserved work |

## 16. Proposed acceptance criteria

FSP-006 may pass only if:

- nested sync and supported async cases correlate only with direct evidence;
- `AsyncLocalStorage` propagation is observed correctly in supported boundaries;
- custom thenables and context-loss cases emit unknown context;
- Promise creation later than first observation is marked `creation-unobserved`;
- `promiseId` never aliases `objectId`;
- concurrent operations receive distinct invocation and call-occurrence identities;
- timestamps never cause correlation;
- worker/cross-process cases remain unknown or unsupported;
- missing context never creates a graph relationship;
- replay remains deterministic;
- exception/cancellation behavior is honest and paired where demonstrable.

No universal async causality claim is permitted.

## 17. Risks

| Risk | Consequence | Mitigation |
|---|---|---|
| AsyncLocalStorage context loss | False or missing parent | unknown context coverage |
| Timestamp correlation | Fabricated causality | sequence-only ordering and direct context evidence |
| Promise/object identity alias | Invalid lineage | dedicated WeakMap namespaces |
| Custom thenable behavior | Missing context | explicit unsupported marker |
| Concurrent operation ambiguity | Wrong parent | distinct contexts and invocation IDs |
| Queue ordering mistaken for causality | False edge | temporal versus causal separation |
| Cross-thread state reuse | Cross-session/process contamination | process/thread ownership checks |
| Uninstrumented callback | Unknown callee | coverage notice |
| Cancellation never completed | Unpaired lifecycle | diagnostic/incomplete completion state |

## 18. Recommended test order

1. Nested synchronous call control fixture.
2. Direct Promise/async/await fixture.
3. `.then()` and Promise chains.
4. `Promise.all` and `Promise.race`.
5. Timers and standard callbacks.
6. EventEmitter and custom thenables.
7. Microtasks and `nextTick`.
8. Concurrent operations and cancellation.
9. Context-loss and uninstrumented callback cases.
10. Worker/child boundary negative tests.
11. Replay and deterministic ordering checks.

Repeat only the supported main-thread lane on Node `26.13.1`, then Node `24.13.1` and `22.21.1` when explicit debugger/ownership evidence exists.

## 19. Stop point

FSP-006 remains unexecuted. The next required action is explicit owner review and authorization to execute FSP-006.

## 20. Completion checklist

Prompt 06 is complete only when the readiness package covers every required area:

- [x] Promises and async/await;
- [x] timers;
- [x] EventEmitter and callbacks;
- [x] microtasks and task queues;
- [x] nested and concurrent asynchronous calls;
- [x] error propagation;
- [x] cancellation;
- [x] worker boundaries;
- [x] temporal ordering versus causal evidence;
- [x] process/thread and invocation identity distinctions;
- [x] Promise identity versus async-context identity;
- [x] observed, inferred and unavailable/unknown relationship outcomes;
- [x] missing-context diagnosis and trace-gap distinction;
- [x] deterministic replay requirements;
- [x] fixture matrix;
- [x] acceptance criteria;
- [x] risks;
- [x] implementation boundary;
- [x] recommended test order;
- [x] no production implementation or FSP-006 execution.
