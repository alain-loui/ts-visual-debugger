# 16 — Reference Register

This register lists primary technical sources consulted when creating the project baseline. Re-check them during implementation because APIs and Kiro conventions can change.

## VS Code extension and debugger platform

- VS Code Extension API: https://code.visualstudio.com/api
- Debugger Extension Guide: https://code.visualstudio.com/api/extension-guides/debugger-extension
- Debugging API: https://code.visualstudio.com/api/references/vscode-api#debug
- Debug Adapter Protocol: https://microsoft.github.io/debug-adapter-protocol/
- Microsoft JavaScript Debugger: https://github.com/microsoft/vscode-js-debug
- Webview Guide: https://code.visualstudio.com/api/extension-guides/webview

## TypeScript and Node.js

- TypeScript Compiler API: https://github.com/microsoft/TypeScript/wiki/Using-the-Compiler-API
- Node.js Inspector API: https://nodejs.org/api/inspector.html

## Kiro conventions

- Kiro Specs: https://kiro.dev/docs/specs/
- Kiro Steering: https://kiro.dev/docs/steering/
- Kiro Hooks: https://kiro.dev/docs/hooks/
- Kiro first project workflow: https://kiro.dev/docs/getting-started/first-project/

## Event requirements source

- Kiroween 2026 Devpost page text supplied by the project owner in the conversation (captured in the attached source file). Its requirements are summarized in `15-kiroween-submission-alignment.md`. This summary is not a substitute for checking the official rules before submission.

## Technical feasibility review — 2026-12-04

- VS Code Debug Adapter Tracker and DebugSession API: https://code.visualstudio.com/api/references/vscode-api
- VS Code Debugger Extension guide: https://code.visualstudio.com/api/extension-guides/debugger-extension
- DAP overview and paused-state variable inspection: https://microsoft.github.io/debug-adapter-protocol/overview
- DAP specification: https://microsoft.github.io/debug-adapter-protocol/specification
- Node.js Inspector API and same-thread breakpoint caveat: https://nodejs.org/api/inspector.html
- Node.js module customization hooks: https://nodejs.org/api/module.html
- Node.js asynchronous context tracking: https://nodejs.org/api/async_context.html
- TypeScript 7.0 announcement (no programmatic API in 7.0): https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/
- TypeScript 7.1 Beta announcement (new API): https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-beta/
- Kiro spec best practices (Requirements-First vs Design-First): https://kiro.dev/docs/specs/best-practices/
