import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runTests } from '@vscode/test-electron';

const root = path.dirname(fileURLToPath(import.meta.url));
const exitCode = await runTests({
  vscodeExecutablePath: 'C:\\Program Files\\Microsoft VS Code\\Code.exe',
  extensionDevelopmentPath: path.join(root, 'ext'),
  extensionTestsPath: path.join(root, 'suite', 'debugger-index.js'),
  launchArgs: [
    path.join(root, 'fixtures', 'cjs-app'),
    '--disable-extensions',
    '--disable-workspace-trust',
    '--disable-gpu',
    '--skip-welcome',
  ],
});

process.exitCode = exitCode;
