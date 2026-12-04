# FSP-003 Node Module Hooks

Disposable feasibility harness for `module.registerHooks()` on Windows.

## Run

```powershell
npm install
npm run build
npm test
npm run test:debugger
```

`npm test` records CLI behavior for Node 26.13.1, 24.13.1, and 22.21.1.
`npm run test:debugger` attempts a VS Code js-debug baseline-versus-hooked CJS launch.
