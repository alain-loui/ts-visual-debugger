'use strict';

const moduleApi = require('node:module');
const path = require('node:path');

const g = globalThis;
g.__FSP003_LOAD_ORDER__ = g.__FSP003_LOAD_ORDER__ || [];
g.__FSP003_LOAD_ORDER__.push('secondary-cjs');
g.__FSP003_SECONDARY_ACTIVE__ = true;

const wsRoot = path.resolve(process.env.FSP003_WORKSPACE_ROOT || process.cwd()).toLowerCase();

if (typeof moduleApi.registerHooks === 'function') {
  moduleApi.registerHooks({
    resolve(specifier, context, nextResolve) {
      return nextResolve(specifier, context);
    },
    load(url, context, nextLoad) {
      const res = nextLoad(url, context);
      if (
        typeof url === 'string' &&
        url.startsWith('file://') &&
        url.toLowerCase().includes('compiled') &&
        !url.toLowerCase().includes('node_modules') &&
        !url.toLowerCase().includes('generated-excluded') &&
        res &&
        res.source != null
      ) {
        const text = typeof res.source === 'string'
          ? res.source
          : Buffer.from(res.source).toString('utf8');
        const tag = path.basename(url);
        const stmt = `globalThis.__FSP003_SECONDARY_LOG__ = globalThis.__FSP003_SECONDARY_LOG__ || []; globalThis.__FSP003_SECONDARY_LOG__.push(${JSON.stringify(tag)});`;
        const smMatch = text.match(/(\r?\n\/\/# sourceMappingURL=.*)$/);
        const updated = smMatch
          ? text.slice(0, smMatch.index) + `\n;${stmt}` + smMatch[1]
          : text + `\n;${stmt}\n`;
        return { ...res, shortCircuit: true, source: updated };
      }
      return res;
    },
  });
}
