# 06 — Functional Requirements

## 1. Requirement conventions

- IDs are stable traceability identifiers.
- **MUST** means required for the intended supported product behavior.
- **SHOULD** means strongly desired unless technical evidence justifies deferral.
- Requirements are system-level; each will later be decomposed into feature specs and tests.
- Runtime requirements apply only to the documented support matrix and capture mode. Unsupported cases must be reported rather than silently represented as complete.

## 2. VS Code and debugging integration

### FR-001 — Extension availability

The extension MUST be installable in a supported VS Code desktop environment and expose its visualization commands/views through the VS Code extension API.

### FR-002 — Supported debug-session discovery

The extension MUST detect the start, state changes and termination of supported Node.js debug sessions without requiring the user to replace the normal debugger workflow.

### FR-003 — Debugger compatibility

The extension MUST preserve standard breakpoints, pause, continue, step, stack and variable inspection behavior of the underlying supported debugger. If an integration mode cannot preserve a behavior, that limitation MUST be documented and surfaced.

### FR-004 — Session controls

The extension MUST provide user controls to enable, pause, resume and stop additional visualization/tracing collection independently where technically feasible. Stopping visualization collection MUST NOT unexpectedly terminate the debugged application.

## 3. Static codebase intelligence

### FR-010 — Workspace discovery

The analyzer MUST discover supported source files in the selected workspace and respect user-configurable exclusions and generated/dependency directory exclusions.

### FR-011 — Source entity extraction

The analyzer MUST identify supported files, modules, functions, methods, classes, parameters, declarations and source locations.

### FR-012 — Static relationships

The analyzer MUST identify supported import/export, reference and potential call relationships and label them as static rather than runtime-observed.

### FR-013 — Incremental updates

The analyzer SHOULD update affected analysis when workspace files change without unnecessarily rebuilding the entire project for every edit.

## 4. Runtime observation

### FR-020 — Runtime event capture

For supported runtime configurations and capture modes, the system MUST collect documented runtime events and associate each event with the active debug session.

### FR-021 — Function entry and exit

The runtime observation system MUST support capture of function entry and exit events for instrumented, supported source functions.

### FR-022 — Call relationships

The system MUST capture supported caller-to-callee relationships and preserve the execution occurrence, not merely the static function definition.

### FR-023 — Argument and return transfer

The system MUST support recording argument and return-value transfer information for supported instrumented calls, subject to configured value capture and redaction.

### FR-024 — Variable state changes

The system MUST support variable initialization and update observations for the documented instrumented subset. The UI MUST identify when a variable update was not captured.

### FR-025 — Object identity and mutations

The system SHOULD track object identity and supported property mutations so the user can distinguish a new object/value from a change to an existing object.

### FR-026 — Branch and exception events

The system SHOULD capture supported branch outcomes and exceptions and associate them with source locations and execution context.

### FR-027 — Asynchronous execution

The system SHOULD correlate supported promise/async continuation events and clearly indicate when causal context is incomplete or approximate.

### FR-028 — Event metadata

Each captured event MUST include a session identifier, monotonic sequence or ordering information, event type, source mapping where available, and provenance/capture metadata.

### FR-029 — Bounded values

Value capture MUST support configurable depth and size limits. It MUST avoid unbounded recursive serialization and handle circular references safely.

## 5. Correlation and graph

### FR-030 — Source correlation

The system MUST correlate captured runtime events with static source entities using stable identifiers and source locations where possible.

### FR-031 — Confidence labels

The system MUST distinguish observed, static and inferred relationships in its data model and UI, and MUST represent unavailable observation as an explicit coverage/diagnostic state rather than as a relationship class.

### FR-032 — Execution occurrences

The graph MUST distinguish a function definition from each actual invocation of that function.

### FR-033 — Event ordering

The trace model MUST preserve event ordering within its documented guarantees and identify events whose cross-context order cannot be determined reliably.

### FR-034 — Graph history

The graph MUST be reconstructable at selected positions in a retained trace, within configured history limits.

## 6. Visualization and interaction

### FR-040 — Whole-codebase overview

The UI MUST provide a workspace-level structural overview that can be navigated at folder, file, module and function levels as supported by the analysis model.

### FR-041 — Runtime flow visualization

The UI MUST display observed execution and data-transfer relationships as dynamic graph connections. Animation MUST reflect event evidence and MUST NOT fabricate runtime flow.

### FR-042 — Focus and filtering

The UI MUST allow users to focus on active paths, selected files/functions/values, event categories and selected time ranges without losing access to the whole-codebase view.

### FR-043 — Value inspection

The user MUST be able to select a supported event, node or edge and inspect associated metadata and sanitized values.

### FR-044 — Source navigation

Where a source mapping exists, selecting a graph item MUST navigate to the corresponding source location in VS Code.

### FR-045 — Timeline and replay

The UI MUST provide a timeline or equivalent event-navigation control for stepping through retained events and reconstructing the displayed graph state.

### FR-046 — Animation controls

The user MUST be able to pause or reduce animation and adjust playback speed without changing the underlying recorded event sequence.

### FR-047 — Empty/error states

The UI MUST explain when no supported session is active, tracing is disabled, no events were captured, a source mapping is unavailable, or collection has failed.

## 7. Privacy, configuration and diagnostics

### FR-050 — User-controlled capture

Runtime value capture MUST be explicitly enabled or configured by the user; the product MUST provide understandable controls for what is recorded.

### FR-051 — Sensitive value protection

The system MUST provide redaction rules for configured sensitive names/patterns and support excluding files, paths and value categories from capture.

### FR-052 — Local-first handling

Source code and runtime values MUST remain local by default. Any future remote transmission or third-party processing requires explicit user action, documented purpose, security review and clear configuration.

### FR-053 — Capture diagnostics

The product MUST show collection errors, unsupported cases, dropped/limited events and known coverage gaps relevant to the current session.

### FR-054 — Configuration persistence

The user MUST be able to configure capture mode, exclusions, redaction, event/value limits and visualization behavior through documented settings.

## 8. Delivery and maintainability

### FR-060 — Documentation

The repository MUST document installation, prerequisites, supported configurations, limitations, privacy behavior, debugging workflow, troubleshooting and development setup.

### FR-061 — Test coverage

Every implemented requirement MUST have associated verification evidence appropriate to its risk, including automated tests where practical.

### FR-062 — Packaging

The extension MUST be packageable as a VSIX and installable in the supported VS Code environment before a production release.
