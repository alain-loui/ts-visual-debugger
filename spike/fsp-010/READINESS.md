# FSP-010 Readiness Assessment

- **Assessment date:** 2026-12-05
- **Experiment:** FSP-010 — Instrumentation Overhead and Stability
- **Status:** **READINESS PREPARED; EXECUTION NOT STARTED**
- **Source basis:** FSP-001 through FSP-009 evidence and reports

## 1. Executive conclusion

FSP-010 can be measured as a repeatable four-lane benchmark:

1. normal execution;
2. ordinary js-debug;
3. instrumentation enabled;
4. instrumentation plus visualization.

No release threshold should be invented until measured results exist.

The benchmark must report measured overhead and cliffs, not convert a successful run into an assumed pass.

## 2. Baseline environment

The initial machine baseline is:

| Component | Exact observed |
|---|---|
| OS | Windows `win32 10.0.26100 x64` |
| Architecture | x64 |
| CPU | Intel Core i5-7300U @ 2.60 GHz, 4 logical processors |
| Physical memory | `16981909504` bytes |
| Node | `v26.13.1` |
| VS Code | `1.149.0` |
| VS Code commit | `fd90a6deb021003d28f232fd2199a70348aa3d28` |

Node 24/22 and additional hardware matrices remain untested.

## 3. Benchmark lanes

### Lane 1: Normal execution

Run the fixture without the preload, DAP tracker, or visualization.

Record:

- startup time;
- wall runtime;
- CPU;
- peak/steady RSS;
- heap used;
- output/side-effect assertions.

### Lane 2: Ordinary js-debug

Run the fixture under ordinary VS Code js-debug.

Record:

- launch/attach lifecycle;
- breakpoint/step/pause/continue/termination;
- startup time;
- runtime;
- debugger memory overhead.

### Lane 3: Instrumentation enabled

Run the fixture with module hooks and runtime event generation.

Start with function entry/exit and argument/return capture only. Object mutation and variable capture are separate passes.

Record:

- event count;
- event rate;
- target memory;
- CPU;
- output/side effects;
- dropped events/gaps;
- source-map behavior.

### Lane 4: Instrumentation plus visualization

Run the host/transport/presentation chain if executable components are available.

Record:

- transport latency;
- queue depth;
- host memory;
- webview/renderer memory;
- graph/update latency;
- trace-storage growth;
- presentation patch size;
- cleanup.

No lane may claim zero overhead merely because output matches.

## 4. Capture levels

Benchmarks should use existing architecture levels:

| Level | Capture scope |
|---|---|
| Session overview | function entry/exit and call relationships |
| Argument/return | argument/return snapshots |
| Mutation | object/property mutations |
| Deep diagnostic | selected branches, variables or bounded values |

Every pass must report event volume and capture completeness.

## 5. Workload fixtures

The readiness plan proposes:

- 1,000 synchronous calls;
- 100,000 synchronous calls;
- 1 million synchronous calls;
- 1,000 recursive calls;
- 10,000 Promise chains;
- 10,000 timer callbacks;
- 1,000 object mutations;
- 100,000 object mutations;
- 1,000 async continuations;
- burst event generation;
- long-running 10-minute session;
- trace drop and reconnect scenario;
- excluded/dependency-only workload.

All fixtures must have deterministic expected output and side effects.

## 6. Workload scales

Use repeatable scale tiers:

| Tier | Events | Graph | Intended use |
|---|---:|---:|---|
| smoke | 1K | 50 nodes | correctness |
| medium | 100K | 1K nodes | supported developer workload |
| stress | 1M | 5K nodes | cliff detection |
| burst | 100K in 1 s | bounded queue | backpressure |
| long-run | 10 min | bounded retention | leak detection |

No tier is a pass/fail threshold before measurement.

## 7. Metrics

### Startup

- bootstrap load time;
- module-hook registration time;
- source model handoff time;
- first application instruction delay;
- debug startup delta.

### Execution

- wall-clock runtime;
- CPU time;
- user/system CPU;
- event creation/serialization time;
- instrumented/uninstrumented call ratio.

### Memory

- baseline RSS;
- target-process RSS/heap delta;
- host RSS/heap delta;
- webview heap estimate;
- queue bytes;
- retained trace bytes;
- checkpoint bytes;
- memory growth slope.

### Transport

- frame latency median/P95/P99;
- event throughput;
- queue depth;
- dropped events;
- reconnect recovery;
- trace-gap count.

### Storage and rendering

- event count;
- Trace Store bytes;
- checkpoint count;
- replay rebuild time;
- graph update latency;
- renderer frame latency;
- DOM/Canvas memory estimate.

### Cleanup

- session stop time;
- endpoint removal;
- temp file removal;
- pending queue drain;
- target/host memory after cleanup.

## 8. Measurement method

Each lane should run:

- at least 5 warm-up runs;
- at least 20 measured runs;
- OS process priority kept equal;
- VS Code state reset;
- antivirus/network activity reported;
- CPU frequency state recorded;
- Node patch version exact;
- TypeScript patch exact;
- fixture source hash exact;
- command line exact.

The harness should report median, P95 and P99 for time-sensitive metrics.

## 9. Threshold development

Thresholds must be computed from project requirements and measured distributions.

Examples of candidate threshold families:

- startup delta in milliseconds;
- execution overhead percentage;
- peak queue frames/bytes;
- memory slope over time;
- dropped-event percentage;
- P95 frame latency;
- cleanup completion time.

No threshold is to be declared acceptable until:

- multiple repeats are stable;
- baseline and ordinary js-debug are measured;
- instrumentation side effects are unchanged;
- at least one performance cliff is identified;
- excluded workloads are explicit.

## 10. Performance cliffs

Test for cliffs caused by:

- function-entry frequency;
- value-snapshot depth;
- circular/deep object graphs;
- repeated mutations;
- large string values;
- event queue saturation;
- trace-storage growth;
- replay rebuild;
- dense graph updates;
- dropped transport;
- worker/fork inheritance.

Each cliff must result in:

- a bounded capture policy;
- an excluded workload;
- or a lower capture level.

## 11. js-debug comparison

FSP-010 must verify ordinary js-debug and instrumentation-enabled debugging:

- breakpoint hit;
- stack trace;
- scopes;
- variable inspection;
- step-in;
- step-over;
- pause;
- continue;
- termination;
- no mutation of DAP traffic.

Ordinary js-debug and instrumented execution may have a timing delta, but application behavior and control operations must remain usable.

## 12. Output and side-effect preservation

For every workload:

- stdout/stderr exact or normalized comparison;
- exit code;
- file writes;
- network side effects;
- timer/promise behavior;
- exceptions;
- shared process state;
- cleanup artifacts.

The harness must fail if output or side effects differ outside documented diagnostic conditions.

## 13. Proposed harness

Create `spike/fsp-010/` with:

- baseline fixture;
- ordinary js-debug suite;
- instrumentation capture levels;
- synthetic event burst;
- named-pipe or test transport;
- trace-store growth probe;
- renderer benchmark link;
- process/CPU/memory sampler;
- machine-readable results;
- report generator.

No production instrumentation or UI implementation is authorized.

## 14. Acceptance criteria

FSP-010 execution may pass only if:

- hardware/OS/Node/VS Code/fixture versions are exact;
- baseline, js-debug, instrumentation and visualization lanes are repeatable;
- startup/execution/memory/event/transport/storage/renderer metrics are recorded;
- behavior matches baseline;
- no memory usage grows unbounded;
- dropped events produce trace gaps;
- cleanup removes resources;
- performance cliffs are documented;
- thresholds are derived from repeated measurements and project requirements;
- excluded workloads are explicit;
- ordinary js-debug remains usable.

No threshold invented solely to force PASS is allowed.

## 15. Risks

| Risk | Mitigation |
|---|---|
| Synthetic benchmark not representative | multiple workload tiers and real fixture patterns |
| Background machine noise | repeated runs and median/P95/P99 |
| Memory sample aliases | multiple process and heap measures |
| CPU saturation | per-run CPU time and queue events |
| Debugger startup dominates | report startup separately |
| Visualization hides instrumentation cost | separate lanes |
| Threshold gaming | derive thresholds before release review |
| Leak mistaken for steady growth | long-run slope and cleanup measurement |
| Dropped events alter app behavior | fail-open and gap diagnostics |

## 16. Recommended execution order

1. Smoke benchmark baseline.
2. Ordinary js-debug baseline.
3. Function-level instrumentation.
4. Argument/return capture.
5. Mutation capture.
6. Deep capture.
7. Transport burst.
8. Trace-storage growth.
9. Synthetic renderer load.
10. Long-running leak and cleanup.
11. Node 24/22 comparison when the narrow lane is proven.

## 17. Stop point

FSP-010 readiness is complete. Execution requires explicit owner authorization.
