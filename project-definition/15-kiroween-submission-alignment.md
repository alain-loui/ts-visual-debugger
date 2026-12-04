# 15 — Kiroween 2026 Submission Alignment

## 1. Source and status

This document is based on the Devpost Kiroween 2026 page text supplied with the project discussion. It is a snapshot of that supplied page, not a guarantee that the live rules, deadlines or eligibility status remain unchanged. Re-check the official rules before any submission.

The project will continue beyond the hackathon schedule. Building after the listed submission deadline does not by itself make a late entry eligible.

## 2. Event information shown in the supplied page

- Event: Kiroween 2026.
- Project must be new and built during the stated submission period: October 30 to December 4, 2026.
- The page states a submission deadline of December 5, 2026 at 12:00 AM GMT+2 and separately describes the end as Friday, December 4, 2026 at 2:00 PM Pacific Time.
- The page lists four categories: Resurrection, Frankenstein, Skeleton Crew and Costume Contest.
- The page describes the challenge as an application using Kiro IDE, CLI, Web and/or Kiro Crew.

## 3. Submission requirements from the supplied page

The page says a submission should include:

1. A public GitHub repository URL (not GitLab or Bitbucket) containing source code, assets and functional instructions.
2. An open-source license file, visible/detectable at the top of the repository page.
3. A `.kiro` directory at the repository root demonstrating use of specs, hooks and steering. The `.kiro` directory and its subdirectories must not be excluded by `.gitignore`.
4. A URL to the working application(s), plus any judge-only login instructions if applicable.
5. A written description explaining the project's features and functionality.
6. A public YouTube demo video shorter than three minutes, showing the project working on its intended device.
7. A write-up explaining how Kiro was used, including relevant details about Kiro IDE/CLI/Web/Crew, custom agents, hooks, spec-driven development, steering, MCP, property-based testing and Kiro Powers.

## 4. Project alignment plan

| Submission item | Planned evidence | Current status |
|---|---|---|
| Public GitHub repository | Public repository with source, assets, docs and reproducible build/run instructions | Not created/URL not supplied |
| Open-source license | Choose an appropriate license and add a root `LICENSE` file | Open decision; do not invent license choice |
| Root `.kiro/` | Steering now; feature specs and hooks added as development reaches the correct stage | Starter structure created in this pack |
| Working application URL | VSIX release/Marketplace listing and installation instructions, or other judge-accessible demonstration route if accepted by Devpost | To determine; extension is not a hosted web application by default |
| Project description | Explain the developer problem, solution, runtime coverage and demonstrated features | To prepare after implementation evidence exists |
| Demo video | Public YouTube demonstration under three minutes | To produce when a stable end-to-end build exists |
| Kiro usage write-up | Evidence-based explanation of specs, steering, hooks, agents, MCP, PBT and Powers actually used | To maintain during development; do not claim tools not used |

## 5. Kiro usage plan

The project intends to use Kiro in a traceable, substantive way:

- **Steering:** project purpose, technical constraints, architecture, engineering standards and test expectations.
- **Specs:** separate feature specs with requirements, design and tasks, created when features are ready for that workflow.
- **Hooks:** real hooks for verified quality checks and safe workflow automation once scripts and triggers exist.
- **Custom agents:** specialist roles may be added for architecture, debugger integration, runtime instrumentation, static analysis, visualization, testing and security. Each agent must have clearly scoped permissions and relevant steering resources.
- **MCP:** use integrations only where they materially support repository, issue, documentation or development workflows; record what was connected and used.
- **Property-based testing:** use for graph/event invariants and other suitable correctness properties; retain test evidence.
- **Kiro Powers:** evaluate and document relevant powers only when actually used.

A feature should not be marked as Kiro-driven evidence merely because a configuration folder exists. The repository should preserve meaningful specs, hooks and decision history as they are used.

## 6. Category

**Not selected.** Frankenstein may be a plausible candidate because the product combines debugger integration, compiler analysis, runtime instrumentation and graph visualization, but category selection must be checked against the final rules and completed product. Do not record it as final without an explicit decision.

## 7. Judging alignment

The supplied page lists judging dimensions including potential impact, technological implementation and Kiro use, design, innovation/idea and presentation. The project should maintain evidence for each dimension, but correctness and product quality must not be sacrificed to optimize a short demonstration.

## 8. Eligibility and bonus prizes

Do not claim a bonus prize or eligibility condition unless the participant/team actually satisfies its stated requirements. For example, the supplied page describes student-prize eligibility as requiring all team members to be students. Any team composition, school status, prior-year participation or startup status must be verified rather than assumed.

## 9. Final submission checklist (to complete later)

- [ ] Re-check current official rules, category and eligibility.
- [ ] Confirm the project was created within the eligible submission period if claiming eligibility.
- [ ] Publish public GitHub repository.
- [ ] Add and verify open-source license.
- [ ] Ensure root `.kiro/` is committed and not ignored.
- [ ] Commit real specs, hooks and steering that were actually used.
- [ ] Publish an installable working release and clear instructions.
- [ ] Write evidence-based feature description.
- [ ] Record a public YouTube demo under three minutes.
- [ ] Write an accurate Kiro-use explanation.
- [ ] Confirm all bonus-prize claims are true and supported.
