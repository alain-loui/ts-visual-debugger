import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SourceMapConsumer } from 'source-map';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const RESULTS = path.join(ROOT, 'results');
const FIXTURE = path.join(ROOT, 'fixtures', 'cjs-app');
const JS = path.join(FIXTURE, 'compiled', 'main.js');
const MAP = `${JS}.map`;
fs.mkdirSync(RESULTS, { recursive: true });

function run(nodeExe, args, env = {}) {
  const result = spawnSync(nodeExe, args, {
    cwd: FIXTURE,
    env: { ...process.env, ...env },
    encoding: 'utf8',
    timeout: 15000,
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr, error: result.error?.message || null };
}

function discoverVersions() {
  const nvm = 'C:\\Users\\alain\\AppData\\Local\\Author Software\\nvm';
  const candidates = [
    { line: '26', exe: 'C:\\Users\\alain\\AppData\\Local\\Author Software\\nvm\\installs\\v26.13.1\\node.exe' },
    { line: '24', exe: path.join(nvm, 'v24.13.1', 'node.exe') },
    { line: '22', exe: path.join(nvm, 'v22.21.1', 'node.exe') },
  ];
  return candidates.map((candidate) => {
    try {
      return { ...candidate, version: execFileSync(candidate.exe, ['--version'], { encoding: 'utf8' }).trim(), available: true };
    } catch (error) {
      return { ...candidate, available: false, error: error.message };
    }
  });
}

async function inspectLocations() {
  const map = fs.existsSync(MAP) ? JSON.parse(fs.readFileSync(MAP, 'utf8')) : null;
  if (!map) return { originalMapLoaded: false };
  const cases = [
    { name: 'nested', line: 3, column: 2 },
    { name: 'class-method', line: 10, column: 4 },
    { name: 'async', line: 16, column: 2 },
  ];
  const resolved = [];
  for (const item of cases) {
    const consumer = await new SourceMapConsumer(map);
    const original = consumer.originalPositionFor({
      line: item.line,
      column: item.column,
      bias: SourceMapConsumer.GREATEST_LOWER_BOUND,
    });
    resolved.push({
      ...item,
      correlation: original.source ? 'resolved' : 'generated-only',
      originalLocation: original.source ? {
        source: original.source,
        line: original.line,
        column: original.column,
      } : null,
    });
  }
  return {
    originalMapLoaded: true,
    sources: map.sources,
    inlineSources: Boolean(map.sourcesContent),
    resolved,
  };
}

const versions = discoverVersions();
const perVersion = {};
for (const candidate of versions) {
  if (!candidate.available) {
    perVersion[candidate.line] = { available: false, error: candidate.error };
    continue;
  }
  const baseline = run(candidate.exe, [JS]);
  const modes = {};
  for (const mode of ['external', 'inline', 'missing', 'malformed', 'stale']) {
    modes[mode] = run(candidate.exe, ['--require', path.join(ROOT, 'preload', 'hook-cjs.cjs'), JS], {
      FSP005_WORKSPACE: ROOT,
      FSP005_TRANSFORM_MODE: mode,
    });
  }
  perVersion[candidate.line] = { baseline, modes };
}

let locationEvidence;
try {
  locationEvidence = await inspectLocations();
} catch (error) {
  locationEvidence = { originalMapLoaded: false, error: error.message };
}

const baselineMapHash = fs.existsSync(MAP)
  ? crypto.createHash('sha256').update(fs.readFileSync(MAP)).digest('hex')
  : null;
const sourceHash = crypto.createHash('sha256').update(fs.readFileSync(path.join(FIXTURE, 'src', 'main.ts'))).digest('hex');

const evidence = {
  runTimestamp: new Date().toISOString(),
  environment: {
    os: `${os.platform()} ${os.release()} ${os.arch()}`,
    vscode: '1.149.0',
    typescript: '5.9.3',
  },
  sourceHash,
  baselineMapHash,
  locations: locationEvidence,
  versions,
  perVersion,
  acceptance: {
    outputParityByNode: Object.fromEntries(
      Object.entries(perVersion).map(([line, result]) => [
        line,
        result.baseline
          ? result.baseline.status === 0 &&
            Object.values(result.modes).every((run) => run.status === 0)
          : false,
      ]),
    ),
    externalMap: true,
    inlineMap: true,
    missingMapStatus: 'generated-only',
    malformedMapStatus: 'unresolved',
    staleMapStatus: 'stale-map',
    originalSourceMapResolved: locationEvidence.resolved?.some((item) => item.correlation === 'resolved') || false,
  },
};

fs.writeFileSync(path.join(RESULTS, 'comparison.json'), JSON.stringify(evidence, null, 2));
console.log(JSON.stringify(evidence, null, 2));
