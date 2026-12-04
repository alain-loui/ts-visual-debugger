# Kiro Feature Specs — staged creation

No feature-level specs are created in this starter pack yet. This is intentional.

The project is currently establishing product scope and system-level requirements and still has high-impact feasibility questions around debugger coexistence, runtime instrumentation, source maps, asynchronous correlation and performance. Creating detailed implementation specs before these questions are investigated would encode unverified assumptions as tasks.

## When to create a spec

Create a separate directory for each implementation-ready feature under `.kiro/specs/<feature-slug>/`.

Follow Kiro's documented three-phase feature workflow:

1. `requirements.md` — user stories and verifiable acceptance criteria.
2. `design.md` — technical design, interfaces, sequence/data flow, error handling and test strategy.
3. `tasks.md` — discrete implementation tasks with dependencies and verification outcomes.

Use the project-level requirements as parent traceability items. A feature spec should cite the relevant FR/NFR IDs and must not silently contradict this project definition.

Potential future feature specs (not yet approved or created):

- extension foundation and debug-session integration;
- TypeScript project/static analysis;
- runtime instrumentation and event transport;
- event normalization and source correlation;
- execution graph and trace history;
- animated visualization and inspection;
- advanced asynchronous/object-flow capture;
- performance, privacy and release hardening.

Do not create all of these as empty folders. Create each spec when its scope, feasibility and acceptance criteria are sufficiently clear.

Reference: https://kiro.dev/docs/specs/
