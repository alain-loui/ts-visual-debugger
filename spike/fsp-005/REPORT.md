# FSP-005 Report — Source Maps and Original-Source Debugging

- **Experiment:** FSP-005
- **Branch:** `spike/fsp-005-source-maps`
- **Authorization:** explicit owner authorization
- **Run timestamp:** `2026-12-05T09:29:55.756Z`
- **Overall verdict:** **PASS within the tested CJS lane**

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

## 2. Evidence

- `spike/fsp-005/results/comparison.json`
- `spike/fsp-005/results/debugger-comparison.json`

## 3. Per-Node verdict

| Node | Verdict | Evidence |
|---|---|---|
| `v26.13.1` | **PASS for CLI source-map matrix** | external, inline, missing, malformed and stale modes preserved application output |
| `v24.13.1` | **PASS for CLI source-map matrix** | external, inline, missing, malformed and stale modes preserved application output |
| `v22.21.1` | **PASS for CLI source-map matrix** | external, inline, missing, malformed and stale modes preserved application output |

## 4. js-debug verdict

On Node `26.13.1`, actual VS Code js-debug verification passed for:

- baseline external-map execution;
- transformed external-map execution;
- transformed inline-map execution.

In all three sessions:

- `nested` breakpoint bound;
- top frame mapped to `src/main.ts`;
- original line was line 2;
- stack depth was 10;
- `Local: nested`, `Closure`, and `Global` scopes were present;
- next/step operations continued.

## 5. Source-location evidence

The original TypeScript map resolved:

- class method to `src/main.ts:10`;
- async function to `src/main.ts:18`;
- one nested fixture location remained `generated-only`.

Missing and malformed maps are classified as `generated-only` and `unresolved`. A stale map is represented explicitly as `stale-map`; no basename guessing is used.

## 6. Acceptance matrix

| Criterion | Result |
|---|---|
| TypeScript-to-generated mapping | PASS |
| External source map execution | PASS |
| Inline composed map execution | PASS |
| Missing map behavior | PASS as generated-only |
| Malformed map behavior | PASS as unresolved |
| Stale map behavior | PASS as stale-map |
| Breakpoint binding | PASS on Node 26 CJS |
| Stack-frame mapping | PASS on Node 26 CJS |
| Stepping/pause/continue | PASS on Node 26 CJS |
| Application output parity | PASS on 22/24/26 |

## 7. Partial results

- js-debug verification is limited to Node `26.13.1` CJS.
- Missing/malformed/stale maps have machine and CLI evidence, not actual debugger binding evidence.
- No ESM source-map debugger suite was executed.
- No bundler-produced build-tool map or multi-root workspace was tested.
- The nested location remained `generated-only`; this fixture point did not resolve to original TypeScript.

## 8. Untested scenarios

- macOS/Linux;
- Node 24/22 js-debug source-map sessions;
- ESM debugger;
- classes/async/closure breakpoint suites beyond location inspection;
- build-tool-specific maps;
- identical basenames in multiple directories;
- stale source edits and cross-model re-resolution;
- step-in through nested/imported modules.

## 9. Engineering decision

FSP-005 is **PASS within the tested external/inline CJS lane**.

External and inline source-map transformations preserve js-debug breakpoint, stack and stepping behavior on the tested Node 26 lane. Missing/malformed/stale states are explicit and do not guess original locations.

FSP-005 must not be treated as proof for ESM, Node 24/22, bundlers or all source-map producers.
