---
inclusion: always
---
# Technology and Technical Constraints

## Current baseline

- Primary language: TypeScript.
- Platform: Visual Studio Code extension API.
- Initial target runtime: Node.js TypeScript applications.
- Static source analysis: TypeScript Compiler API is the preferred baseline.
- Debug integration: complement the existing VS Code JavaScript/Node.js debugger first; DAP and VS Code debug APIs are the initial integration surfaces to investigate.
- Custom interface: VS Code Webview is preferred; React + TypeScript is the current UI framework preference.
- Visualization: evaluate SVG and Canvas/hybrid rendering using measured graph scale and interaction requirements.
- Architecture: modular TypeScript extension; no microservices unless evidence justifies separate processes/services.

## Provisional items

Runtime instrumentation method, Inspector coexistence, source-map strategy, exact graph layout engine, animation library, test runner, build system, supported version matrix and trace storage strategy are not frozen. Validate them with technical spikes and record decisions.

## Critical technical constraints

- Standard debugger controls must remain usable.
- DAP data alone must not be assumed to reveal every assignment or data transfer.
- Runtime instrumentation must be session-scoped, reversible, measurable and safe.
- Do not silently rewrite user source files.
- Source maps must map transformed execution back to original TypeScript wherever supported.
- All event/value queues and trace retention must be bounded.
- Static, observed and inferred evidence must remain distinct.
- Source and runtime values remain local by default; no remote transmission by default.

## References

Consult `project-definition/09-technical-baseline.md` and `10-assumptions-constraints-and-open-questions.md` before choosing implementation details.
