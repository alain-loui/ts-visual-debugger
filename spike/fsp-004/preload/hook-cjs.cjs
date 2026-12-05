'use strict';

const fs = require('node:fs');
const path = require('node:path');
const moduleApi = require('node:module');
const { isMainThread } = require('node:worker_threads');
require('./sdk.cjs');
const { transformJavaScript } = require('./transform.cjs');

if (isMainThread && typeof moduleApi.registerHooks === 'function') {
  globalThis.__FSP004_HOOK_REPORT__ = {
    registered: false,
    registrationError: null,
    loadCalls: 0,
    transformed: [],
    excluded: [],
    noSource: [],
    transformErrors: [],
  };
  moduleApi.registerHooks({
    resolve(specifier, context, nextResolve) {
      return nextResolve(specifier, context);
    },
    load(url, context, nextLoad) {
      const result = nextLoad(url, context);
      globalThis.__FSP004_HOOK_REPORT__.loadCalls += 1;
      if (!url.startsWith('file://') || url.includes('node_modules')) {
        globalThis.__FSP004_HOOK_REPORT__.excluded.push(url);
        return result;
      }
      const workspace = process.env.FSP004_WORKSPACE || process.cwd();
      let filePath;
      try { filePath = require('node:url').fileURLToPath(url); } catch { return result; }
      if (!path.resolve(filePath).startsWith(path.resolve(workspace) + path.sep)) {
        globalThis.__FSP004_HOOK_REPORT__.excluded.push(`outside:${filePath}`);
        return result;
      }
      if (!/\.(?:cjs|mjs|js)$/.test(filePath)) {
        globalThis.__FSP004_HOOK_REPORT__.excluded.push(`extension:${filePath}`);
        return result;
      }
      if (filePath.includes(`${path.sep}preload${path.sep}`)) {
        globalThis.__FSP004_HOOK_REPORT__.excluded.push(`preload:${filePath}`);
        return result;
      }
      const code = typeof result.source === 'string'
        ? result.source
        : Buffer.isBuffer(result.source) ? result.source.toString('utf8') : null;
      if (!code) {
        globalThis.__FSP004_HOOK_REPORT__.noSource.push({
          url,
          sourceType: typeof result.source,
          format: result.format,
        });
        return result;
      }
      try {
        const rel = path.relative(workspace, filePath).replace(/\\/g, '/');
        const transformed = transformJavaScript(code, rel);
        globalThis.__FSP004_HOOK_REPORT__.transformed.push(rel);
        return { ...result, shortCircuit: true, source: transformed };
      } catch (error) {
        globalThis.__FSP004_HOOK_REPORT__.transformErrors.push(error?.message || String(error));
        return result;
      }
    },
  });
  globalThis.__FSP004_HOOK_REPORT__.registered = true;
}
