# Tasks — Runtime Observation Feasibility

> Do not execute production implementation from this list. These tasks produce a disposable feasibility harness and evidence report.

- [ ] 1. Create a deterministic TypeScript fixture workspace
  - [ ] 1.1 Add nested calls, recursion, arguments/returns, local updates, object mutation, async/await and exception paths.
  - [ ] 1.2 Add CommonJS and ESM compiled outputs with source maps.
  - [ ] 1.3 Record baseline outputs, side effects, memory and execution-time methodology.

- [ ] 2. Build the minimal VS Code DAP observer harness
  - [ ] 2.1 Register the debug tracker factory for the detected Node debugger type.
  - [ ] 2.2 Record session lifecycle and an allowlist of DAP message metadata.
  - [ ] 2.3 Verify breakpoints, pause, continue, stepping, stack and variables against an uninstrumented baseline.
  - [ ] 2.4 Document which details are not observable through DAP alone.

- [ ] 3. Prototype non-persistent trace launch configuration
  - [ ] 3.1 Select an existing direct-Node launch configuration.
  - [ ] 3.2 Clone it in memory and append the bootstrap through Node runtime arguments.
  - [ ] 3.3 Preserve the existing debug type and all unrelated settings.
  - [ ] 3.4 Verify that `launch.json` is unchanged and debugger-owned `NODE_OPTIONS` is not overwritten.

- [ ] 4. Prototype the Node bootstrap and module hook
  - [ ] 4.1 Create a bootstrap loaded before the application entry point.
  - [ ] 4.2 Register a synchronous module load hook and delegate to the next loader.
  - [ ] 4.3 Filter eligible project modules and exclude dependencies/generated files.
  - [ ] 4.4 Verify CommonJS and ESM separately, including interaction with js-debug startup.
  - [ ] 4.5 Verify safe failure and hook cleanup.

- [ ] 5. Prototype the runtime instrumentation SDK
  - [ ] 5.1 Compare JavaScript and TypeScript AST transformation approaches.
  - [ ] 5.2 Implement function entry/exit events with unique invocation IDs.
  - [ ] 5.3 Add argument/parameter and return observations.
  - [ ] 5.4 Add variable and object mutation events only after semantics tests are defined.
  - [ ] 5.5 Add a bounded snapshot serializer and default redaction.

- [ ] 6. Prototype local event transport
  - [ ] 6.1 Create session-scoped local IPC endpoint and one-time token.
  - [ ] 6.2 Add schema validation, payload limits and queue limits.
  - [ ] 6.3 Add batching/backpressure and disconnect handling.
  - [ ] 6.4 Verify a collector failure does not crash the target application.

- [ ] 7. Validate source-map composition
  - [ ] 7.1 Read the fixture's original JavaScript-to-TypeScript source map.
  - [ ] 7.2 Generate a map for the runtime transform and compose the mapping chain.
  - [ ] 7.3 Verify source locations for every emitted event.
  - [ ] 7.4 Verify clear behavior for missing/invalid maps.

- [ ] 8. Validate asynchronous context
  - [ ] 8.1 Add AsyncLocalStorage-based invocation context.
  - [ ] 8.2 Test Promise, async/await, timer and callback fixtures.
  - [ ] 8.3 Test a custom thenable/context-loss case.
  - [ ] 8.4 Record where AsyncResource or an explicit unknown relation is required.

- [ ] 9. Compare TypeScript compiler adapters
  - [ ] 9.1 Build a compiler-neutral source-model interface.
  - [ ] 9.2 Test TypeScript 6 API through the compatibility package.
  - [ ] 9.3 Test TypeScript 7.1 Beta's programmatic API in an isolated adapter.
  - [ ] 9.4 Record syntax, semantic-query, incremental-update and lifecycle differences.

- [ ] 10. Benchmark the graph-rendering options
  - [ ] 10.1 Generate deterministic small, medium and dense graph fixtures.
  - [ ] 10.2 Compare SVG, Canvas and hybrid rendering.
  - [ ] 10.3 Measure update latency, interaction responsiveness and memory.
  - [ ] 10.4 Recommend a renderer and layout approach based on evidence.

- [ ] 11. Measure end-to-end overhead and behavior preservation
  - [ ] 11.1 Compare uninstrumented, function-level and data-flow capture runs.
  - [ ] 11.2 Compare outputs, side effects, execution time, memory and event count.
  - [ ] 11.3 Test event bursts and transport failure.
  - [ ] 11.4 Publish measured results and define proposed beta performance budgets.

- [ ] 12. Produce the feasibility decision report
  - [ ] 12.1 Mark every experiment pass, partial or fail with supporting evidence.
  - [ ] 12.2 Update the support matrix and risk register.
  - [ ] 12.3 Update architecture decision records with selected or rejected approaches.
  - [ ] 12.4 Recommend whether the first production feature spec can proceed.
