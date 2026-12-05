'use strict';

const fs = require('node:fs');
const path = require('node:path');
const moduleApi = require('node:module');
const { isMainThread } = require('node:worker_threads');
const { transformExternal } = require('./transform-and-map.cjs');

if (isMainThread && typeof moduleApi.registerHooks === 'function') {
  const mode = process.env.FSP005_TRANSFORM_MODE || 'external';
  globalThis.__FSP005_HOOK_REPORT__ = {
    registered: true,
    mode,
    transformed: [],
    excluded: [],
  };
  moduleApi.registerHooks({
    resolve(specifier, context, nextResolve) {
      return nextResolve(specifier, context);
    },
    load(url, context, nextLoad) {
      const result = nextLoad(url, context);
      if (!url.startsWith('file://')) return result;
      let filePath;
      try { filePath = require('node:url').fileURLToPath(url); } catch { return result; }
      const workspace = process.env.FSP005_WORKSPACE || process.cwd();
      if (!path.resolve(filePath).startsWith(path.resolve(workspace) + path.sep)) return result;
      if (filePath.includes(`${path.sep}node_modules${path.sep}`)) return result;
      if (!/\.(cjs|js)$/.test(filePath)) return result;
      if (!fs.existsSync(filePath)) return result;
      const rel = path.relative(workspace, filePath).replace(/\\/g, '/');
      if (!rel.startsWith('fixtures/cjs-app/compiled/')) return result;
      try {
        const out = transformExternal(filePath, mode);
        globalThis.__FSP005_HOOK_REPORT__.transformed.push({
          rel,
          status: out.status,
          hasMap: Boolean(out.map),
        });
        return { ...result, shortCircuit: true, source: out.code };
      } catch (error) {
        globalThis.__FSP005_HOOK_REPORT__.excluded.push(rel);
        return result;
      }
    },
  });
}
