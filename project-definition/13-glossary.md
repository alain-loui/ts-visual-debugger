# 13 — Glossary

| Term | Definition |
|---|---|
| Abstract Syntax Tree (AST) | Structured representation of source code produced by a parser/compiler. |
| Codebase graph | Structural model of workspace entities and relationships, including files, modules, functions and static dependencies. |
| Runtime execution graph | Time-aware graph representing observed execution occurrences and relationships during a debug session. |
| Data flow | Movement, transformation, assignment, reference or mutation of values through program execution. |
| Data transfer edge | Relationship representing a supported observed transfer of an argument, return value or other value between runtime entities. |
| Function definition | Static source entity describing a function or method. |
| Function invocation / execution occurrence | One specific runtime execution of a function definition. Multiple occurrences may refer to one definition. |
| Debug Adapter Protocol (DAP) | Protocol used by VS Code and debug adapters to communicate debugging operations and events. |
| Debug session | A VS Code debugging session associated with a target program and debug configuration. |
| Instrumentation | Insertion or activation of observation logic to record runtime behavior. |
| Source map | Mapping from generated/transformed code locations back to original source locations. |
| Static relationship | Relationship inferred from source structure, not proof that it occurred at runtime. |
| Observed relationship | Relationship supported by captured runtime/debugger evidence. |
| Inferred relationship | Relationship produced by a documented correlation rule where evidence is indirect or incomplete. |
| Unavailable (coverage state) | Diagnostic assertion that the current capture mode or compatibility cannot observe a relationship class; not a graph evidence class and never an execution event. |
| Provenance | Information describing where an event or relationship came from and how it was derived. |
| Capture coverage | The subset of runtime behavior the current instrumentation/configuration can observe. |
| Trace | Ordered collection of events captured during a debug session. |
| Snapshot | Stored representation of relevant graph/runtime state at a point in the trace. |
| Webview | VS Code-hosted web interface used to render the custom visualization. |
| Redaction | Removal or masking of sensitive runtime values before display or storage. |
| Whole-codebase view | Navigable overview of structural relationships across the workspace. |
| Focused execution view | Filtered view emphasizing a selected or currently active execution path. |
| Backpressure | Mechanism that prevents a producer of events from overwhelming downstream processing. |
