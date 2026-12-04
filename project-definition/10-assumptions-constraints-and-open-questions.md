# 10 — Assumptions, Constraints and Open Questions

## 1. Working assumptions

| ID | Assumption | Validation required |
|---|---|---|
| A-01 | The first supported user environment is VS Code Desktop. | Confirm supported VS Code baseline |
| A-02 | Node.js TypeScript applications are the first runtime target. | Confirm runtime/module/build support matrix |
| A-03 | The product should complement the existing JavaScript debugger initially. | Validate debug API/DAP integration and coexistence |
| A-04 | TypeScript Compiler API can provide the initial static source model. | Validate workspace scale, project references and incremental updates |
| A-05 | A webview is the most flexible host for the required graphical interface. | Validate interaction, security and performance |
| A-06 | Source and runtime values should remain local by default. | Validate storage, diagnostics and any future remote feature |
| A-07 | The graph needs both a codebase overview and a focused runtime view. | Validate with user workflows |

## 2. Constraints

- The product must operate within VS Code extension-host and webview lifecycle constraints.
- The normal debugger must remain usable.
- Runtime instrumentation can change timing and behavior; the product must disclose and measure this.
- JavaScript/TypeScript runtime behavior is dynamic; static analysis cannot prove every executed path.
- Different Node.js versions, CommonJS/ESM, transpilers, bundlers and source maps may affect instrumentation.
- Captured values can contain secrets and personally identifiable or proprietary data.
- Large workspaces and high-rate event streams require bounded memory and graph updates.
- Public release and the supplied hackathon context require a public repository, open-source license and `.kiro` project directory; event eligibility is time- and rule-dependent.

## 3. Open technical questions

### OQ-01 — Can detailed instrumentation coexist with js-debug?

Determine whether the selected runtime instrumentation mechanism can operate alongside the active VS Code JavaScript debugger without competing for exclusive runtime/debug protocol access or interfering with breakpoints and stepping.

### OQ-02 — What is the safest initial instrumentation mechanism?

Compare source transformation, runtime loader/preload hooks and debugger protocol observations. Evaluate CommonJS, ESM and compiled TypeScript.

### OQ-03 — What is the supported event coverage?

Define which function, variable, object, branch, exception and asynchronous events can be captured reliably, and which need to be labeled unsupported or inferred.

### OQ-04 — How are transformed locations mapped to original TypeScript?

Establish source-map generation, chaining and navigation behavior for supported build systems.

### OQ-05 — How are runtime values represented safely?

Define object identity, circular references, getters, proxies, large collections, functions, symbols, native values and sensitive-value redaction.

### OQ-06 — What is the trace retention model?

Choose event-buffer limits, snapshot strategy, persistence defaults, cleanup and export behavior.

### OQ-07 — Which graph renderer scales appropriately?

Benchmark SVG, Canvas and hybrid approaches against representative graph sizes and interaction requirements.

### OQ-08 — How is whole-codebase context kept navigable?

Validate hierarchy, clustering, layout stability, filtering and graph virtualization.

### OQ-09 — Which build configurations are supported first?

Select a narrow, testable compatibility matrix for Node.js version, module mode, TypeScript target, bundler/transpiler and source-map settings.

### OQ-10 — What release performance budgets are acceptable?

Establish baseline workloads, capture-mode overhead, memory ceilings and acceptable UI latency before beta.

### OQ-11 — What is the product name and open-source license?

Confirm final branding and select a license after considering intended use, contributions, dependencies and distribution requirements.

### OQ-12 — What is the final Devpost category and demo format?

Choose a category only after a working product and judging narrative are clear. Ensure the installable extension can be evaluated from public repository/release instructions.

## 4. Required feasibility spikes before feature implementation

1. **Debug integration spike:** observe a VS Code Node.js debug session and confirm that standard controls remain unchanged.
2. **Instrumentation spike:** capture a minimal function-entry/exit and argument/return trace from a TypeScript fixture.
3. **Source-map spike:** navigate from an instrumented event back to the original `.ts` file and correct line/column.
4. **Async spike:** determine which promise/async context transitions can be correlated accurately.
5. **Performance spike:** compare instrumented and uninstrumented fixture workloads.
6. **Webview spike:** render a small graph, receive versioned messages and validate selection/source-navigation flow.

Each spike must produce code or a reproducible experiment, findings, limitations and a decision record. Do not convert assumptions into implementation facts without evidence.
