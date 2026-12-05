# FSP-007 Readiness Assessment

- **Assessment date:** 2026-12-05
- **Experiment:** FSP-007 — Secure and Bounded Runtime Transport
- **Status:** **READY FOR OWNER REVIEW; EXPERIMENT NOT AUTHORIZED**
- **Source basis:** Documents `18`, `19`, `20`, ADR-014, ADR-021, ADR-022, FSP-004 and FSP-006 evidence

## 1. Executive conclusion

FSP-007 should start with a Windows named pipe as the local transport candidate.

The transport must be:

- local-only;
- session-scoped;
- authenticated with a one-time token;
- length-framed;
- schema/size/rate validated;
- ordered within a connection;
- bounded by queue and frame budgets;
- fail-open for the application;
- visibly diagnostic for dropped or rejected records;
- isolated from the VS Code webview.

The webview must consume only a separate presentation contract and must never connect directly to the runtime transport or become an authority for runtime events.

## 2. Communication boundaries

### Target runtime to extension host

The instrumented Node.js process sends only bounded runtime event frames over the selected local IPC channel.

Required properties:

- process-owned client socket/pipe handle;
- launcher-issued session/process identifiers;
- one-time authentication token;
- protocol/schema version negotiation;
- per-process monotonic sequence;
- batching without reordering;
- bounded queue and retry behavior;
- fail-open disconnect handling.

### Extension host to Trace Store

Ingress validates and normalizes frames before retaining them.

The Trace Store owns history and ordered event storage. The transport does not own replay or graph state.

### Trace Store to Graph Engine

The Graph Engine consumes a bounded prefix or replay state. Transport delivery is not graph projection.

### Extension host to webview

The webview receives only presentation patches/view models derived by the Presentation Adapter.

It must not:

- accept runtime event protocol frames;
- issue arbitrary runtime commands;
- mint process/session identities;
- mutate raw event history;
- reconnect to the runtime socket;
- receive raw source strings or arbitrary object values.

## 3. Transport threat model

| Threat | Impact | Required control |
|---|---|---|
| Unauthorized local client | Spoofed session attribution | One-time token plus session/process binding |
| Oversized frame | Memory exhaustion | Per-frame byte limit and rejection |
| Malformed JSON/schema | Parser crash or invalid graph state | Strict framing plus runtime validator |
| Unknown event kind | Misinterpretation | Reject and count |
| Wrong session/process | Cross-session contamination | Bound connection identity and validate envelope |
| Wrong protocol/schema | Silent drift | Explicit handshake and fail-open disable |
| Event flood | CPU/queue exhaustion | Per-connection rate limit, bounded queue |
| Transport disconnect | Missing tail | Explicit gap diagnostic, uncertain/confirmed evidence |
| Malicious webview message | Runtime control | Separate presentation contract and allowlisted commands |
| Sensitive values | Data exposure | Target-side redaction and snapshot limits |
| Endpoint hijacking | Unauthorized listener or spoofing | Windows ACL/secure pipe name/session token |
| Reconnect with stale state | Duplicate or false sequence | Monotonic sequence and reconnect policy |
| Shutdown race | Unbounded tail | Flush budget and target-shutdown gap |

## 4. Authentication and ownership

The Launch Configuration Builder should issue:

- `sessionId`;
- `processId`;
- one-time token;
- endpoint name;
- protocol/schema version range.

The runtime SDK presents the token in an initial authenticated handshake.

The host:

- accepts only one active endpoint binding per session/process;
- validates token equality;
- binds the connection to `sessionId/processId`;
- rejects mismatched envelope identities;
- counts authentication failures without attributing them to the session.

Authentication failure may emit an `auth-failure` trace-gap only by ingress with uncertain certainty unless a more definitive sequence discontinuity exists.

## 5. Endpoint and process isolation

Initial platform:

- Windows first;
- named pipe under a session-specific name;
- no loopback TCP listener;
- no exposed web endpoint.

Future Unix support may use Unix-domain sockets with owner-only permissions.

The experiment must test:

- unrelated process connection;
- wrong token;
- wrong session/process;
- replayed token;
- sibling-session endpoint guess;
- worker/fork/cluster inheritance;
- child process that does not own the launched process token.

Unauthenticated traffic must never displace authenticated queue capacity.

## 6. Framing and validation

Recommended experiment framing:

- 4-byte little-endian payload length;
- bounded JSON payload;
- fixed handshake frame;
- bounded event batch frame;
- length/type/schema validation before parsing.

The runtime envelope must be validated for:

- protocol/schema version;
- session/process IDs;
- event ID uniqueness within scope;
- monotonic sequence;
- origin;
- payload kind;
- capture-completeness fields;
- source/correlation fields;
- bounded snapshot fields.

Unknown optional fields may be ignored for forward compatibility.

Unknown event kinds are rejected and counted.

Malformed payloads are rejected and counted. One malformed record must not terminate the connection or application.

## 7. Size and rate budgets

Budgets must be declared in the harness and remain experimental until FSP-010 evidence:

- maximum handshake size;
- maximum frame size;
- maximum events per batch;
- maximum snapshot bytes;
- maximum queue frame count;
- maximum queue bytes;
- maximum ingress rejection rate;
- maximum reorder window.

The harness must emit coverage accounting whenever limits are reached.

No production default is invented at readiness stage.

## 8. Backpressure policy

The proposed experiment policy is:

- target SDK queue remains bounded;
- batching delays only within a fixed flush window;
- queue full means dropping oldest or newest whole batch with explicit counts;
- application execution never waits indefinitely;
- drop detection emits a synthetic trace-gap;
- ingress never claims event loss unless a sequence hole or explicit drop counter proves it;
- reconnect never treats out-of-order frames as new application events.

The exact drop policy and reorder window are measured in FSP-007, not selected by assumption.

## 9. Reordering and trace gaps

Within one connection:

- batches preserve target sequence order;
- ingress may use a bounded sequence reorder window;
- sequence holes after the window emit trace-gap diagnostics;
- later frames may fill the hole and produce `gap-corrected`;
- trace gaps never fabricate application events;
- sequence gaps and transport disconnects remain distinct evidence.

Cross-process/thread ordering remains outside FSP-007 unless independently measured.

## 10. Reconnection

The experiment should test:

- collector unavailable at startup;
- disconnect after one batch;
- reconnect with same token;
- reconnect after queue overflow;
- stale replayed frame;
- sequence continuity;
- sequence hole;
- target shutdown;
- duplicate transport frame.

Reconnect is allowed only when:

- token and process binding remain valid;
- session/connection state remains in scope;
- sequence state can be verified;
- no ambiguous application event is synthesized.

## 11. Shutdown and cleanup

Shutdown tests:

- normal session termination;
- target exit;
- extension-host stop;
- collector disconnect;
- malformed handshake;
- incompatible handshake;
- host disposal.

Cleanup must remove:

- pipe endpoint;
- temporary configuration or token artifacts;
- SDK queues;
- reconnect timers;
- pending batches.

Target application should continue or exit normally according to its own code even if transport fails.

## 12. Sensitive-data handling

The runtime SDK must:

- redact sensitive keys before frames leave target process;
- enforce snapshot budgets;
- avoid raw object/reference transfer;
- never send arbitrary source text;
- never send executable payloads;
- never accept code-execution commands.

The webview receives presentation records only.

## 13. Harness plan

Create `spike/fsp-007/` with:

- named-pipe server and disposable target client;
- valid/invalid handshake cases;
- schema-valid and schema-invalid frames;
- oversized frame cases;
- malformed length prefixes;
- unauthenticated and wrong-session traffic;
- sustained high-frequency event producer;
- bounded queue implementation;
- disconnect/reconnect cases;
- shutdown/cleanup probes;
- machine-readable output and report.

No final production transport code is allowed.

## 14. Security test matrix

| Test | Expected result |
|---|---|
| Valid token/frame | Accepted |
| Wrong token | Dropped/count/auth-failure uncertain |
| Replay token | Rejected or one-shot binding failure |
| Wrong session | Dropped/count |
| Wrong process | Dropped/count |
| Unknown event kind | Rejected/count |
| Malformed JSON | Rejected/count |
| Oversized frame | Rejected/count |
| Zero/negative length | Rejected/count |
| Frame flood | Queue bounded/drop count/gap |
| Collector disconnect | SDK continues, bounded tail, gap |
| Reconnect gap | Deterministic reorder/gap correction |
| Incompatible version | SDK emission disabled, coverage notice |
| Webview direct connection | Not supported |
| Shutdown | Endpoint/resources cleaned |

## 15. Performance evidence plan

Measure:

- throughput events/second;
- accepted/dropped frames;
- queue depth;
- queue bytes;
- frame latency;
- reconnect recovery time;
- target process RSS/heap delta;
- host ingress RSS/heap delta;
- peak memory;
- application output/side-effect comparison;
- frame/schema rejection counts.

FSP-010 later sets release budgets. FSP-007 only reports measured values and identifies boundedness.

## 16. Acceptance criteria

FSP-007 may pass only if:

- local-only endpoint is verified;
- no unauthenticated frame is accepted;
- wrong session/process frames are rejected;
- malformed/oversized frames are rejected;
- schema/version mismatch fails safely;
- queues and frames stay within declared limits;
- sustained overload does not grow memory unbounded;
- dropped records produce visible diagnostics;
- sequence gaps never fabricate events;
- disconnect/reconnect behavior is deterministic;
- target application continues if transport fails;
- shutdown removes endpoint and temporary resources;
- webview receives no runtime authority or raw runtime protocol.

No universal cross-platform pass is claimed from a Windows-only experiment.

## 17. Risks

| Risk | Mitigation |
|---|---|
| Named-pipe ACL is weak or wrong | Session-specific name plus token and Windows ACL test |
| Queue grows under overload | Bounded queue and explicit drop policy |
| Reconnect duplicates events | Sequence identity and deduplication/reorder policy |
| Malformed frame parser hangs | Length cap and incremental parser limits |
| Authentication leaked via process arguments | One-time token should not be persisted; evaluate launch handoff |
| Webview is granted transport authority | Presentation-only contract |
| Target app latency rises | Batching and non-blocking queue |
| Gap becomes execution evidence | Synthetic gap-only diagnostic invariants |
| Version mismatch silently falls back | Handshake incompatibility disable emission |

## 18. Recommended implementation boundary

For FSP-007, implement only:

- a named-pipe server;
- a bounded target client;
- handshake and one-time token;
- length framing;
- payload validation;
- queue and rate limits;
- gap diagnostics;
- shutdown cleanup;
- machine-readable evidence.

Do not implement production Trace Store, Graph Engine or webview transport in this spike.

## 19. Stop point

FSP-007 readiness is complete. The transport experiment remains unexecuted and unauthorized until the user separately authorizes Prompt 11.
