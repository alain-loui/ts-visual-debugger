# 19 — Runtime Event and Correlation Model

- **Status:** Proposed domain contract for feasibility implementation.
- **Purpose:** Define how runtime observations will be represented without confusing source definitions, runtime occurrences, values and inferred relationships.

## 1. Modeling principles

1. A source function and an invocation of that function are different entities.
2. A value snapshot is an observation at a point in time, not a durable reference to the live object.
3. Equal primitive values do not prove common data lineage.
4. Object identity is distinct from object state at a given time.
5. A static relation is not evidence that the relation executed.
6. A missing event must remain missing; do not invent it from a plausible call graph.
7. Every event carries the capture method and confidence/provenance metadata.
8. Event and message contracts are versioned.

## 2. Core identifiers

| Identifier | Meaning | Lifetime |
|---|---|---|
| `sessionId` | One Flow Debugger trace session associated with a VS Code debug session | Session |
| `processId` | Target process identity as observed by the collector | Process |
| `threadId` | Target thread/worker identity where available | Thread |
| `sourceEntityId` | Stable identity of a file/function/variable source entity within a source-model version | Source-model version |
| `invocationId` | One actual invocation of a function | Invocation |
| `parentInvocationId` | Parent invocation where causality is known | Invocation relation |
| `asyncContextId` | Async execution context propagated by the runtime SDK | Async context |
| `objectId` | Runtime object identity assigned by the tracer | Process lifetime/weak identity map |
| `eventId` | Unique trace event identifier | Event |
| `sequence` | Monotonic per-process event ordering value | Session/process |
| `sourceModelVersion` | Source graph revision used for correlation | Source revision |

No single ID should be overloaded to mean source definition, invocation, object instance and event.

## 3. Event envelope

The following is a conceptual schema. The implementation must use a runtime validator and an explicit schema version.

```typescript
interface TraceEventEnvelope {
  schemaVersion: 1;
  sessionId: string;
  processId: string;
  threadId?: string;
  eventId: string;
  sequence: number;
  timestampMonotonicNs?: string;
  timestampWallClockMs?: number;
  eventType: TraceEventType;
  capture: {
    method: "instrumentation" | "dap-inspection" | "static-analysis";
    coverage: "observed" | "partial" | "inferred";
    instrumenterVersion?: string;
    sourceModelVersion?: string;
  };
  source?: SourceLocation;
  invocationId?: string;
  parentInvocationId?: string;
  asyncContextId?: string;
  payload: TraceEventPayload;
}
```

The actual wire schema should use discriminated payload types rather than an unrestricted `unknown` object. Raw runtime object references must never cross the IPC boundary.

## 4. Initial event taxonomy

| Event | Required information | Intended graph meaning |
|---|---|---|
| `function-enter` | source entity, invocation ID, parent when known | A function invocation began |
| `function-exit` | invocation ID, completion kind | Invocation returned, threw or yielded/closed where supported |
| `argument-bind` | invocation ID, parameter/source binding, value snapshot | A call argument was bound to a parameter |
| `return-value` | invocation ID, return site and bounded value snapshot | A function produced a return value |
| `variable-initialize` | variable source entity, assignment site, value snapshot | A variable received its initial value |
| `variable-write` | variable source entity, write site, value snapshot | A variable was updated |
| `object-mutation` | object ID, property key descriptor, mutation site and bounded value snapshot | A tracked object property changed |
| `branch-outcome` | branch source entity, selected outcome | A conditional path was selected |
| `exception` | exception type/name/message policy, source location and invocation | An exception was observed |
| `async-context` | async context ID and relation to parent context | Supported asynchronous continuation was correlated |
| `trace-gap` | reason, sequence range if known, affected coverage | Some trace information is unavailable or dropped |

The first spike may implement only function entry, function exit, argument and return observations. Remaining event types require individual syntax and semantics tests.

## 5. Evidence provenance

Every graph edge and event must carry one of the following evidence classes:

| Class | Meaning | Visual treatment requirement |
|---|---|---|
| `observed` | Directly captured from a supported runtime event | May be animated when the event occurs |
| `static` | Derived from source structure without runtime proof | Must look different from runtime traffic and must not pulse as executed flow |
| `inferred` | Correlated using partial evidence or a documented heuristic | Must be visibly marked as inferred |
| `unavailable` | The system knows the relationship/event cannot be observed in this mode | Must appear as a coverage limitation, not a graph edge implying certainty |

Evidence class must not be lost during aggregation, replay, graph layout or export.

## 6. Invocation and transfer semantics

### 6.1 Function calls

A function invocation receives a new `invocationId`. Where the instrumenter knows the active parent invocation, it records `parentInvocationId`. Recursive calls therefore create separate invocation occurrences even though they share a `sourceEntityId`.

### 6.2 Arguments and parameters

A supported call-site observation and callee parameter binding can be connected through a call occurrence ID. The edge represents an observed argument-to-parameter transfer, not a claim that every intermediate copy or alias was tracked.

### 6.3 Return values

A return observation is linked to its invocation. A caller-side assignment or use may be connected to that return when the instrumenter can establish the call-site relation. For async functions, the system must distinguish the returned Promise object from the later fulfilled/rejected outcome.

### 6.4 Variables

Variable initialization and writes are separate events. For a statement such as `const total = subtotal + tax`, the instrumenter can capture the assignment and its value. The exact lineage from `subtotal` and `tax` into `total` requires expression/read instrumentation or a static dependency correlation and must be labeled according to the evidence available.

### 6.5 Objects

A `WeakMap`-based identity registry may assign a tracer-local `objectId` without keeping the object alive. Each mutation has its own event and state snapshot. Proxies, accessors, native objects and mutations performed by uninstrumented dependencies may be partially visible or unsupported.

## 7. Safe value snapshots

A value snapshot should be a bounded descriptor, for example:

```typescript
interface ValueSnapshot {
  kind: "primitive" | "object" | "array" | "function" | "symbol" | "native" | "opaque";
  typeName?: string;
  primitive?: string | number | boolean | null;
  objectId?: string;
  displaySummary: string;
  properties?: Array<{
    key: string;
    value: ValueSnapshot;
    truncated?: boolean;
    redacted?: boolean;
  }>;
  truncated?: boolean;
  redacted?: boolean;
}
```

Required safeguards:

- never recursively serialize without depth, property-count and byte limits;
- detect cycles;
- avoid evaluating getters or invoking arbitrary methods for inspection;
- redact likely secrets before transport;
- never log raw values by default;
- treat property keys as data, not HTML;
- represent inaccessible/uninspectable values as opaque; and
- show truncation/redaction markers in the interface.

## 8. Event ordering and gaps

The initial implementation can guarantee monotonic ordering within one instrumented process by assigning `sequence` in the runtime SDK. Wall-clock timestamps are diagnostic only and are not sufficient for precise ordering. Multiple workers or processes require independent sequences and an explicit cross-process correlation model, which is outside the first support lane.

If a queue overflows, a process disconnects, or instrumentation is unavailable, the system emits or synthesizes a `trace-gap` record with a reason. A synthetic gap notice must not be confused with an observed application event.

## 9. Async causality

`AsyncLocalStorage` is the starting mechanism for carrying invocation context across supported asynchronous operations. If a custom callback or thenable loses context, the system must not invent a parent relation. An `AsyncResource` integration may be introduced for known callback boundaries after tests.

Promise lifecycle events must distinguish:

- Promise creation/return;
- fulfillment;
- rejection; and
- continuation execution.

The first implementation can provide partial async correlation. Complete asynchronous causality is not a release assumption.

## 10. Correlation pipeline

1. Validate schema version and session token.
2. Assign/verify process and sequence identity.
3. Resolve the source location through transformed and original source maps.
4. Resolve `sourceEntityId` against the active source-model version.
5. Associate invocation and parent invocation IDs.
6. Associate async context where evidence exists.
7. Create graph projections with evidence labels.
8. Retain the event under configured trace limits.
9. Publish a bounded graph patch to the webview.

If any step cannot establish a relation, retain the event with partial/unknown correlation instead of dropping it or inventing a connection.

