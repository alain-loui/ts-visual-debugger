---
inclusion: always
---
# Product Overview — TypeScript Flow Debugger

## Purpose

Build a VS Code extension that makes supported TypeScript application execution and data movement visible across the codebase through a dynamic, animated, inspectable graph.

## Intended users

TypeScript developers, maintainers debugging complex behavior, engineers tracing value transformations, and developers learning an existing codebase.

## Core product experience

Combine a whole-codebase structural view with observed runtime execution: function calls, supported argument/return transfers, value changes, object mutations, branches, exceptions and asynchronous relationships where the collector can capture them. Provide timeline/history, value inspection, filtering, graph focus/zoom and source navigation.

## Trust rule

Never portray static or inferred relationships as confirmed runtime facts. Distinguish observed, static and inferred relationships, and represent unavailable observation as an explicit coverage state. The system must be transparent about unsupported instrumentation cases.

## Product scope

The first runtime target is Node.js TypeScript in VS Code Desktop. This is the first compatibility target, not a restriction on the long-term product vision. The product should complement the established JavaScript debugger initially and preserve ordinary debugging behavior.

## Source of truth

Read `project-definition/00-project-charter.md`, `02-product-vision-and-goals.md`, `04-product-scope.md`, `06-functional-requirements.md` and `07-non-functional-requirements.md` before making product-impacting decisions. This steering file is a summary, not a replacement for those documents.
