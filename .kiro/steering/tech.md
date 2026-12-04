---
inclusion: always
---
# Technology and Technical Constraints

## Current baseline

- Primary implementation language: TypeScript.
- Platform: Visual Studio Code Desktop extension API.
- Initial runtime target: local Node.js applications written in TypeScript.
- Debugger direction: complement the existing VS Code JavaScript debugger; do not replace it initially.
- Debug observation: use VS Code debug-session APIs and the read-access `DebugAdapterTracker` for DAP state; do not assume DAP exposes every assignment or transfer.
- Runtime data flow: use a separate, opt-in, session-scoped instrumentation channel; no second Inspector session by default.
- The runtime event protocol and the webview presentation protocol are separate versioned contracts; the webview never consumes the raw runtime event stream (ADR-022).
- Static analysis: use a compiler-neutral `CompilerAdapter`; evaluate TypeScript 6 API compatibility and TypeScript 7.1 API separately.
- Custom interface: VS Code Webview with React + TypeScript is preferred.
- Visualization: evaluate SVG, Canvas and hybrid rendering using measured graph scale and interaction requirements.
- Architecture: modular TypeScript extension; no microservices unless evidence justifies separate processes/services.

## Provisional items

The runtime bootstrap mechanism, use of Node `module.registerHooks()`, transformer/parser stack, source-map composition, minimum Node version, TypeScript compiler adapter, exact graph renderer/layout engine, trace persistence and supported launch matrix are not frozen. Node synchronous module hooks are currently documented as Release Candidate. TypeScript 7.1's new API was announced in beta; isolate it behind an adapter until stable and validated.

## Critical technical constraints

- Standard debugger controls must remain usable.
- DAP data must not be assumed to reveal every assignment or data transfer.
- Do not attach a second Inspector session by default.
- Runtime instrumentation must be session-scoped, reversible, measurable and safe.
- Do not silently rewrite user source files or overwrite debugger-managed `NODE_OPTIONS`.
- Source maps must map transformed execution back to original TypeScript wherever supported.
- All event/value queues and trace retention must be bounded.
- Static, observed and inferred evidence must remain distinct; unavailable observation is a coverage state, never a relationship.
- Source and runtime values remain local by default; no remote transmission by default.
- Runtime events sent to the webview must be schema-validated and sanitized.

## References

Consult `project-definition/17-technical-feasibility-assessment.md`, `18-system-architecture.md` and `20-feasibility-spike-plan.md` before implementation decisions.
