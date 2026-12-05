'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { SourceMapGenerator, SourceMapConsumer } = require('source-map');

function loadOriginalMap(jsPath) {
  const mapPath = `${jsPath}.map`;
  if (!fs.existsSync(mapPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(mapPath, 'utf8'));
  } catch {
    return null;
  }
}

function transformExternal(jsPath, mode) {
  const original = fs.readFileSync(jsPath, 'utf8');
  const originalMap = loadOriginalMap(jsPath);
  const smMatch = original.match(/(\r?\n\/\/# sourceMappingURL=.*)$/);
  const body = smMatch ? original.slice(0, smMatch.index) : original;
  if (mode === 'missing') return { code: body, map: null, status: 'generated-only' };
  if (mode === 'malformed') return { code: body + '\n//# sourceMappingURL=data:application/json;base64,bad-map\n', map: null, status: 'unresolved' };
  if (mode === 'stale') {
    if (!originalMap) return { code: original, map: null, status: 'unresolved' };
    const stale = JSON.stringify({ ...originalMap, sources: ['stale.ts'] });
    return { code: original, map: stale, status: 'stale-map' };
  }

  if (!originalMap) return { code: original, map: null, status: 'unresolved' };

  if (mode === 'external') {
    return {
      code: original,
      map: JSON.stringify(originalMap),
      originalMap,
      status: 'external-original-map',
    };
  }

  const header = '/* FSP005 transformed line */\n';
  const shiftedMap = {
    ...originalMap,
    mappings: ';' + originalMap.mappings,
  };
  const codeWithMap =
    header + body + '\n' +
    `//# sourceMappingURL=data:application/json;base64,` +
    Buffer.from(JSON.stringify(shiftedMap)).toString('base64') +
    '\n';

  return {
    code: codeWithMap,
    map: JSON.stringify(shiftedMap),
    originalMap,
    status: 'inline-composed-map',
  };
}

async function mapGeneratedToOriginal(jsPath, generatedLine, generatedColumn) {
  const originalMap = loadOriginalMap(jsPath);
  if (!originalMap) return { correlation: 'generated-only', originalLocation: null };
  try {
    const consumer = await new SourceMapConsumer(originalMap);
    const original = consumer.originalPositionFor({
      line: generatedLine,
      column: generatedColumn,
      bias: SourceMapConsumer.GREATEST_LOWER_BOUND,
    });
    if (original.source) {
      return {
        correlation: 'resolved',
        originalLocation: {
          source: original.source,
          line: original.line,
          column: original.column,
        },
      };
    }
    return { correlation: 'generated-only', originalLocation: null };
  } catch {
    return { correlation: 'unresolved', originalLocation: null };
  }
}

module.exports = { transformExternal, mapGeneratedToOriginal, loadOriginalMap };
