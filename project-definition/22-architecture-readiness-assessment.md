# 22 — Architecture Readiness Assessment

- **Status:** **NOT IMPLEMENTATION-READY**
- **Date:** 2026-12-05

## 1. Component readiness

| Component | Readiness |
|---|---|
| VS Code session/DAP integration | READY within Node 26 direct launch scope |
| Launch configuration clone | READY within direct Node lane |
| Module hooks | CONSTRAINED; Node 26/24/22 CLI and Node 26 CJS debugger evidence |
| Runtime event capture | READY for narrow direct-call/argument lane |
| Source maps | READY for CJS external/inline Node 26 lane |
| Async correlation | READY for supported main-thread lane |
| Local transport | CONSTRAINED; Windows named pipe Node 26 harness only |
| Static compiler adapter | READY for TypeScript 5.9/6 compatibility lane |
| Trace Store | DESIGN-ONLY; replay implementation unverified |
| Graph Engine | DESIGN-ONLY; synthetic replay evidence only |
| Presentation/renderer | BENCHMARK-ONLY |
| Webview | NOT TESTED |
| Worker/child isolation | NOT READY |
| Mutation/deep capture | NOT READY for stress workload |

## 2. Architecture revision required

No broad architecture rewrite is required.

Required narrow-scope changes:

- add explicit process/thread ownership guards;
- keep mutation/deep capture disabled by default;
- keep DAP separate from continuous runtime capture;
- keep static, runtime and presentation contracts separate;
- keep Graph Engine independent of Trace Store ownership;
- keep webview presentation-only;
- make unknown/unavailable states explicit.

## 3. Implementation baseline recommendation

When authorized, begin with:

- direct Node launch coordinator;
- DAP observer;
- narrow bootstrap/guard;
- static source model adapter;
- overview/argument runtime capture;
- local transport;
- Trace Store;
- Graph Engine prefix projection;
- presentation contract;
- minimal webview shell.

Defer production mutation/deep capture, worker/child support, browser targets and broad bundler support.
