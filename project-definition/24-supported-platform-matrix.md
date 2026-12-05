# 24 — Supported Platform Matrix

| Platform | Status | Evidence scope |
|---|---|---|
| Windows x64 | Supported for tested narrow lane | VS Code 1.149.0, Node 26.13.1 direct launch |
| Windows Node 24 CJS/ESM CLI | Partial | module/fixture CLI only, debugger lane untested |
| Windows Node 22 CJS/ESM CLI | Experimental/partial | module/fixture CLI only, debugger lane untested |
| macOS | Not tested | no evidence |
| Linux | Not tested | no evidence |
| Direct Node launch | Narrow pass | FSP-002/FSP-003/FSP-004 |
| npm/pnpm/yarn launch | Not tested | excluded |
| Attach launch | Not tested | excluded |
| CJS | Narrow pass | module, runtime, source-map and js-debug Node 26 lanes |
| ESM | Partial | runtime and hook CLI passed; source-map/debugger integration untested |
| worker threads | Not ready | FSP-002/003 partial propagation evidence |
| child processes/fork/cluster | Not ready | ownership behavior unverified |
| named pipe | Narrow pass | Node 26 Windows harness |
| Unix socket | Not tested | excluded |

The matrix is not a release support promise.
