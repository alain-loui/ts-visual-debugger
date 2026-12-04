# 11 — Risk Register

Risk ratings are provisional and must be updated as experiments provide evidence.

| ID | Risk | Likelihood / impact | Mitigation and evidence required |
|---|---|---|---|
| R-01 | Runtime instrumentation conflicts with the active debugger. | High / High | Run a debug coexistence spike early; prefer supported integration; do not fork/replace js-debug without evidence. |
| R-02 | Captured events do not provide complete data lineage. | High / High | Define a supported event matrix; label observed/inferred/unavailable coverage; never claim universal capture. |
| R-03 | Instrumentation changes timing or application behavior. | High / High | Make capture opt-in/configurable; isolate instrumentation; benchmark; compare fixture outputs and behavior. |
| R-04 | Transformed code maps incorrectly to TypeScript source. | Medium / High | Build source-map fixtures and navigation tests across supported build pipelines. |
| R-05 | Async callbacks/promises lose causal context. | High / High | Prototype async correlation; document unsupported contexts; avoid fabricated edges. |
| R-06 | Graph becomes unreadable on large workspaces. | High / Medium | Hierarchical views, clustering, filtering, virtualization and focus mode; test large fixtures. |
| R-07 | High event volume overwhelms extension host or UI. | High / High | Bounded queues, batching, backpressure, sampling options, worker/process isolation where justified. |
| R-08 | Sensitive data is exposed in UI, logs or persisted traces. | Medium / Critical | Local-first design, redaction before webview/storage, safe serialization, security tests and clear consent. |
| R-09 | User project files are modified by instrumentation. | Medium / High | Prefer temporary/out-of-tree artifacts; require explicit consent for any build integration; cleanup and recovery tests. |
| R-10 | VS Code/API changes break integration. | Medium / Medium | Version matrix, compatibility CI, documented minimum versions and regression tests. |
| R-11 | Agent-generated code or specs drift from requirements. | Medium / High | Steering, traceability, human review, acceptance checks and documented decisions. |
| R-12 | Hackathon rules or dates are misunderstood. | Medium / Medium | Treat supplied page as a snapshot; re-check official rules before submission; don't assume late eligibility. |

## Risk handling rules

- High and critical risks require explicit tests or mitigations before the affected capability is called production-ready.
- Security/privacy risks cannot be waived merely to improve the demo.
- Unknown risks must remain visible; do not convert uncertainty into a low rating without evidence.
- Risk acceptance must be documented with owner, rationale, residual risk and review date.

## Additional risks identified during technical feasibility review

| ID | Risk | Likelihood / impact | Mitigation and evidence required |
|---|---|---|---|
| R-13 | Node module customization hooks change stability or behavior because the API is Release Candidate. | Medium / High | Isolate behind `InstrumentationAdapter`; validate version matrix; retain a fallback strategy; do not silently claim support. |
| R-14 | TypeScript 7 compiler API transition breaks static analysis or transformer assumptions. | High / High | Use `CompilerAdapter`; compare TS6 compatibility and TS7.1 API; pin tested versions and isolate beta support. |
| R-15 | Runtime preload ordering conflicts with js-debug or user loaders. | Medium / Critical | Test normal debugger startup, `runtimeArgs` and loader chaining; fail safely; do not overwrite `NODE_OPTIONS`. |
| R-16 | Transformed source maps compose incorrectly through multiple compiler/bundler stages. | High / High | Limit first support lane to tested maps; maintain nested-map fixtures; surface generated/unknown locations when mapping fails. |
| R-17 | Instrumentation captures sensitive values or triggers getters/proxies while snapshotting. | Medium / Critical | Bounded, descriptor-based snapshots; avoid invoking getters; redact before IPC; security/property tests. |
| R-18 | Local event transport is spoofed or overwhelmed. | Low-Medium / High | One-time session token, local-only IPC, schema and size validation, bounded queues, backpressure and disconnect tests. |
