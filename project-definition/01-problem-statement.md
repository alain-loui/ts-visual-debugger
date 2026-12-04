# 01 — Problem Statement

## 1. Problem

Developers debugging a TypeScript application commonly work with a source editor, breakpoints, a call stack, scopes, variables and a debug console. These tools are useful for inspecting a selected execution point, but they do not inherently provide a continuous, codebase-wide visual explanation of how values move through files, functions, objects and execution paths over time.

As an application grows, a developer may need to manually follow a value across controller, service, repository, utility, event-handler and asynchronous boundaries. The developer must repeatedly navigate files, step through calls, inspect scopes, remember previous values and reconstruct relationships mentally.

This makes complex execution difficult to understand, especially when multiple functions, shared objects, callbacks, promises and branches participate in one workflow.

## 2. Who experiences the problem

The primary affected users are TypeScript developers who need to understand unfamiliar, large, layered or asynchronous applications. This includes maintainers diagnosing defects, developers onboarding to an existing codebase, and engineers investigating unexpected data transformations or control flow.

## 3. Why existing workflows can be insufficient

Traditional debugging views are usually centered on the current execution location and the debugger's available stack/scope information. A developer can inspect individual values, but must often reconstruct the wider relationships and history themselves.

Static code navigation can show declarations, references, imports and potential call relationships. It cannot by itself prove which path was taken or what values actually flowed at runtime.

The product opportunity is to combine static code understanding with runtime observations and present the relationship between them in a single navigable experience.

## 4. Consequences of the problem

- Developers spend time manually tracing values and jumping between files.
- Relationships between modules and functions can be hard to retain mentally.
- Previous value states and transformations can be difficult to compare.
- Asynchronous execution and callback chains make causality harder to follow.
- Developers unfamiliar with a codebase may struggle to understand its real execution path.

These are the problems the product is intended to address; their frequency and impact should be validated with representative developer workflows and usability studies.

## 5. Desired change

During a supported debug session, developers should be able to see a graph of the project and its active execution, follow animated connections representing observed calls or data transfers, inspect the associated values and source locations, and move through execution history.

## 6. Problem boundaries

The product is not intended to replace the TypeScript compiler, a general-purpose profiler, a static-only architecture diagrammer, or the underlying JavaScript runtime debugger. It is an additional debugging and execution-understanding layer.

It must not imply that every value assignment, native operation, cross-process transfer or runtime behavior can always be observed. Coverage depends on the instrumentation and runtime integration supported by the product.
