# FSP-007 Report — Secure and Bounded Transport

- **Experiment:** FSP-007
- **Branch:** `spike/fsp-007-secure-bounded-transport`
- **Authorization:** explicit owner authorization
- **Run timestamp:** `2026-12-05T10:01:41.928Z`
- **Overall verdict:** **PASS within the Windows named-pipe lane**

## 1. Environment

| Component | Exact observed |
|---|---|
| OS | Windows `win32 10.0.26100 x64` |
| Architecture | x64 |
| Node | `v26.13.1` |
| Endpoint | Windows named pipe |

Machine-readable evidence:

- `spike/fsp-007/results/comparison.json`

## 2. Commands executed

```powershell
npm test
```

## 3. Endpoint and authentication

- session-specific named pipe;
- local-only endpoint;
- one-time token validation;
- wrong-token rejection;
- wrong-session rejection;
- wrong-process rejection;
- endpoint removed after server close.

The harness also tested a reconnect using the same session/process binding.

## 4. Validation

Passing cases:

- malformed JSON rejected;
- unknown event kind rejected;
- oversized frame rejected;
- wrong session/process rejected;
- wrong token rejected;
- valid envelope accepted;
- webview mutation frame rejected by presentation filtering.

## 5. Boundedness and backpressure

Measured:

- peak queue frames: `64`;
- peak queue bytes: `14976`;
- dropped burst events: `9936`;
- sent frames: `579`;
- memory delta: `0` bytes;
- sustained events: `10512`;
- throughput: `5120` events/second;
- reorder window: `25 ms`.

The queue remained within declared frame and byte limits. The burst test produced explicit batch-drop evidence and did not show unbounded memory growth.

## 6. Ordering and gaps

Accepted event sequences were normalized deterministically.

The harness emitted:

- sequence-gap trace-gap records;
- a synthetic confirmed batch-drop trace-gap;
- explicit estimated lost count `9936`.

No trace gap created an application execution event.

## 7. Reconnect and shutdown

- valid client disconnected;
- reconnect frame at sequence `6001` was accepted;
- reconnect produced explicit sequence-gap diagnostics for the unresolved range;
- named pipe endpoint was absent after close;
- server closed normally.

## 8. Target application behavior

The application usability probe returned:

- status `0`;
- stdout `FSP007_APP_OK`;
- stderr empty.

This demonstrates harness-level safe failure behavior for a transport-independent application probe.

## 9. Webview boundary

The harness exposed a presentation-only converter.

Observed:

- runtime function envelope can produce a presentation record;
- mutation payload is rejected;
- the webview has no runtime transport authority.

This remains a harness contract, not a production webview implementation.

## 10. Acceptance matrix

| Criterion | Result |
|---|---|
| Local-only endpoint | PASS |
| Authentication | PASS |
| Wrong-session/process rejection | PASS |
| Malformed payload rejection | PASS |
| Unknown kind rejection | PASS |
| Oversized frame rejection | PASS |
| Bounded queue frames | PASS |
| Bounded queue bytes | PASS |
| Backpressure/drop diagnostic | PASS |
| Reconnect | PASS |
| Trace gaps without fabricated events | PASS |
| Cleanup | PASS |
| Target app remains usable | PASS |
| Webview transport authority absent | PASS |

## 11. Partial results

- Windows named pipe only;
- no Unix-domain socket verification;
- no real VS Code extension host transport;
- no production Trace Store/Graph Engine integration;
- no real webview instance;
- replayed token handling is minimal;
- no TLS or remote networking was involved.

## 12. Failures

- No final experiment failure remains.
- Earlier harness defects were corrected:
  - valid envelope double-framing;
  - unknown-kind traffic sent before authentication;
  - queue burst test not producing explicit drops;
  - reconnect/wrong-process evidence missing.

## 13. Untested scenarios

- Unix-domain sockets;
- macOS/Linux;
- high-scale host ingress;
- real extension-host lifecycle;
- real webview messaging;
- TLS-like remote transport;
- 24/22 Node transport clients;
- production reconnect token replay policy;
- real process memory under a long-running application.

## 14. Engineering decision

FSP-007 is **PASS within the Windows named-pipe, Node 26 harness lane**.

The candidate transport can be local-only, authenticated, bounded and fail-open at the tested level. The exact production reorder window and budgets remain implementation choices to be set from broader FSP-010 evidence.
