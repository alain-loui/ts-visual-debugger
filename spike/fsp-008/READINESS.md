# FSP-008 Readiness Assessment

- **Assessment date:** 2026-12-05
- **Experiment:** FSP-008 — TypeScript Compiler API Feasibility
- **Status:** **READY FOR OWNER REVIEW; EXPERIMENT NOT AUTHORIZED**
- **Source basis:** Documents `09`, `17`, `18`, `19`, `20`, ADR-004, ADR-012, ADR-015 and ADR-019

## 1. Executive conclusion

FSP-008 should evaluate a compiler-neutral `CompilerAdapter`, not bind the graph or runtime protocol to a concrete TypeScript API.

The likely first lane is:

- TypeScript 6 compatibility API for stable baseline analysis;
- TypeScript 7.1 Beta API isolated behind an optional adapter;
- no production dependency on beta APIs;
- static analysis separate from runtime AST transformation.

The experiment must not interpret compiler declarations or symbols as evidence that code executed.

## 2. Required source-model capabilities

The source model needs:

- file/module nodes;
- declaration boundaries;
- function/method/constructor nodes;
- class nodes;
- nested function nodes;
- imported and exported symbols;
- lexical scopes;
- source spans;
- overload identities;
- project references;
- multi-root workspace identity;
- source-model version handoff.

AST structure is static structure only. It cannot prove runtime invocation or data flow.

## 3. TypeScript 6 compatibility lane

The experiment should use `@typescript/typescript6` or the selected compatible package.

Test:

- `createProgram`;
- `createSourceFile`;
- AST traversal;
- checker/type queries;
- symbol resolution;
- alias resolution;
- imports/exports;
- project references;
- `tsconfig` options;
- incremental APIs;
- source spans;
- diagnostics;
- resource disposal.

The adapter must not leak TypeScript-specific nodes or symbol objects into graph/event domain types.

## 4. TypeScript 7.1 Beta lane

The experiment should isolate beta API usage through an adapter.

Candidate surfaces include:

- `typescript/sync`;
- `typescript/async`;
- `typescript/fs`;
- redesigned AST entry points.

Before any pass verdict:

- confirm current package/API surface;
- record exact beta package version;
- test stable parsing and program construction;
- test required semantic queries;
- test project references;
- test incremental update behavior;
- test resource disposal;
- test missing or renamed APIs.

Beta use remains isolated and must not become a production minimum.

## 5. AST construction

AST tests should verify:

- source file parse;
- function declarations;
- arrow functions;
- class methods;
- constructors;
- nested functions;
- anonymous functions;
- overload declarations;
- async functions;
- generators;
- decorators or unsupported syntax if present;
- control-flow nodes;
- declaration nodes.

The AST must be mapped to `sourceEntityId`, not keyed by raw offset.

## 6. Symbol resolution

Symbol resolution tests should cover:

- local declarations;
- imports;
- re-exports;
- barrel modules;
- alias imports;
- class methods;
- overloads;
- merged declarations;
- namespace declarations;
- same-name siblings;
- global symbols.

The adapter must distinguish:

- static symbol identity;
- runtime source entity;
- runtime invocation;
- call occurrence.

## 7. Type information

Type queries are useful for static model extraction but must not be presented as runtime values.

Test:

- parameter and return types;
- primitive vs object types;
- union types;
- generics;
- aliases;
- interface/class inheritance;
- inferred types;
- `unknown` and `any`;
- type resolution across project references.

No inferred type is runtime evidence.

## 8. Scope and declarations

The model must represent:

- module scope;
- class scope;
- function scope;
- block scope;
- lexical nesting;
- declaration-to-symbol ownership;
- declaration spans;
- same-name sibling disambiguation.

Nested functions need stable lexical discriminator paths.

## 9. Imports, exports and static relations

Test static relation extraction for:

- import declarations;
- named exports;
- default exports;
- re-exports;
- dynamic imports;
- CommonJS imports;
- ESM imports;
- unresolved modules;
- external packages;
- project references.

These relations remain static evidence and must never animate as observed execution.

## 10. Control flow

Assess, but do not overpromise:

- branch source entities;
- loop source entities;
- return paths;
- throw paths;
- switch/case mapping;
- try/catch/finally;
- async continuation source positions.

Control-flow analysis is static possible-flow evidence. Runtime branch outcome remains instrumentation evidence.

## 11. Function boundaries

Function entity extraction should distinguish:

- declaration;
- expression;
- arrow;
- method;
- constructor;
- getter;
- setter;
- overload;
- anonymous function;
- nested function.

The source identity algorithm must use lexical nesting plus stable discriminator, not raw offsets.

## 12. Source locations

Source location tests should include:

- file, line and column;
- declaration span;
- body span;
- parameter span;
- nested span;
- generated-only location;
- identical basenames;
- workspace-relative paths;
- multi-root workspaces;
- stale source model.

Spans are attributes, never keys.

## 13. Incremental analysis

FSP-008 should test:

- initial build;
- single-file edit;
- addition/removal of file;
- tsconfig edit;
- project-reference edit;
- symbol rename;
- incremental symbol/type invalidation;
- supersession to a new `sourceModelVersion`;
- bounded model retention;
- resource disposal.

Incremental behavior should preserve immutable historical models.

## 14. tsconfig variations

Test:

- CommonJS;
- NodeNext ESM;
- JSX projects;
- project references;
- composite projects;
- noEmit;
- outDir/rootDir;
- sourceMap settings;
- exclude/include;
- type-only imports;
- generated excluded directories;
- multi-config workspace.

Unsupported or ambiguous project setup must produce an explicit analysis diagnostic.

## 15. Compiler-derived identity mapping

Map compiler entities to existing contracts:

- source entity ID: `(sourceModelVersion, localId)`;
- overload discriminator;
- anonymous function discriminator;
- workspace/file root qualification;
- lexical nesting;
- source spans;
- cross-version re-resolution only explicit.

No runtime identity may be minted by the compiler adapter.

Runtime SDK identities are:

- process;
- thread;
- invocation;
- call occurrence;
- object;
- async context;
- promise.

## 16. AST runtime truth boundary

AST analysis must never claim:

- a static call executed;
- a branch executed;
- an object mutated;
- a function was invoked;
- a promise resolved;
- an async parent is known.

These are runtime observations or coverage states.

## 17. Fixture matrix

| Fixture | Required coverage |
|---|---|
| ordinary modules | files, imports, exports, functions |
| overload | symbol and overload discriminators |
| nested functions | lexical nesting identity |
| anonymous function | stable compiler-node discriminator |
| classes | declaration, methods, constructor, inheritance |
| generics | type/identity separation |
| aliases/barrels | symbol resolution |
| project references | program/update behavior |
| ESM/CJS | module resolution |
| identical basenames | workspace disambiguation |
| multi-root | root-qualified entities |
| stale model | supersession and re-resolution |
| circular project | diagnostic and bounded analysis |
| large project | memory/time scaling |

## 18. Acceptance criteria

FSP-008 may pass only if:

- a compiler-neutral adapter builds required source entities;
- static relations remain static evidence;
- source identities are version-qualified;
- overload/anonymous/same-name cases do not collide;
- imports/exports and project references resolve or explicitly fail;
- tsconfig variants are tested;
- incremental updates preserve historical models;
- memory/resources are disposed;
- TS 7.1 Beta remains isolated unless stable;
- no runtime truth is inferred from AST structure;
- missing compiler capabilities are recorded.

No beta API pass is accepted as a stable production dependency.

## 19. Performance and memory

The experiment must measure:

- initial model build time;
- incremental update time;
- peak heap;
- retained heap after disposal;
- source entity count;
- symbol resolution count;
- diagnostic count;
- project-reference count;
- scale at multiple project sizes.

No release threshold is set before FSP-010.

## 20. Stability and compatibility

Assess:

- exact package versions;
- OS/Node/VS Code context;
- API deprecation;
- package-lock behavior;
- beta API availability;
- fallback strategy;
- adapter feature flags;
- migration path to stable TypeScript 7.

## 21. Risk register

| Risk | Mitigation |
|---|---|
| TS7 beta API changes | adapter isolation; no beta production minimum |
| Identity collision | lexical-path plus compiler symbol discriminators |
| AST interpreted as runtime truth | separate static/runtime/evidence domains |
| Project reference complexity | fixture and explicit unsupported diagnostics |
| Incremental update drift | immutable model supersession |
| Memory growth | disposal/resource tests |
| Compiler package drift | exact version pinning |
| Source span instability | spans attributes, never identity keys |

## 22. Recommended test order

1. TypeScript 6 compatibility minimum project.
2. source entity/lexical identity fixture.
3. imports/exports/barrels.
4. overload/anonymous/same-name cases.
5. project references and tsconfig variants.
6. incremental edit/supersession.
7. TypeScript 7.1 Beta minimum project.
8. memory/disposal.
9. scale and performance.

## 23. Stop point

FSP-008 readiness is complete. Execution requires separate explicit authorization. No production compiler integration is implemented.
