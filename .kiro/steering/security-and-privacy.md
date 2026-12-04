---
inclusion: always
---
# Security and Privacy Standards

- Treat source code, project configuration, debug events and runtime values as untrusted and potentially sensitive.
- Keep source and runtime data local by default. Do not introduce remote transmission, hosted analysis or model calls without explicit product approval, user consent, data-flow documentation and security review.
- Redact configured secrets and sensitive values before sending data to the webview, logs or persistent trace storage.
- Bound serialization depth, collection size and total payload size; handle cycles, getters, proxies and unusual runtime objects safely.
- Validate every message crossing extension-host/webview boundaries against a versioned schema.
- Use restrictive webview Content Security Policy, safe resource roots and safe text rendering. Never inject runtime values as executable HTML or JavaScript.
- Respect VS Code workspace trust and avoid executing project scripts during passive source analysis.
- Instrument only the selected debug session and ensure teardown on pause/stop/termination/error/deactivation as applicable.
- Never silently rewrite user project sources. Temporary/generated artifacts must be isolated, explained and cleaned up.
- Do not log raw runtime values or secrets by default.
- Add security and privacy tests for exclusions, redaction, storage cleanup, message validation and unexpected network access.
