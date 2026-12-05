# FSP-009 Report — Visual Graph and Timeline Renderer

- **Experiment:** FSP-009
- **Branch:** `spike/fsp-009-renderer-experiment`
- **Authorization:** explicit owner authorization
- **Run timestamp:** `2026-12-05T10:47:07.761Z`
- **Overall verdict:** **PASS within deterministic presentation benchmark**

## 1. Environment

| Component | Exact observed |
|---|---|
| OS | Windows `win32 10.0.26100 x64` |
| Node | `v26.13.1` |
| Fixture renderer lane | SVG / Canvas / Hybrid |

Machine-readable evidence:

- `spike/fsp-009/results/comparison.json`

## 2. Benchmarks

| Fixture | SVG frame P95 | Canvas frame P95 | Hybrid frame P95 |
|---|---:|---:|---:|
| 50 nodes / 100 edges | 0.0402 ms | 0.0389 ms | 0.0367 ms |
| 250 nodes / 1,000 edges | 0.3869 ms | 0.2277 ms | 0.1916 ms |
| 1,000 nodes / 5,000 edges | 0.5702 ms | 0.5727 ms | 0.4000 ms |
| 5,000 nodes / 25,000 edges | 4.8814 ms | 1.4911 ms | 2.2186 ms |

## 3. Memory observations

| Fixture | SVG peak | Canvas peak | Hybrid peak |
|---|---:|---:|---:|
| 50 / 100 | 11.40 MB | 11.86 MB | 11.63 MB |
| 250 / 1,000 | 12.49 MB | 13.42 MB | 13.95 MB |
| 1,000 / 5,000 | 16.93 MB | 18.62 MB | 14.83 MB |
| 5,000 / 25,000 | 18.99 MB | 14.47 MB | 17.35 MB |

Measurements are Node-process benchmark estimates, not browser/webview frame results.

## 4. Recommendation

The deterministic benchmark recommends:

- small graphs: SVG;
- medium graphs: Canvas;
- dense graphs: Hybrid;
- stress graphs: Canvas or Hybrid.

This is a benchmark recommendation, not a production renderer commitment.

## 5. Evidence semantics

The fixture mix included:

- observed nodes and edges;
- static nodes and edges;
- inferred nodes and edges;
- unavailable timeline gap state.

The prototype reported no violations:

- no unavailable edge;
- no unavailable node;
- trace gap remains a coverage/timeline item;
- no evidence value was upgraded.

## 6. Replay

Replay cursor projections were deterministic for:

- small;
- medium;
- dense;
- stress.

The benchmark only proves deterministic projection of the disposable fixture, not production Trace Store/Graph Engine replay.

## 7. Accessibility

The accessibility contract passed the disposable checks:

- keyboard navigation present;
- evidence labels tested;
- color is not the only evidence encoding;
- reduced-motion control present;
- timeline text alternative present;
- trace gap label present;
- unavailable states never create edges.

This is an implementation contract and is not a WCAG certification.

## 8. Acceptance matrix

| Criterion | Result |
|---|---|
| Evidence-aware presentation | PASS |
| Trace gaps not application events | PASS |
| Replay deterministic | PASS |
| Small SVG benchmark | PASS |
| Medium Canvas benchmark | PASS |
| Dense hybrid benchmark | PASS |
| Stress Canvas/hybrid benchmark | PASS |
| Incremental update benchmark | PASS |
| Accessibility contract | PASS |
| No runtime truth mutation | PASS |

## 9. Partial results

- no real browser/webview GPU measurement;
- no real React renderer;
- no real layout worker;
- no real DOM accessibility audit;
- no real VS Code theme/CSP test;
- no real animation frame scheduler;
- no real graph layout engine;
- no real Trace Store/Graph Engine integration;
- no real 60 fps browser comparison.

## 10. Limitations

The benchmark is synthetic and measures in-process layout/draw/update functions, not browser rendering.

It does not prove that SVG, Canvas or Hybrid is the final production choice.

No release threshold was invented.

## 11. Failures

- No final benchmark failure remains.
- The evidence fixture contains no violations.
- No renderer modified runtime evidence.

## 12. Untested scenarios

- real React reconciliation;
- real SVG DOM volume;
- real Canvas hit testing;
- real hybrid synchronization;
- screen-reader testing;
- browser frame scheduling;
- worker layout;
- Webview CSP;
- VS Code theme integration;
- large real runtime traces.

## 13. Engineering decision

FSP-009 is **PASS within the deterministic synthetic benchmark lane**.

Canvas or hybrid is preferred for dense/stress graphs; SVG remains viable for small graphs. Accessibility and evidence semantics must be implemented outside renderer choice.

FSP-009 does not approve production UI implementation or replace FSP-010 benchmarks.
