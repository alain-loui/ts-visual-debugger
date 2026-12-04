# Kiro project configuration

This directory is intentionally present at the project root for the Kiro workflow and the supplied Kiroween repository requirement.

## Staging decision

- `steering/` is populated now because persistent product, technology and engineering context is useful from the beginning.
- `specs/` currently contains guidance only. Create feature specs when the relevant requirements and feasibility findings are ready. Kiro's feature-spec workflow uses `requirements.md`, `design.md` and `tasks.md` for each feature.
- `hooks/` currently contains guidance only. Add executable JSON hooks only after repository scripts, event triggers, permissions and failure behavior are defined and tested.
- Custom agents, MCP configuration and Powers will be added only when their roles/integrations are known and justified.

Do not add `.kiro/` or any of its contents to `.gitignore`.

The authoritative project definition remains in `../project-definition/`.
