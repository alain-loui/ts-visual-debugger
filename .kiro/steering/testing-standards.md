---
inclusion: always
---
# Testing and Verification Standards

## Required testing approach

Use appropriate unit, integration, VS Code extension-host, runtime-fixture, property-based, performance, compatibility, security and manual usability tests.

## Runtime truth tests

Maintain TypeScript fixture programs with expected traces. Test function entry/exit, nested calls, arguments, return values, variable changes, object mutation, branches, exceptions, async behavior, recursion, closures, ESM/CommonJS and source maps as capabilities are implemented.

For every supported event class, test both capture and known unsupported cases. Validate provenance labels so static/inferred edges are never treated as observed runtime facts.

## Property-based testing

Use a suitable property-based testing library (fast-check is a candidate) for invariants such as deterministic normalization, session isolation, bounded/circular serialization, trace replay consistency and graph projection correctness.

## Quality gates

A change must pass relevant formatting/linting, type checking, automated tests and build/package checks before it is considered complete. Security-sensitive or runtime-instrumentation changes require explicit review and targeted regression tests.

## Performance

Measure overhead against an uninstrumented baseline. Benchmark event throughput, memory, trace retention, graph update latency and webview responsiveness. Do not claim a numeric budget until it has been established and approved from representative workloads.

## Evidence

Link test evidence to requirement IDs. A passing unit test does not replace runtime integration tests for debugger-facing behavior.
