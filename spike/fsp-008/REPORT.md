# FSP-008 Report — TypeScript Compiler API

- **Experiment:** FSP-008
- **Branch:** `spike/fsp-008-typescript-compiler-api-experiment`
- **Authorization:** explicit owner authorization
- **Run timestamp:** `2026-12-05T10:30:05.631Z`
- **Overall verdict:** **PASS within TypeScript 5.9/6 compatibility lane**

## 1. Environment

| Component | Exact observed |
|---|---|
| OS | Windows `win32 10.0.26100 x64` |
| Node | `v26.13.1` |
| TypeScript stable lane | `5.9.3` |
| TypeScript 6 lane | `6.0.3` |
| TypeScript 7.1 beta probe | `7.1.0-beta` |

Machine-readable evidence:

- `spike/fsp-008/results/comparison.json`

## 2. Confirmed capabilities

### TypeScript 5.9

- source-file parsing;
- function/class/method/overload extraction;
- nested-function extraction;
- static import relations;
- alias resolution;
- syntax and semantic diagnostics;
- project-reference app/shared source inclusion;
- model supersession after a source edit.

### TypeScript 6

- source-file parsing;
- function/class/method/overload extraction;
- nested-function extraction;
- static import relations;
- alias resolution;
- syntax and semantic diagnostics;
- project-reference app/shared source inclusion;
- model supersession after a source edit.

## 3. Identity evidence

The experiment verified:

- version-qualified file IDs;
- version-qualified function IDs;
- overload IDs separated by signature/implementation discriminator;
- nested functions represented as named source entities;
- class/method IDs;
- spans retained as attributes rather than identity keys;
- static import edges labelled `evidence: static`.

## 4. Project references

Both app and shared project-reference subprojects were analyzed by TypeScript 5.9 and 6:

- app source file count: `1`;
- shared source file count: `1`;
- referenced roots were unioned with each subproject's own roots;
- solution-root behavior is diagnostic and not silently promoted to source model completeness.

## 5. Diagnostics

The broken fixture produced:

- semantic diagnostic code `2322`;
- syntax diagnostic code `1005`;

These diagnostics are retained as static-analysis diagnostics. They are not runtime errors or runtime evidence.

## 6. Incremental supersession

TypeScript 6 produced model version 2 after a source edit:

- original and edited source hashes differ;
- original entities remain under model version 1;
- edited entities are under model version 2;
- no silent reinterpretation occurred.

## 7. TypeScript 7.1 Beta

The beta package `typescript@7.1.0-beta` was tested as an isolated package probe.

Observed:

- package export `typescript/sync` exists;
- beta exports a redesigned API surface;
- legacy `createSourceFile`, `parseConfigFileTextToJson`, and `createProgram` surfaces are absent;
- the beta lane cannot run the legacy adapter unchanged;
- beta remains excluded from the production dependency manifest.

## 8. Acceptance matrix

| Criterion | Result |
|---|---|
| TypeScript 5.9 baseline | PASS |
| TypeScript 6 baseline | PASS |
| Alias resolution TS5 | PASS |
| Alias resolution TS6 | PASS |
| Semantic/syntax diagnostics | PASS |
| Project-reference app TS5/TS6 | PASS |
| Project-reference shared TS5/TS6 | PASS |
| Static evidence label | PASS |
| Model supersession | PASS |
| TS7 beta isolation | PASS |

## 9. Limitations

- no stable TypeScript 7.1 adapter was implemented;
- no incremental Program update API was measured end-to-end;
- no resource-disposal GC instrumentation was completed;
- no large-project benchmark was run;
- no complete strict/non-strict matrix was run;
- no anonymous-function compiler-node discriminator was measured;
- no generated-source or source-map project was used.

## 10. Engineering decision

FSP-008 is **PASS within the tested TypeScript 5.9/6 compatibility lane**.

The production design should:

- use a compiler-neutral adapter;
- prefer TypeScript 6 compatibility API only if pinned and tested;
- keep static entities and runtime evidence separate;
- isolate TypeScript 7.1 Beta behind an adapter;
- emit explicit unsupported diagnostics rather than silently fall back;
- mint runtime identities separately from compiler source identities.
