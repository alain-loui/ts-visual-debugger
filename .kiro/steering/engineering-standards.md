---
inclusion: always
---
# Engineering Standards

1. Work from approved requirements and recorded architecture decisions. Do not invent missing requirements.
2. Prefer correctness, clarity, security, maintainability and measured performance over speed or visual polish.
3. Keep modules cohesive and interfaces explicit. Avoid hidden cross-module coupling.
4. Keep graph/event domain logic independent from VS Code UI and webview rendering.
5. Preserve event provenance and source mapping; never fabricate runtime events or data values.
6. Handle cancellation, errors, resource cleanup and debug-session termination explicitly.
7. Bound queues, object/value serialization, history and memory consumption.
8. Never silently modify the user's source files or run project scripts during passive analysis without a user-initiated operation and documented reason.
9. Treat source code, workspace configuration and runtime values as untrusted and potentially sensitive.
10. Add tests with implementation; test failure modes and unsupported scenarios, not only happy paths.
11. Do not add dependencies without a clear need, maintenance/security review and license compatibility check.
12. Keep documentation and requirement traceability current.
13. Do not mark a task complete solely because an agent generated code. Run verification and review the evidence.
14. Do not make claims about complete data-flow capture or performance without measured support.
15. Record material design changes in `project-definition/14-decision-log.md` and update affected documents/specs.
