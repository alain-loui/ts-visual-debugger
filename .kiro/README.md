# Kiro project configuration

This directory is present at the project root for the Kiro development workflow and the supplied Kiroween repository requirement.

## Current staging decision

- `steering/` contains persistent product, technology, structure and engineering context because those rules are useful from the beginning.
- `specs/` contains one Design-First technical feasibility spec: `001-runtime-observation-feasibility/`. It validates critical technical assumptions; it is not a production feature implementation spec.
- `hooks/` contains guidance only. Add executable JSON hooks after repository scripts, event triggers, permissions and failure behavior are defined and tested.
- Custom agents, MCP configuration and Powers should be added when their responsibilities and integrations are known and justified. Do not add decorative or non-functional configuration just to populate directories.

Do not add `.kiro/` or any of its contents to `.gitignore`.

The authoritative product and system definition remains in `../project-definition/`. The Kiro documents should reference that baseline rather than become a competing source of product truth.
