# Kiro Specs — research and feature delivery

This directory contains one initial **Design-First technical feasibility spec**. It is intentionally not a collection of prematurely generated production feature specs.

## Current spec

- [`001-runtime-observation-feasibility/`](001-runtime-observation-feasibility/README.md) — research and prototype work to validate debugger coexistence, Node runtime instrumentation, source maps, async context, event transport, compiler API compatibility, graph rendering and instrumentation overhead.

This is a feasibility/specification task, not the production runtime-observation feature. Its output is evidence, reproducible prototypes, benchmark results, documented limitations and architecture recommendations.

## Why feasibility comes first

The product depends on several high-impact technical assumptions. DAP observation alone does not provide a continuous stream of every assignment or object mutation. A Node preload/module-hook instrumentation path is promising but must be tested against the supported Node versions, the existing `js-debug` loader chain, CommonJS and ESM, and source maps. Async causality and event throughput also need measured evidence.

Creating detailed implementation specs before those assumptions are validated would turn hypotheses into tasks and create avoidable rework.

## When to create production feature specs

After the feasibility spec meets its architecture exit criteria, create separate directories under `.kiro/specs/<feature-slug>/` for implementation-ready capabilities. Use Kiro's three-phase workflow:

1. `requirements.md` — user stories and verifiable acceptance criteria.
2. `design.md` — technical design, interfaces, sequence/data flow, error handling and test strategy.
3. `tasks.md` — discrete implementation tasks with dependencies and verification outcomes.

Each production feature spec must cite relevant system-level FR/NFR IDs and architecture decisions. It must not silently contradict `project-definition/`.

Potential future production specs include:

- extension foundation and debug-session integration;
- TypeScript project/static analysis;
- runtime instrumentation and event transport;
- event normalization and source correlation;
- execution graph and trace history;
- animated visualization and inspection;
- advanced asynchronous/object-flow capture;
- performance, privacy and release hardening.

Do not create empty folders for every future capability. Create each spec when its scope, feasibility and acceptance criteria are sufficiently clear.

Reference: https://kiro.dev/docs/specs/
