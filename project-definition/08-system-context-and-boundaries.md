# 08 — System Context and Boundaries

## 1. System context

TypeScript Flow Debugger operates inside VS Code and observes a user-selected, supported Node.js TypeScript debugging session. It analyzes the local workspace, receives debugger/runtime evidence through approved integration mechanisms, builds a trace and graph, and presents the information in a VS Code webview.

## 2. External actors and systems

| Actor/system | Role | Trust/boundary considerations |
|---|---|---|
| Developer | Starts debugging, configures capture, explores graph and values | Controls session and data capture |
| VS Code | Hosts extension, commands, views, editor navigation and debug APIs | Extension host and webview have different execution/security contexts |
| Existing JS/Node debugger | Controls normal debugging and exposes supported debug information | Public API/DAP data may not expose every low-level runtime event |
| Node.js runtime | Executes the target application | Instrumentation can affect behavior, timing and performance |
| TypeScript project | Source files, build configuration, source maps and dependencies | Source may contain proprietary code and secrets |
| Local filesystem | Stores source, configuration and optional trace artifacts | Respect workspace trust, exclusions and user permissions |
| Webview | Renders graph and handles user interactions | Treat incoming messages and displayed values as untrusted data |

## 3. Inputs

- Workspace folders and source files.
- TypeScript project configuration and relevant build metadata.
- VS Code debug session lifecycle and supported DAP/debugger information.
- Runtime instrumentation events where enabled and supported.
- User capture, exclusion, redaction, retention and visualization settings.

## 4. Outputs

- Static codebase graph.
- Normalized runtime event stream.
- Correlated execution graph and trace history.
- Animated data-flow visualization.
- Value/event inspection details.
- Source navigation requests.
- Diagnostics, coverage notices and performance information.

## 5. Trust boundaries

### Extension host ↔ target runtime

Any instrumentation or process communication must be session-scoped, authenticated/validated where appropriate, bounded and cleaned up. Do not assume that an application process can safely accept arbitrary commands.

### Extension host ↔ webview

All messages must follow a versioned schema and be validated. Runtime values are untrusted input. The webview must not execute displayed values as code or HTML.

### Workspace ↔ extension

The workspace may contain malicious or malformed source, configuration and generated files. Respect workspace trust and do not execute project scripts merely to analyze source unless the user explicitly initiates a workflow that requires it.

### Local data ↔ remote services

Remote transmission is outside the default system boundary. Any future remote capability requires explicit consent and separate threat/privacy review.

## 6. Conceptual runtime sequence

1. Developer starts a supported VS Code debug session.
2. Extension observes session lifecycle and confirms compatibility.
3. Static analysis supplies the structural source model.
4. A configured collector begins gathering supported events for that session.
5. Event normalization validates and orders the events.
6. Correlation maps events to static source entities and labels confidence/provenance.
7. Graph projection updates the execution graph and retained timeline.
8. A presentation adapter sends bounded graph updates to the webview.
9. User selects, filters, pauses, replays or navigates to source.
10. Session end triggers collector shutdown, cleanup and trace retention/clearance behavior according to settings.

## 7. System boundary exclusions

The product does not own the application runtime, replace the debugger's execution controller, or guarantee observation of behavior outside the supported instrumentation boundary. Remote services and team collaboration are not assumed.
