# Requirements — Runtime Observation Feasibility

## 1. User story

As a TypeScript developer, I want to launch a supported Node.js debugging session with Flow Debugger observation enabled, so I can see whether runtime function and data-flow events can be captured and connected to my original TypeScript code without losing the normal VS Code debugging experience.

## 2. Spike requirements and acceptance criteria

### RFS-001 — Observe the existing debug session

**When** a supported Node.js debug session starts, **the system shall** identify the session and observe the relevant DAP lifecycle/control messages through the VS Code debug tracker API.

Acceptance:
- The test records session start and termination.
- The test records allowlisted DAP message categories.
- The test does not retain full DAP messages or raw values by default.
- The tracker does not mutate messages.

### RFS-002 — Preserve ordinary debugging

**When** Flow Debugger observation is enabled, **the system shall** preserve ordinary breakpoint, pause, continue, step, stack and variable-inspection behavior for the tested configuration.

Acceptance:
- Each control is exercised in the fixture.
- Results are compared with a baseline session without the Flow Debugger.
- Any deviation is recorded as a failure or limitation; it is not silently accepted.

### RFS-003 — Avoid persistent launch-file changes

**When** the user starts a trace-enabled session, **the system shall** use an in-memory launch configuration derived from a supported configuration and shall not write changes to the user's launch configuration file.

Acceptance:
- The original configuration is unchanged byte-for-byte.
- The derived configuration retains the original debug type, request, target, arguments and user settings except for the documented tracing additions.
- Debugger-owned `NODE_OPTIONS` is not overwritten.

### RFS-004 — Emit runtime invocation events

**When** an eligible instrumented function executes, **the runtime SDK shall** emit a function-entry and matching function-exit event with source identity and invocation identity.

Acceptance:
- The fixture's expected function entry/exit sequence matches actual events.
- Recursive calls have distinct invocation IDs.
- Thrown errors are represented without changing expected error behavior.

### RFS-005 — Capture supported argument and return transfers

**When** a supported instrumented function receives arguments or returns a value, **the runtime SDK shall** emit bounded argument/parameter and return observations for the supported syntax subset.

Acceptance:
- Expected parameter and return observations match fixture expectations.
- Unsupported cases are identified as gaps.
- Primitive equality is not used as proof of common data lineage.

### RFS-006 — Map events to original TypeScript

**When** an instrumented event originates from compiled JavaScript with a valid source map, **the system shall** resolve the event to the correct original TypeScript file and source location.

Acceptance:
- Tested event locations navigate to the expected `.ts` file and line.
- Missing or invalid maps produce an explicit generated/unknown location.

### RFS-007 — Isolate tracing from debugger control

**The system shall** use a separate trace event channel and shall not establish a second Inspector session as part of the default spike implementation.

Acceptance:
- Runtime events reach the extension over local IPC.
- The existing debugger remains responsible for execution control.
- The implementation does not create a second `inspector.Session`.

### RFS-008 — Bound and validate telemetry

**The system shall** authenticate the local session channel and enforce event schema, message-size and queue limits.

Acceptance:
- Invalid token and malformed/oversized event frames are rejected.
- Queue overflow produces a trace-gap notice or documented drop behavior.
- Collector disconnection does not crash the target application.

### RFS-009 — Represent incomplete async context honestly

**When** an asynchronous continuation cannot be correlated reliably, **the system shall** represent its parent context as unknown/incomplete rather than assigning a guessed parent.

Acceptance:
- Promise/async fixtures are correlated where supported.
- Custom thenable/callback cases are tested.
- Context-loss cases appear as explicit limitations.

### RFS-010 — Quantify instrumentation cost

**The spike shall** compare uninstrumented and instrumented runs using repeatable workloads.

Acceptance:
- Execution time, memory and event volume are recorded for each capture level.
- Output and side-effect assertions are compared with baseline.
- No performance claim is made without recorded measurements.

### RFS-011 — Make compiler selection replaceable

**The source analyzer shall** access TypeScript compiler functionality through a compiler-neutral adapter.

Acceptance:
- A minimum source model can be built with the selected stable compatibility API.
- TypeScript 7.1 Beta is evaluated in an isolated adapter experiment.
- Unsupported syntax/API differences are documented.

## 3. Out of scope for this spike

- attach sessions where the target did not load the bootstrap;
- npm/pnpm/yarn script launch;
- worker threads and child processes;
- arbitrary custom loader chains;
- bundler-independent support claims;
- complete variable-read, taint or object-mutation coverage;
- browser debugging; and
- production Marketplace packaging.

## 4. Traceability

This spike supports FR-002, FR-003, FR-020 through FR-030, NFR-001, NFR-010 through NFR-013, NFR-020 through NFR-033 in the project-definition documents. It is the validation vehicle for open questions OQ-01 through OQ-10 and, specifically, for the refined questions from the 2026-12-04 feasibility review: OQ-13 (js-debug/bootloader coexistence — FSP-002/003), OQ-14 (`module.registerHooks()` composition per LTS line — FSP-003), OQ-15 (AST transformation and source-map preservation — FSP-004/005), OQ-16 (compiler API adapter target — FSP-008), OQ-17 (local IPC security and overhead — FSP-007), OQ-18 (trace coverage matrix — FSP-004/010) and OQ-19 (Node/module support matrix and tiering — FSP-003).
