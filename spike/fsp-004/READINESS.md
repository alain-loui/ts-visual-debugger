# FSP-004 Readiness Assessment

- **Assessment date:** 2026-12-04
- **Experiment:** FSP-004 — Runtime Event Capture
- **Status:** **READY FOR OWNER REVIEW; EXPERIMENT NOT AUTHORIZED**
- **Source basis:** Documents `18`, `19`, `20`, ADR-018 through ADR-024, FSP-003 report and FSP-003 machine evidence

## 1. Executive conclusion

FSP-004 is technically ready to be designed as a narrow, in-memory AST/transform experiment.

The proposed first implementation should capture only:

- `function-enter`
- `function-exit`
- `argument-bind`
- `return-value`

It must not add variable writes, object mutation, exceptions or async lifecycle events until separate semantics tests exist. The runtime contract already defines the identities and diagnostics required for a defensible first pass.

FSP-003 established a suitable loading prerequisite for Node `26.13.1`, `24.13.1`, and `22.21.1` only at the CLI/harness level. Hooked js-debug preservation was verified on Node `26.13.1`; the broader Node 24/22 debugger lanes and process isolation remain partial.

## 2. Event creation and sequencing

The Runtime SDK should mint:

- a monotonic per-process `sequence`;
- a per-session/process `eventId`;
- a per-execution `invocationId`;
- a per-call-expression `callOccurrenceId`;
- version-qualified source entities supplied by the planner.

Sequence numbers are the execution-ordering authority. Timestamps are diagnostic only and must never determine parent/child linkage.

The minimum pairing invariant is:

1. `function-enter` first;
2. argument bindings and/or nested calls while the invocation is active;
3. `return-value` followed by `function-exit`, or `function-exit` alone for a thrown completion;
4. no synthetic exit may be invented for an unobserved terminal event.

Paired fixture expectations must cover normal return, recursion, exception, generator/async completion, `this`, and default/rest parameter cases.

## 3. Stable identity generation

FSP-004 can use the existing contract but must verify:

- invocation IDs remain unique under recursion;
- repeated executions of one call expression receive distinct call occurrences;
- argument and parameter bindings use the same call occurrence only when linkage is demonstrable;
- source IDs remain version-qualified;
- process ownership uses the launcher-issued instance token rather than the OS PID;
- thread IDs remain independent and never imply cross-thread causality.

The instrumentation planner, not the runtime SDK, owns source-model-version and source-entity binding.

## 4. Invocation and call-occurrence identity

The first fixture should use a constrained syntax subset:

- direct calls;
- primitive arguments;
- object arguments with bounded snapshots;
- multiple arguments;
- nested direct calls;
- recursion;
- returns;
- thrown exceptions.

Supported:

- direct callee calls;
- argument index bindings;
- known caller invocation;
- known call expression.

Unsupported or unresolved:

- dynamic dispatch;
- spread arguments;
- destructuring parameter bindings;
- native/uninstrumented dependencies;
- closure-captured values;
- indirect callback calls;
- calls where callee source location cannot be resolved.

Unsupported patterns receive a coverage/diagnostic notice or unknown correlation. They must not receive guessed relationships.

## 5. Process and thread ownership

The first experiment is restricted to one main thread and one process. FSP-003 showed that:

- `spawn` did not inherit the tested `--require`;
- `fork` and `cluster` inherited preload arguments;
- worker threads exposed preload state and require explicit ownership scoping.

FSP-004 must reject or disable capture outside the claimed target process/thread. A child or worker must not emit events under the main process instance token.

## 6. Event ordering and asynchronous boundaries

The minimum FSP-004 fixture should include only sequencing that is directly supported by the existing call stack.

Excluded from first-pass causality claims:

- custom thenables;
- callback APIs with context loss;
- worker continuations;
- cross-process timing;
- timers as evidence of parentage.

Async functions may be included only to verify event return/completion behavior and to surface unknown context. Parent correlation must use propagated context or direct call instrumentation, never timestamp adjacency.

## 7. Missing, delayed and incomplete events

FSP-004 must retain the following distinctions:

- observed event with unknown parent remains observed;
- partial snapshot remains observed with partial completeness;
- trace gap never creates an execution occurrence;
- unavailable is a diagnostic/coverage state, never relationship evidence;
- static relationships remain static;
- inferred relationships must be visibly marked and cannot be upgraded to observed.

Fixture failures must emit coverage or diagnostics rather than synthetic function/transfer events.

## 8. Exception behavior

The first pass should verify pairing:

- normal return: enter, return, exit/returned;
- thrown exception: enter, exception, exit/threw;
- propagated exception: callee throw and caller catch/propagation as documented by instrumented sites;
- no duplicate exit for one completion.

Exception messages and values must remain bounded and redacted under the runtime contract.

## 9. Object identity and mutation

FSP-004 may test object identity only in argument/return snapshots. Full mutation capture is deferred.

The experiment should verify:

- primitive values do not create data lineage;
- live objects receive stable `objectId` values;
- the same live object re-observed receives the same ID;
- a GC-retired ID is not reassigned;
- cycles terminate under bounded serialization;
- getters/proxies do not execute application code.

Object mutation is not part of the first event taxonomy pass.

## 10. Memory, privacy and overhead

FSP-004 requires bounded test policies:

- maximum snapshot depth;
- maximum properties per snapshot;
- maximum bytes per snapshot;
- maximum event batch size;
- maximum queue size;
- minimum accounting fields.

No runtime budget may be invented as a production default before FSP-010 evidence. The readiness phase requires that the fixture record intended budgets and any exceeded budgets as diagnostics.

Runtime values must be summarized/redacted before transport. Raw object references and arbitrary executable source strings must not cross the target/host boundary.

## 11. Instrumentation failure behavior

The transform must be fail-open:

- unsupported syntax is skipped with a coverage notice;
- transformation exceptions leave original source behavior unchanged;
- invalid generated output falls back to original source;
- an SDK emission failure must not terminate the application;
- no captured event may claim a relationship that the transformation could not prove.

Ordinary js-debug behavior is not allowed to be judged by output alone. FSP-004 must include debugger observations for the supported fixture.

## 12. Proposed fixture matrix

| Fixture | Required coverage |
|---|---|
| direct calls | enter/exit, argument, return |
| primitive parameters | primitive snapshots and parameter binding |
| object parameters | bounded object snapshot and shared objectId |
| nested calls | callOccurrence and parent invocation |
| recursion | distinct invocation IDs and call occurrences |
| loop calls | repeated call-expression occurrences |
| normal return | terminal exit pairing |
| thrown exception | exception plus terminal exit pairing |
| async/await | completion behavior; unknown context where unsupported |
| timer callback | no guessed parent correlation |
| custom thenable | unknown async correlation |
| native dependency call | missing callee invocation, explicit coverage |
| dynamic/indirect call | unknown callee/coverage notice |
| spread argument | unsupported binding, coverage notice |
| circular/deep object | bounded snapshot accounting |
| proxy/getter | opaque value and no getter execution |
| source-model edit | original version retained and explicit re-resolution |

## 13. Proposed acceptance criteria

FSP-004 may pass only if:

- exact expected event sequences match fixture expectations;
- baseline and instrumented application output/side effects match;
- every invocation is paired or reported as incomplete;
- unsupported syntax creates coverage, not guessed events;
- call occurrences are unique under repeated and recursive calls;
- unknown parents remain unknown;
- source IDs resolve against the event's source-model version;
- object IDs remain stable and never reassigned;
- exception paths produce matching completion records;
- bounded snapshots never execute getters or cycle indefinitely;
- transport/SDK failures do not terminate or change application behavior;
- ordinary js-debug controls remain usable.

No overhead threshold is invented before FSP-010; FSP-004 records correctness and boundedness evidence only.

## 14. Risks and dependencies

| Risk | Impact | Dependency / mitigation |
|---|---|---|
| AST transformation changes `this`, return or exception semantics | High | Baseline fixture, semantic diff, fail-open fallback |
| Call expression syntax exceeds supported subset | High | Closed subset and coverage notices |
| Source-map composition adds location shifts | High | FSP-005 |
| Async context loss becomes false causality | High | unknown context and no timestamp inference |
| Object snapshots execute getters or proxies | High | safe descriptors/opaque handling |
| Memory or event volume grows unbounded | High | queues, batch, value, depth/property/byte limits |
| js-debug interactions alter breakpoints or stepping | High | FSP-001/003 debugger evidence plus FSP-004 lane |
| Worker/fork/cluster preload inheritance | High | process ownership token and ownership tests |
| Source model and event identities drift | High | version-qualified handoff |
| Snapshot data contains sensitive values | High | target-side redaction and minimal retention |

## 15. Required harness changes

The future FSP-004 harness should:

- be isolated under `spike/fsp-004/`;
- include CJS and ESM fixtures separately;
- compile TypeScript with external source maps;
- use the FSP-003 hook as the in-memory loader only;
- add a disposable AST or compiler transformation adapter;
- emit only the first four event kinds;
- include expected event sequences and source IDs;
- include baseline-versus-instrumented output checks;
- include js-debug breakpoint/stack/step/pause/continue checks;
- include bounded snapshot adversarial cases;
- write machine-readable results and a comprehensive report.

FSP-004 must not modify accepted architecture contracts or add a second Inspector session.

## 16. Recommended test order

1. Direct CJS function enter/exit and return on Node `26.13.1`.
2. Repeated calls and recursion.
3. Argument/parameter bindings.
4. Exception normal and propagation.
5. Object snapshots and identity.
6. ESM equivalent of direct calls.
7. Async direct continuation and unknown-context cases.
8. js-debug baseline-versus-instrumented controls.
9. Repeat the narrow lane on Node `24.13.1`, then `22.21.1`.

No Node `24`/`22` result should expand support without an executable js-debug comparison.

## 17. Stop point

FSP-004 remains unexecuted. The next required action is explicit owner review of this readiness assessment and authorization to execute FSP-004.
