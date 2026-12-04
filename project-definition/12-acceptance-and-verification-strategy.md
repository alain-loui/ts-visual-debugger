# 12 — Acceptance and Verification Strategy

## 1. Verification principles

- Every requirement must be linked to one or more verification methods.
- A passing build or generated code is not proof of product correctness.
- Runtime capture must be tested against known fixtures with expected event traces.
- Tests must validate the difference between observed, static and inferred relationships, and that unavailable observation is represented as a coverage state rather than a relationship.
- Performance, privacy and compatibility are release criteria, not post-release polish.

## 2. Verification layers

### Unit tests

Test pure domain logic such as event validation, sequence ordering, graph projection, correlation rules, filtering, serialization limits and trace reconstruction.

### Property-based tests

Use a property-based testing library such as `fast-check` (candidate) to test invariants across generated event sequences and graph operations. Examples:

- Event sequence normalization is deterministic for valid input ordering constraints.
- Replaying a trace to a cursor produces the same graph state as rebuilding from the same prefix.
- Adding an unrelated session's event cannot mutate another session's graph.
- Bounded serialization terminates on circular object structures.
- Filtering does not invent nodes or edges.
- A static edge is never upgraded to observed solely by rendering.

### Integration tests

Test module contracts, event transport, extension-host-to-webview messages, session lifecycle, cleanup and source navigation.

### VS Code extension tests

Run the extension in a real VS Code test host to verify activation, commands, views, debug-session observation, configuration and lifecycle behavior.

### Runtime fixture tests

Create deterministic TypeScript fixture applications covering:

- nested synchronous function calls;
- argument and return-value transfer;
- local variable updates;
- object mutation and aliasing;
- conditional branches;
- thrown/caught exceptions;
- promise and async/await chains;
- recursion;
- closures;
- CommonJS and ESM;
- source maps and compiled TypeScript;
- unsupported or intentionally uninstrumented cases.

For each fixture, maintain expected event traces and documented capture limitations.

### Performance and stress tests

Measure baseline versus instrumented execution, event throughput, memory growth, queue pressure, graph update time and webview responsiveness. Include large codebase and high-frequency event scenarios.

### Security and privacy tests

Validate redaction, exclusion rules, webview message schemas, content security policy, safe value rendering, storage cleanup, no unexpected network requests and no source-tree mutation.

### Manual usability tests

Ask developers to perform representative tasks such as following a value through a layered service call, identifying a mutation, finding the source of an exception and replaying a captured path.

## 3. Requirement traceability

Maintain a traceability matrix during feature specification and implementation:

| Requirement ID | Feature spec | Implementation area | Verification evidence | Status |
|---|---|---|---|---|
| FR-xxx / NFR-xxx | `.kiro/specs/<feature>/` | Source modules | Test/report/manual evidence | Not started |

No requirement should be marked complete without evidence and review.

## 4. Definition of Done

A feature is complete only when:

1. Its approved requirements and acceptance criteria are satisfied.
2. Its design and implementation match the recorded architecture decisions.
3. Relevant automated tests pass.
4. Regression, security, privacy and performance checks appropriate to the change pass.
5. Unsupported cases and limitations are documented.
6. User-facing documentation is updated.
7. Changes are reviewed and committed in the agreed branch workflow.
8. No known blocker or unapproved scope change is hidden.

## 5. Release acceptance

A release candidate must pass the supported environment matrix, end-to-end fixture suite, performance budgets, security/privacy review, VSIX installation test, user documentation review and manual end-to-end debugging demonstration.
