# FSP-005 Readiness Assessment

- **Assessment date:** 2026-12-04
- **Experiment:** FSP-005 — Source Maps and Original-Source Debugging
- **Status:** **READY FOR OWNER REVIEW; EXPERIMENT NOT AUTHORIZED**
- **Source basis:** Documents `18`, `19`, `20`, ADR-018 through ADR-024, FSP-003 report and FSP-003 debugger evidence

## 1. Executive conclusion

FSP-005 is ready for a narrow source-location experiment because the project already has:

- external TypeScript source maps;
- js-debug original-source breakpoint evidence for a CJS fixture;
- a transformed-code experiment lane;
- an explicit source-model version handoff contract;
- explicit generated-only, unresolved and resolved-across-model-version outcomes.

No source-map implementation is ready to be committed. FSP-005 must first prove map generation, map composition, breakpoint binding, stack locations and stepping across the supported fixture matrix.

The retry evidence in `spike/fsp-003/results/debugger-comparison.json` proves only that the existing FSP-003 CJS lane can map a breakpoint to `src/main.ts:10` on Node `26.13.1`. It does not prove a production chain of original TypeScript -> generated JavaScript -> instrumented JavaScript -> composed source map.

## 2. Source-map generation

The future experiment should generate each artifact with explicit provenance:

- original `.ts` file;
- TypeScript build output `.js`;
- TypeScript `.js.map`;
- transformed `.js` result;
- transformed `.js.map`;
- composed map or equivalent location conversion result.

External maps are preferred for the first experiment. Inline maps must be tested separately because embedding a new map can change parsing, debugger recognition and sourceURL behavior.

The experiment must record:

- compiler target;
- sourceRoot;
- sources entries;
- names entries;
- mapping line/column starts;
- generated and original source paths;
- original source content presence;
- external versus inline map mode.

## 3. Source-map composition

The likely composition path is:

```text
runtime generated location
  -> transformed JavaScript source map
  -> generated JavaScript location
  -> TypeScript build source map
  -> original TypeScript location
```

A composed map is not required in the first implementation if location resolution remains a two-stage lookup in the correlation service. The experiment must evaluate both approaches for:

- accuracy;
- size;
- cacheability;
- stale-map detection;
- breakpoint binding;
- debugger consistency.

The selected implementation must not guess through file basenames or approximate spans.

## 4. Inline and external maps

External maps:

- preserve the original source file;
- avoid embedding large JSON in generated modules;
- require deterministic path resolution.

Inline maps:

- must survive a second transformation;
- must be removed or replaced deliberately;
- can be hidden from js-debug if the module loader returns source with malformed URL syntax;
- require encoding and size checks.

The fixture should test both, but initial support is not declared complete unless external maps pass the full matrix.

## 5. Original source content and path normalization

Source-map resolution must distinguish:

- `sources` relative to map directory;
- `sourceRoot`;
- absolute workspace paths;
- forward-slash and backslash normalized paths;
- case differences on Windows;
- workspace-relative paths;
- multiple workspace roots;
- identical basenames in different directories.

Every source resolution result must carry:

- generated location;
- original location when known;
- resolution method;
- source-model version;
- correlation status.

Original source content must not be copied into runtime events. Source content belongs to the host-side source model.

## 6. Breakpoint binding

The future harness must add breakpoints to original `.ts` locations and compare baseline and transformed runs.

Verified cases:

- first line and mid-line breakpoint;
- nested functions;
- classes;
- closures;
- async functions;
- imported modules;
- excluded/generated files;
- identical basenames in separate directories;
- stale map after source edit.

A breakpoint may be marked unbound or generated-only. The system must not silently bind to a matching filename elsewhere in the workspace.

## 7. Stack-frame and stepping behavior

The future experiment must capture:

- stack-frame function name;
- generated file, line and column;
- original file, line and column;
- step-in result;
- step-over result;
- pause/continue behavior;
- scope and variable names;
- frame mapping across nested calls.

Stack-frame mapping must remain independent from runtime event source identity. A frame location can be mapped to the original source only if the map chain is validated.

## 8. Variable locations

Variable locations are not durable source identities.

DAP paused-state variable references may be inspected for the stopped state but must not be linked to live runtime object IDs or emitted as continuous telemetry. FSP-005 should compare paused scopes only to verify that source navigation and stepping do not regress; it must not reinterpret DAP variables as runtime events.

## 9. Source identity and source-model versioning

Every resolved runtime location must retain the event's `sourceModelVersion`.

The experiment must test:

- resolution against the model version named by the event;
- mid-session source edit;
- rebuilt output;
- stale source map;
- cross-version re-resolution;
- unresolved and generated-only outcomes.

A new model version must never silently reinterpret historical events. `resolved-across-model-version` is an explicit operation retaining original and current references.

## 10. Proposed fixture matrix

| Fixture | Required coverage |
|---|---|
| ordinary TypeScript function | external map, breakpoint, stack, stepping |
| nested function | nesting and line/column mapping |
| class method | class/symbol location and source entity |
| async function | await line, continuation location |
| closure | source location and paused variables |
| imported module | module identity and relative sources |
| generated excluded file | no breakpoint binding and no event source guess |
| build-tool generated external map | existing map then transformed map |
| inline source map | encoding and second-stage composition |
| missing source map | generated-only or unresolved result |
| malformed source map | diagnostic, no navigation guess |
| stale source map | original/ generated mismatch, unresolved |
| identical basenames | workspace-relative identity disambiguation |
| nested source directories | sourceRoot and relative-path handling |
| multi-root workspace | root-qualified source identity |
| source edit between build and run | old and new model/version behavior |

## 11. Required evidence plan

Machine-readable evidence should record:

- OS and architecture;
- Node patch version;
- VS Code/commit;
- TypeScript patch version;
- build command;
- fixture source hashes;
- generated `.js` hashes;
- original and transformed map hashes;
- source map JSON;
- per-case generated location;
- per-case original location;
- file/line/column tolerance;
- breakpoint binding result;
- stack frame results;
- next/step-in/pause/continue result;
- source identity and model version;
- unknown/unresolved/generated-only results;
- limitations and untested build tools.

## 12. Proposed acceptance criteria

FSP-005 may pass only if:

- supported fixture locations resolve to the expected TypeScript file, line and column within a documented tolerance;
- no location is guessed through basename alone;
- baseline and transformed js-debug controls remain usable;
- breakpoints bind to original source in the supported lane;
- stack frames map to original source in the supported lane;
- step-in and step-over do not regress in the supported lane;
- missing/invalid maps produce explicit generated-only or unresolved status;
- stale maps do not silently reinterpret a new source;
- source-model versions remain attached to original event identities;
- identical basenames in separate directories do not collide;
- generated/excluded files remain excluded.

No pass should claim every build tool or bundler.

## 13. Recommended test order

1. TypeScript external map baseline on Node `26.13.1`.
2. Existing map plus simple in-memory line-preserving transform.
3. Existing map plus true composed/remapped transform.
4. Breakpoint binding and stack mapping.
5. Step-in and step-over.
6. Nested functions and classes.
7. Async and closure locations.
8. Imported modules and identical basenames.
9. Missing, malformed and stale maps.
10. Inline maps and build-tool-produced maps.
11. Repeat only the supported narrow lane on Node `24.13.1`, then `22.21.1`.

No Node `24`/`22` pass should expand debugger support without an executable js-debug comparison.

## 14. Risks

| Risk | Consequence | Mitigation |
|---|---|---|
| Map composition shifts columns or lines | Wrong source navigation | Document tolerance and property-test mappings |
| `sourceRoot` is ignored | Wrong file resolution | Resolve and normalize before comparison |
| Name collision across directories | Wrong source entity | Workspace-root and normalized-relative path identity |
| Stale map binds old source | Silent reinterpretation | Source hash/model-version validation |
| Missing original source content | No navigation or mapping | generated-only/unresolved diagnostic |
| Inline map is malformed | js-debug cannot map | isolated parsing and fail-open fallback |
| Multiple transformation stages differ | Map chain ambiguity | each stage emits provenance and stage count |
| Source edit mid-session | Historical event drift | immutable event version; explicit re-resolution |
| Build tool emits nonstandard map fields | Incomplete support | reject or mark unsupported explicitly |
| DAP variable lifetime is confused with object identity | False lineage | keep snapshots/deferred DAP separate |

## 15. Dependencies

- FSP-003 CJS/ESM loader evidence;
- FSP-004 runtime event source-model handoff;
- FSP-008 compiler/source-entity identity;
- stable source-model version handoff;
- js-debug breakpoint and stepping controls.

FSP-005 may require FSP-004 event source locations, but FSP-005 itself does not implement runtime instrumentation.

## 16. Stop point

FSP-005 remains unexecuted. The next required action is explicit owner review and authorization to execute FSP-005.
