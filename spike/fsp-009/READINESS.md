# FSP-009 Readiness Assessment

- **Assessment date:** 2026-12-05
- **Experiment:** FSP-009 — Visual Graph and Timeline Renderer
- **Status:** **READY FOR OWNER REVIEW; EXPERIMENT NOT AUTHORIZED**
- **Source basis:** Documents `18`, `19`, `20`, ADR-016, ADR-023, FSP-004, FSP-005, FSP-006, FSP-007 and FSP-008 evidence

## 1. Executive conclusion

FSP-009 must benchmark a presentation surface, not own runtime truth.

The renderer consumes derived presentation data from:

- the Trace Store;
- the Graph Engine;
- the timeline cursor;
- the Presentation Adapter.

It must not consume raw runtime protocol frames or derive causality.

The first feasibility choice is likely:

- React for the webview shell;
- SVG or Canvas for graph surfaces;
- DOM/SVG overlay for accessible labels/controls;
- Canvas or an equivalent high-throughput surface for dense event animation;
- a layout worker if layout computation saturates the UI thread.

No benchmark threshold or final renderer choice is approved before FSP-009 evidence.

## 2. Contract boundaries

### Trace Store

Owns retained event history and checkpoints.

### Graph Engine

Owns graph state at a cursor and derives replay projections.

### Timeline

Owns presentation cursor state and range selection.

### React shell

Owns controls, selection state and webview presentation lifecycle.

### Renderer

Consumes immutable or versioned presentation patches.

It must not:

- mint runtime identities;
- reinterpret evidence;
- upgrade static/inferred relationships to observed;
- fill trace gaps;
- synthesize events;
- mutate Trace Store history;
- receive executable runtime object data.

## 3. Required graph cases

The prototype scope should include:

- 50 nodes / 100 edges;
- 250 nodes / 1,000 edges;
- 1,000 nodes / 5,000 edges;
- 5,000 nodes / 25,000 edges;
- deep call hierarchy;
- wide fan-out;
- concurrent execution;
- async continuations;
- observed/static/inferred edge coexistence;
- trace-gap bands;
- unavailable coverage;
- partial snapshots;
- replay cursor movement;
- incremental event patches;
- checkpoint replay.

No fixture should use invented runtime relationships.

## 4. Timeline cases

The timeline must support:

- ordered event sequence;
- process/thread grouping;
- function enter/exit pairing;
- unknown or missing parent;
- async unknown context;
- trace-gap bands;
- delayed gap correction;
- pause/resume;
- seek;
- prefix replay;
- checkpoint jump;
- filtering;
- reduced-motion mode.

Trace gaps are presented as discontinuity bands, never application events.

## 5. Evidence visualization

Every graph edge and relationship must carry evidence presentation semantics:

| Evidence | Visual treatment |
|---|---|
| `observed` | Runtime animation/solid relationship where supported |
| `static` | Clearly distinct static relationship style |
| `inferred` | Distinct inferred marker or dashed style |
| `unavailable` | Coverage notice, never an edge |

The renderer must use more than color:

- line style;
- icon/shape;
- text label;
- pattern;
- inspector detail;
- accessibility tree text.

## 6. Capture completeness visualization

The UI must distinguish:

- complete;
- partial;
- redacted;
- truncated;
- opaque;
- unknown correlation.

Partial values should use explicit markers and inspector accounting.

Raw sensitive values must not appear in presentation payloads.

## 7. Incomplete and unavailable information

The renderer must display:

- unknown parent invocation;
- unknown async context;
- unresolved source entity;
- generated-only location;
- stale model supersession;
- trace gap;
- unsupported syntax coverage;
- transport drop;
- missing/invalid source map.

Unavailable is not an edge and must not be rendered as a graph relationship.

## 8. Incremental updates

Benchmark incremental patches:

- add nodes;
- add edges;
- remove expired history;
- cursor forward;
- cursor backward;
- replay rebuild;
- checkpoint restore;
- filter state;
- selection;
- layout invalidation;
- visibility changes.

The renderer must preserve replay consistency and not maintain hidden truth outside the presentation contract.

## 9. Layout and interaction

Candidate layout approaches:

- hierarchical call layout;
- force layout;
- hybrid static grouping plus focused runtime view;
- timeline as primary ordering and graph as projection;
- worker layout if needed.

Required interactions:

- zoom;
- pan;
- search;
- node/edge selection;
- source navigation request;
- timeline seek;
- filtering;
- event history;
- graph focus;
- reduced motion;
- pause/resume animation;
- reset view.

## 10. SVG vs Canvas vs hybrid

### SVG

Strengths:

- accessible DOM elements;
- easy labels;
- straightforward CSS;
- DOM selection.

Risks:

- DOM volume at large scale;
- slower animation/update.

### Canvas

Strengths:

- high-density rendering;
- low DOM volume;
- fast frame updates.

Risks:

- accessibility requires separate text tree;
- hit testing must be explicit;
- text/labels need care.

### Hybrid

Strengths:

- Canvas for dense graph;
- DOM/SVG overlay for labels and controls;
- possible worker layout.

Risks:

- synchronization complexity;
- coordinate/picking bugs;
- accessibility duplication.

FSP-009 should compare all three through the same presentation fixtures.

## 11. React and webview constraints

The prototype must verify:

- webview CSP compatibility;
- host/webview message boundedness;
- presentation patch schema validation;
- memory cleanup on session end;
- no raw runtime object references;
- no direct transport authority;
- no source-sensitive payload leakage;
- VS Code theme integration;
- high contrast;
- keyboard focus;
- reduced motion.

## 12. Accessibility

Acceptance should include:

- keyboard navigation;
- logical focus order;
- visible focus indicators;
- node/edge text alternatives;
- evidence labels not dependent on color;
- timeline accessible list or table;
- screen-reader announcement of selection;
- reduced-motion preference;
- non-color encoding;
- zoom/text resizing;
- controls without pointer-only actions.

## 13. Performance metrics

Measure:

- initial render time;
- nodes/edges rendered;
- layout time;
- first animation frame;
- median frame time;
- 95th and 99th frame time;
- update latency;
- dropped/queued presentation patches;
- JS heap;
- DOM node count;
- Canvas buffer memory;
- worker memory;
- interaction latency;
- memory after session cleanup;
- replay rebuild time.

Use deterministic fixtures and repeated runs.

No release threshold is approved before evidence.

## 14. Prototype scope

The future FSP-009 harness should include:

- React webview shell;
- renderer adapter interface;
- SVG renderer;
- Canvas renderer;
- hybrid renderer;
- deterministic layout fixtures;
- evidence-aware nodes/edges;
- trace-gap fixtures;
- timeline and cursor;
- search/filter/selection;
- reduced motion;
- benchmark recorder;
- machine-readable evidence.

Do not implement the final graph model or runtime transport.

## 15. Fixture matrix

| Fixture | Purpose |
|---|---|
| 50/100 | smoke and correctness |
| 250/1000 | medium interactive graph |
| 1000/5000 | dense graph |
| 5000/25000 | stress |
| deep hierarchy | call nesting |
| wide fan-out | label/layout stress |
| concurrent | thread/process presentation |
| async | unknown context and continuation |
| evidence mix | observed/static/inferred |
| unavailable | coverage/diagnostic display |
| trace gaps | gap bands and correction |
| replay prefix | cursor rebuild |
| checkpoint | checkpoint restore |
| incremental burst | patch throughput |

## 16. Acceptance criteria

FSP-009 may pass only if:

- the UI remains usable at a measured declared envelope;
- evidence is visually distinguishable without color alone;
- unavailable states never create relationships;
- trace gaps never animate as application events;
- replay/cursor projection is correct;
- incremental updates do not corrupt selection or history;
- reduced motion and keyboard controls work;
- memory and cleanup remain bounded;
- layout offloading is justified if used;
- host/webview contract remains presentation-only;
- unsupported scales are clearly reported.

No pass should claim unbounded graph support.

## 17. Risks

| Risk | Mitigation |
|---|---|
| Dense graph overload | Canvas/hybrid plus virtualization |
| Layout blocks UI | worker layout |
| Evidence ambiguity | explicit styles and text |
| Trace gaps misread | gap bands and coverage labels |
| Accessibility regression | Canvas text alternatives and keyboard DOM |
| Incremental drift | presentation patches from Graph Engine |
| Webview memory leak | session cleanup and bounded history |
| Animation motion | reduced-motion support |
| Tooltips hide values | inspector and keyboard focus |

## 18. Recommended test order

1. Static correctness fixtures.
2. Evidence and gap presentation.
3. Small graph SVG.
4. Medium graph Canvas/hybrid.
5. Large graph stress.
6. timeline/replay.
7. incremental burst.
8. accessibility.
9. reduced motion and cleanup.
10. worker layout if main-thread layout fails.

## 19. Stop point

FSP-009 readiness is complete. Execution requires separate explicit authorization. No renderer prototype or production UI is implemented.
