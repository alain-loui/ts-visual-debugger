/**
 * FSP-003 disposable synchronous module-hook engine.
 *
 * Uses Node.js `module.registerHooks()` (when available) to intercept and
 * transform eligible workspace application modules while preserving:
 *   - loader delegation (`nextResolve` / `nextLoad` called first)
 *   - strict eligibility filtering (workspace root only; excludes node_modules,
 *     node: built-ins, excluded/generated directories, preload infrastructure)
 *   - process & thread scoping (main thread + single-claim session token lock,
 *     never solely `isMainThread`)
 *   - fail-open error handling (never crashes target app or js-debug)
 */
'use strict';

const fs = require('node:fs');
const moduleApi = require('node:module');
const path = require('node:path');
const { fileURLToPath, pathToFileURL } = require('node:url');
const { isMainThread, threadId } = require('node:worker_threads');

function normalizeFsPath(p) {
  const resolved = path.resolve(p);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function tryUrlToNormalizedPath(u) {
  if (typeof u !== 'string' || !u.startsWith('file://')) return null;
  try {
    return normalizeFsPath(fileURLToPath(u));
  } catch {
    return null;
  }
}

function sourceToUtf8(src) {
  if (typeof src === 'string') return src;
  if (Buffer.isBuffer(src)) return src.toString('utf8');
  if (ArrayBuffer.isView(src)) {
    return Buffer.from(src.buffer, src.byteOffset, src.byteLength).toString('utf8');
  }
  return null;
}

function parseJsonSafe(raw) {
  try { return JSON.parse(raw); } catch { return null; }
}

/**
 * Claims ownership of the debugging target process using both `isMainThread`,
 * an inherited env marker (`FSP003_CLAIMED_BY_PID`), and an atomic exclusive
 * claim file (`flag: 'wx'`) keyed to `FSP003_CLAIM_FILE`.
 */
function claimTargetProcess() {
  const token = process.env.FSP003_TARGET_TOKEN || null;
  const claimFile = process.env.FSP003_CLAIM_FILE || null;
  const alreadyClaimedPid = process.env.FSP003_CLAIMED_BY_PID || null;

  if (!isMainThread) {
    return { isTarget: false, reason: `worker-thread(threadId=${threadId})` };
  }
  if (alreadyClaimedPid && alreadyClaimedPid !== String(process.pid)) {
    return {
      isTarget: false,
      reason: `inherited-claim(claimedBy=${alreadyClaimedPid},currentPid=${process.pid})`,
    };
  }
  if (claimFile) {
    try {
      fs.mkdirSync(path.dirname(claimFile), { recursive: true });
      fs.writeFileSync(claimFile, JSON.stringify({ pid: process.pid, token }), { flag: 'wx' });
      process.env.FSP003_CLAIMED_BY_PID = String(process.pid);
      return { isTarget: true, reason: 'claimed-atomic-token' };
    } catch (err) {
      if (err && err.code === 'EEXIST') {
        const existing = parseJsonSafe(fs.readFileSync(claimFile, 'utf8'));
        if (existing && existing.pid === process.pid) {
          process.env.FSP003_CLAIMED_BY_PID = String(process.pid);
          return { isTarget: true, reason: 'already-claimed-by-self' };
        }
        return {
          isTarget: false,
          reason: `claim-file-held(claimedBy=${existing && existing.pid},currentPid=${process.pid})`,
        };
      }
      return { isTarget: false, reason: `claim-error:${err && err.message}` };
    }
  }
  process.env.FSP003_CLAIMED_BY_PID = String(process.pid);
  return { isTarget: true, reason: 'env-claim-only' };
}

function classifyUrl(url, config) {
  if (typeof url !== 'string') {
    return { eligible: false, category: 'non-string-url', relPath: String(url) };
  }
  if (url.startsWith('node:')) {
    return { eligible: false, category: 'node-builtin', relPath: url };
  }
  if (!url.startsWith('file://')) {
    return { eligible: false, category: 'non-file-url', relPath: url };
  }
  const fsPath = tryUrlToNormalizedPath(url);
  if (!fsPath) {
    return { eligible: false, category: 'unrecognized-file-url', relPath: url };
  }

  // Never instrument preload / hook infrastructure or secondary loaders.
  if (config.infraPaths.some((p) => fsPath === p || fsPath.startsWith(p + path.sep))) {
    return { eligible: false, category: 'hook-infrastructure', relPath: path.relative(config.workspaceRoot, fsPath) || fsPath };
  }

  // Must be inside configured workspaceRoot.
  if (fsPath !== config.workspaceRoot && !fsPath.startsWith(config.workspaceRoot + path.sep)) {
    return { eligible: false, category: 'outside-workspace', relPath: path.basename(fsPath) };
  }

  const relPath = path.relative(config.workspaceRoot, fsPath).replace(/\\/g, '/');
  const segments = relPath.split('/');

  if (segments.includes('node_modules')) {
    return { eligible: false, category: 'node_modules', relPath };
  }
  for (const ex of config.excludedSubstrings) {
    if (relPath.includes(ex)) {
      return { eligible: false, category: 'excluded-directory', relPath };
    }
  }
  if (!fsPath.endsWith('.js') && !fsPath.endsWith('.cjs') && !fsPath.endsWith('.mjs')) {
    return { eligible: false, category: 'unsupported-extension', relPath };
  }
  return { eligible: true, category: 'workspace-app', relPath, fsPath };
}

function buildInlineShiftedSourceMap(jsFsPath, origText, shiftLinesCount) {
  const smRegex = /^\/\/# sourceMappingURL=(.+)$/m;
  const m = origText.match(smRegex);
  if (!m) return { text: origText, mapAdjusted: false, mapReason: 'no-sourceMappingURL' };

  const rawRef = m[1].trim();
  const mapPath = path.resolve(path.dirname(jsFsPath), rawRef);
  if (!fs.existsSync(mapPath)) {
    return { text: origText, mapAdjusted: false, mapReason: 'missing-map-file' };
  }
  let mapObj;
  try {
    mapObj = JSON.parse(fs.readFileSync(mapPath, 'utf8'));
  } catch {
    return { text: origText, mapAdjusted: false, mapReason: 'invalid-map-json' };
  }
  if (!mapObj || typeof mapObj.mappings !== 'string' || !Array.isArray(mapObj.sources)) {
    return { text: origText, mapAdjusted: false, mapReason: 'malformed-map-structure' };
  }

  const mapDir = path.dirname(mapPath);
  const absSources = mapObj.sources.map((s) => pathToFileURL(path.resolve(mapDir, s)).href);
  const adjusted = {
    ...mapObj,
    sources: absSources,
    mappings: ';'.repeat(shiftLinesCount) + mapObj.mappings,
  };
  delete adjusted.sourceRoot;

  const encoded = Buffer.from(JSON.stringify(adjusted), 'utf8').toString('base64');
  const replaced = origText.replace(
    smRegex,
    `//# sourceMappingURL=data:application/json;base64,${encoded}`,
  );
  return { text: replaced, mapAdjusted: true, mapReason: 'inline-shifted-map' };
}

function transformModuleSource(code, relPath, fsPath, transformMode) {
  const markerStmt =
    `globalThis.__FSP003_XFORM_LOG__ = globalThis.__FSP003_XFORM_LOG__ || []; ` +
    `globalThis.__FSP003_XFORM_LOG__.push(${JSON.stringify(relPath)});`;

  if (transformMode === 'invalid-output') {
    return { code: { notAStringOrBuffer: true }, mapAdjusted: false };
  }
  if (transformMode === 'throw-transform') {
    throw new Error(`simulated transform failure on ${relPath}`);
  }

  if (transformMode === 'line-shift-unmapped') {
    const header = '/* FSP003_SHIFT_LINE_1 */\n/* FSP003_SHIFT_LINE_2 */\n/* FSP003_SHIFT_LINE_3 */\n';
    const smMatch = code.match(/(\r?\n\/\/# sourceMappingURL=.*)$/);
    const body = smMatch
      ? code.slice(0, smMatch.index) + `\n;${markerStmt}` + smMatch[1]
      : code + `\n;${markerStmt}\n`;
    return { code: header + body, mapAdjusted: false, mapReason: 'unadjusted-shift' };
  }

  if (transformMode === 'line-shift-remapped') {
    const header = '/* FSP003_SHIFT_LINE_1 */\n/* FSP003_SHIFT_LINE_2 */\n/* FSP003_SHIFT_LINE_3 */\n';
    const smMatch = code.match(/(\r?\n\/\/# sourceMappingURL=.*)$/);
    const body = smMatch
      ? code.slice(0, smMatch.index) + `\n;${markerStmt}` + smMatch[1]
      : code + `\n;${markerStmt}\n`;
    const shifted = buildInlineShiftedSourceMap(fsPath, header + body, 3);
    return { code: shifted.text, mapAdjusted: shifted.mapAdjusted, mapReason: shifted.mapReason };
  }

  // Default: 'preserve-lines' — append marker on a line BEFORE //# sourceMappingURL=
  // so every original code line & column retains its exact source-map coordinates.
  const smMatch = code.match(/(\r?\n\/\/# sourceMappingURL=.*)$/);
  const transformed = smMatch
    ? code.slice(0, smMatch.index) + `\n;${markerStmt}` + smMatch[1]
    : code + `\n;${markerStmt}\n`;
  return { code: transformed, mapAdjusted: true, mapReason: 'line-preserving-append' };
}

function initHookCore(preloadKind) {
  const g = globalThis;
  // Guard against duplicate initialization in the same process (e.g. if both
  // --require and --import are loaded or if secondary events occur).
  if (g.__FSP003_PRELOAD_INIT__) {
    g.__FSP003_PRELOAD_INIT__.duplicateCalls += 1;
    return g.__FSP003_HOOKS__;
  }

  const startNs = process.hrtime.bigint();
  const startMem = process.memoryUsage();
  const claim = claimTargetProcess();

  const workspaceRoot = normalizeFsPath(process.env.FSP003_WORKSPACE_ROOT || process.cwd());
  const excludedRaw = process.env.FSP003_EXCLUDED_DIRS || 'generated-excluded';
  const excludedSubstrings = excludedRaw.split(',').map((s) => s.trim()).filter(Boolean);
  const transformMode = process.env.FSP003_TRANSFORM_MODE || 'preserve-lines';
  const failMode = process.env.FSP003_FAIL_MODE || 'none';
  const logOutPath = process.env.FSP003_HOOK_LOG || null;

  const infraPaths = [
    normalizeFsPath(path.resolve(__dirname)),
    normalizeFsPath(path.resolve(__dirname, '..', 'ext')),
  ];

  const state = {
    preloadKind,
    preloadOrderIndex: (g.__FSP003_LOAD_ORDER__ = g.__FSP003_LOAD_ORDER__ || []).push(`fsp003-${preloadKind}`),
    pid: process.pid,
    ppid: process.ppid,
    isMainThread,
    threadId,
    nodeVersion: process.version,
    registerHooksAvailable: typeof moduleApi.registerHooks === 'function',
    claim,
    registered: false,
    registrationError: null,
    enabled: true,
    deregistered: false,
    transformMode,
    failMode,
    workspaceRoot,
    excludedSubstrings,
    counts: {
      resolveCalls: 0,
      loadCalls: 0,
      inspected: 0,
      transformed: 0,
      excluded: 0,
      errors: 0,
    },
    timing: {
      registerMs: 0,
      totalResolveNs: '0',
      totalLoadNs: '0',
      totalTransformNs: '0',
    },
    modules: [],
    errors: [],
    orderTrace: g.__FSP003_LOAD_ORDER__,
  };

  let totalResolveNs = 0n;
  let totalLoadNs = 0n;
  let totalTransformNs = 0n;
  let hookHandle = null;

  const flushReport = () => {
    const endMem = process.memoryUsage();
    const report = {
      ...state,
      timing: {
        registerMs: state.timing.registerMs,
        totalResolveMs: Number(totalResolveNs) / 1e6,
        totalLoadMs: Number(totalLoadNs) / 1e6,
        totalTransformMs: Number(totalTransformNs) / 1e6,
        uptimeSincePreloadMs: Number(process.hrtime.bigint() - startNs) / 1e6,
      },
      memoryDeltaBytes: {
        rss: endMem.rss - startMem.rss,
        heapUsed: endMem.heapUsed - startMem.heapUsed,
      },
    };
    if (logOutPath) {
      try {
        fs.mkdirSync(path.dirname(logOutPath), { recursive: true });
        fs.writeFileSync(logOutPath, JSON.stringify(report, null, 2));
      } catch (_) {}
    }
    return report;
  };

  const api = {
    disable() {
      state.enabled = false;
    },
    enable() {
      if (!state.deregistered) state.enabled = true;
    },
    deregister() {
      state.enabled = false;
      state.deregistered = true;
      if (hookHandle && typeof hookHandle.deregister === 'function') {
        hookHandle.deregister();
      }
    },
    getReport: flushReport,
  };

  g.__FSP003_HOOKS__ = api;
  g.__FSP003_PRELOAD_INIT__ = { duplicateCalls: 0, claim };

  // Record process exit flush (non-fatal if process exits abruptly).
  process.once('exit', () => { flushReport(); });

  // If this process/thread is NOT the designated target (worker_threads, fork, cluster),
  // skip registering module hooks and record scoping decision.
  if (!claim.isTarget) {
    flushReport();
    return api;
  }

  try {
    if (failMode === 'register-fail' || typeof moduleApi.registerHooks !== 'function') {
      throw new Error(
        typeof moduleApi.registerHooks !== 'function'
          ? 'module.registerHooks is not available in this Node runtime'
          : 'simulated hook registration failure',
      );
    }

    const tReg0 = process.hrtime.bigint();
    hookHandle = moduleApi.registerHooks({
      resolve(specifier, context, nextResolve) {
        const t0 = process.hrtime.bigint();
        state.counts.resolveCalls += 1;
        try {
          return nextResolve(specifier, context);
        } finally {
          totalResolveNs += process.hrtime.bigint() - t0;
        }
      },
      load(url, context, nextLoad) {
        const tLoad0 = process.hrtime.bigint();
        state.counts.loadCalls += 1;
        const nextResult = nextLoad(url, context);

        try {
          if (!state.enabled || state.deregistered) {
            state.counts.excluded += 1;
            state.modules.push({
              urlKind: url.startsWith('node:') ? 'node:' : 'file',
              decision: 'skipped-disabled',
              format: nextResult && nextResult.format,
              transformed: false,
            });
            return nextResult;
          }

          state.counts.inspected += 1;
          const cls = classifyUrl(url, { workspaceRoot, excludedSubstrings, infraPaths });
          if (!cls.eligible) {
            state.counts.excluded += 1;
            state.modules.push({
              relPath: cls.relPath,
              category: cls.category,
              format: nextResult && nextResult.format,
              decision: 'excluded',
              transformed: false,
            });
            return nextResult;
          }

          // Check secondary loader conflict simulation if requested.
          if (failMode === 'conflict-abort' && g.__FSP003_SECONDARY_ACTIVE__) {
            state.counts.errors += 1;
            state.errors.push(`loader-conflict-detected:${cls.relPath}`);
            state.modules.push({
              relPath: cls.relPath,
              category: cls.category,
              format: nextResult && nextResult.format,
              decision: 'conflict-fail-open',
              transformed: false,
            });
            return nextResult;
          }

          const code = sourceToUtf8(nextResult && nextResult.source);
          if (code === null) {
            state.counts.excluded += 1;
            state.modules.push({
              relPath: cls.relPath,
              category: cls.category,
              format: nextResult && nextResult.format,
              decision: 'no-source-returned',
              transformed: false,
            });
            return nextResult;
          }

          const tX0 = process.hrtime.bigint();
          const effectiveMode =
            failMode === 'invalid-transform' ? 'invalid-output'
            : failMode === 'throw-transform' ? 'throw-transform'
            : transformMode;

          const out = transformModuleSource(code, cls.relPath, cls.fsPath, effectiveMode);
          totalTransformNs += process.hrtime.bigint() - tX0;

          if (typeof out.code !== 'string') {
            throw new Error(`invalid transformed source type '${typeof out.code}' for ${cls.relPath}`);
          }

          state.counts.transformed += 1;
          state.modules.push({
            relPath: cls.relPath,
            category: cls.category,
            format: nextResult.format,
            decision: 'transformed',
            mapReason: out.mapReason || null,
            transformed: true,
          });
          return {
            ...nextResult,
            shortCircuit: true,
            source: out.code,
          };
        } catch (err) {
          // Fail-open contract: fall back to original nextResult on any transform error.
          state.counts.errors += 1;
          state.errors.push(err && err.message ? err.message : String(err));
          return nextResult;
        } finally {
          totalLoadNs += process.hrtime.bigint() - tLoad0;
        }
      },
    });
    state.timing.registerMs = Number(process.hrtime.bigint() - tReg0) / 1e6;
    state.registered = true;
  } catch (err) {
    state.registered = false;
    state.registrationError = err && err.message ? err.message : String(err);
    state.errors.push(state.registrationError);
  }

  flushReport();
  return api;
}

module.exports = { initHookCore };
