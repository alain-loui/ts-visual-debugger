# FSP-010 Report — Instrumentation Overhead and Stability

- **Experiment:** FSP-010
- **Branch:** `spike/fsp-010-overhead-stability`
- **Authorization:** explicit continuation authorization for Prompt 16
- **Run timestamp:** `2026-12-05T11:58:17.196Z`
- **Overall verdict:** **PARTIAL PASS**

## 1. Environment

| Component | Exact observed |
|---|---|
| OS | Windows `win32 10.0.26100 x64` |
| Architecture | x64 |
| CPU | Intel Core i5-7300U @ 2.60 GHz |
| Logical processors | 4 |
| Physical memory | 16981909504 bytes |
| Node | `v26.13.1` |
| VS Code | `1.149.0` |
| VS Code commit | `fd90a6deb021003d28f232fd2199a70348aa3d28` |

## 2. Benchmark lanes

The harness measured:

- normal capture;
- overview capture;
- argument/return capture;
- mutation capture;
- deep capture;
- Promise workload;
- 100K-event burst/queue workload;
- synthetic trace storage;
- synthetic renderer update workload.

Ordinary VS Code js-debug and real instrumentation-plus-visualization integration were not executable in this harness.

## 3. Stress results

At 1 million iterations:

| Lane | Median | P95 | P99 | Event count |
|---|---:|---:|---:|---:|
| Normal | 3.106 ms | 5.5598 ms | 5.5598 ms | 0 |
| Overview | 3.597 ms | 5.0069 ms | 5.0069 ms | 1,000,000 |
| Argument | 6.0683 ms | 10.2071 ms | 10.2071 ms | 1,000,000 |
| Mutation | 209.3148 ms | 372.3834 ms | 372.3834 ms | 2,000,000 |
| Deep | 190.3031 ms | 259.9915 ms | 259.9915 ms | 1,100,000 |

Relative to normal median:

- overview: `15.808%`;
- argument: `95.373%`;
- mutation: `6639.047%`;
- deep: `6026.951%`.

These are synthetic workload measurements, not universal production overhead percentages.

## 4. Cliff verification

Additional 10-run verification:

| Lane | Median | P95 |
|---|---:|---:|
| Stress mutation | 220.2655 ms | 261.8646 ms |
| Stress deep | 236.8426 ms | 315.18 ms |

Mutation and deep capture show a repeatable performance cliff in the synthetic workload.

## 5. Memory

Measured process growth:

- start RSS: `44609536` bytes;
- final RSS: `649617408` bytes;
- RSS delta: `605007872` bytes;
- start heap: `5725760` bytes;
- final heap: `381703768` bytes;
- heap delta: `375978008` bytes.

Memory growth includes repeated lane and retained synthetic object workloads. A bounded real-session leak test is not complete.

At 100,000 mutation scale:

- RSS delta: `85536768` bytes;
- heap delta: `36468864` bytes.

At 1 million mutation scale:

- RSS delta: `484020224` bytes;
- heap delta: `214313800` bytes.

## 6. Burst and transport

The synthetic 100,000-event burst produced:

- accepted: `64`;
- dropped: `99936`;
- peak queue frames: `64`;
- peak queue bytes: `14080`;

This proves that the disposable bounded queue drops under burst instead of growing, but it does not verify real named-pipe throughput or host ingress.

## 7. Storage and renderer

Synthetic trace storage:

- 10,000 events;
- serialized JSON: `1096671` bytes.

Synthetic renderer workload:

- 1,250,000 node/edge updates;
- elapsed: `0.0345 ms` in the synthetic harness.

These are code-path synthetic measurements, not browser or real Trace Store measurements.

## 8. Async workload

For 1,000 chained Promises:

- median: `0.1013 ms`;
- P95: `14.9574 ms`;
- P99: `14.9574 ms`;
- completed: `1000`.

## 9. Threshold status

No final release threshold is declared.

Measured provisional risk flags:

- overview stress;
- argument stress;
- mutation cliff;
- deep cliff;
- transport burst drop;
- memory growth observed.

Threshold values must be set only after project requirement review and a real js-debug/integration benchmark.

## 10. Acceptance matrix

| Criterion | Result |
|---|---|
| Exact environment recorded | PASS |
| Repeated smoke/medium/stress lanes | PASS |
| Median/P95/P99 recorded | PASS |
| Mutation/deep cliff identified | PASS |
| Burst queue bounded | PASS |
| Lane checksums stable | PASS |
| Cleanup/resource flags measured | PASS |
| Ordinary js-debug benchmark | NOT TESTED |
| Real instrumentation+visualization chain | NOT TESTED |
| Node 24/22 benchmark | NOT TESTED |
| Long-running leak session | NOT TESTED |
| Final thresholds approved | NOT TESTED |

## 11. Partial results

- real js-debug startup/control performance was not measured;
- real module-hook and visualization instrumentation were not connected;
- transport test is synthetic;
- storage test is synthetic;
- renderer test is synthetic;
- memory growth may include harness allocation rather than a production leak;
- Node 24/22 are untested.

## 12. Unexcluded/limited workloads

The measured synthetic stress shows that:

- mutation and deep capture should be bounded or excluded from the 1M-call stress lane;
- burst queues must retain the bounded drop policy;
- overview and argument capture need requirement-based thresholds;
- retained synthetic objects are excluded from memory claims until a real session test exists.

## 13. Engineering decision

FSP-010 is **PARTIAL PASS**.

Repeatable synthetic performance evidence is sufficient to identify a mutation/deep performance cliff and a bounded burst-drop behavior, but insufficient to declare combined product readiness. Release thresholds and ordinary js-debug/integration overhead remain open.
