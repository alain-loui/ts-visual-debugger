import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { initHookCore } = require('./hook-core.cjs');
initHookCore('import');
