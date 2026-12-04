# 03 — Target Users and Use Cases

## 1. Primary users

### TypeScript application developer

Builds and debugs a Node.js TypeScript application and needs to follow values through several files and functions.

### Debugging and maintenance engineer

Investigates incorrect output, unexpected mutation, an incorrect branch, a failed request or a complex execution path.

### Developer onboarding to an existing codebase

Needs to understand how modules and functions connect and which portions of the project participate in a real workflow.

### Technical lead or reviewer

Wants to inspect an execution path and explain how components collaborate when investigating a defect or reviewing a system behavior.

## 2. Core use cases

### UC-01 — Start a visual debug session

1. User opens a supported TypeScript project in VS Code.
2. User launches a supported Node.js debugging configuration using the normal debugger workflow.
3. User enables the extension's tracing/visualization for that session.
4. The extension initializes the required analysis and capture components.
5. The user sees session status and the visualization workspace.

### UC-02 — Explore the whole codebase

1. User opens the visualization before or during a debug session.
2. The extension displays structural relationships at a useful abstraction level.
3. User expands or collapses folders, modules, files and functions.
4. User filters to active execution or a specific area.
5. User navigates from a selected entity to its source location.

### UC-03 — Follow data through a call chain

1. A supported function is entered during execution.
2. The collector records relevant call and data-transfer events.
3. The graph shows the call and an animated connection to the receiving function.
4. User selects the connection or event.
5. The inspector displays supported value details, origin, destination, timestamp/sequence and source references.

### UC-04 — Inspect transformations and mutations

1. A supported value is initialized, changed, transformed or mutated.
2. The system records the event within the configured observation mode.
3. The UI indicates the old/new state or mutation details where safely available.
4. User can inspect the event and navigate to the relevant source location.

### UC-05 — Follow asynchronous execution

1. A supported asynchronous operation begins.
2. The collector records available causal/context relationships.
3. The graph and timeline show the asynchronous continuation and related events.
4. The UI distinguishes confirmed causal links from approximations or unavailable context.

### UC-06 — Replay execution history

1. User pauses or stops collection, or reaches a configured history boundary.
2. User selects a timeline point or event.
3. The graph reconstructs the relevant state for that point.
4. User steps backward and forward through recorded events.

### UC-07 — Investigate an exception

1. The debugger pauses due to an exception or the collector observes a supported exception event.
2. The visualization highlights the exception location and relevant execution ancestry.
3. User examines related calls and values subject to capture and redaction rules.

## 3. User needs

- Understand what ran, not just what could run.
- Distinguish actual runtime evidence from static or inferred relationships.
- Follow values and object relationships across source boundaries.
- Inspect source code without losing the graph context.
- Control the amount of captured data and animation detail.
- Trust that the extension will not secretly transmit source code or sensitive runtime values.
- Continue using ordinary breakpoints, stepping, variable inspection and debug controls.

## 4. Out of scope for initial user validation

Non-Node browser runtimes, remote distributed traces, production observability platforms and cross-language execution are not initial supported targets. They may be evaluated later as separate product capabilities.
