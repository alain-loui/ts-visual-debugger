import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const RESULTS = path.join(ROOT, 'results');
fs.mkdirSync(RESULTS, { recursive: true });
const require = createRequire(import.meta.url);

function loadVersions() {
  let ts5 = null;
  let ts6 = null;
  let beta = null;
  try {
    ts5 = require('typescript');
  } catch (error) {
    ts5 = null;
  }
  try {
    ts6 = require('@typescript/typescript6');
  } catch (error) {
    ts6 = null;
  }
  try {
    beta = require('typescript/sync');
  } catch (error) {
    beta = null;
  }
  return { ts5, ts6, beta };
}

function getVersion(api) {
  try { return api.version || api.default?.version || 'unknown'; } catch { return 'unknown'; }
}

function runAdapter(ts, tsLabel, configPath, modelVersion) {
  if (!ts) return { available: false, reason: 'package unavailable' };
  let createCompilerAdapter;
  try {
    ({ createCompilerAdapter } = require('./adapter/compiler-adapter.cjs'));
  } catch (error) {
    return { available: false, reason: error.message };
  }
  const instance = createCompilerAdapter(ts);
  const model = instance.createSourceModel(configPath, modelVersion);
  return {
    available: true,
    label: tsLabel,
    version: getVersion(ts),
    model,
  };
}

async function main() {
  const versions = loadVersions();
  const baseConfig = path.join(ROOT, 'fixture', 'base', 'tsconfig.json');
  const ts5AliasConfig = path.join(ROOT, 'fixture', 'base-ts5', 'tsconfig.json');
  const ts6AliasConfig = path.join(ROOT, 'fixture', 'base-ts6', 'tsconfig.json');
  const diagnosticsConfig = path.join(ROOT, 'fixture', 'diagnostics', 'tsconfig.json');
  const referenceConfig = path.join(ROOT, 'fixture', 'project-reference', 'tsconfig.json');
  const referenceAppConfig = path.join(ROOT, 'fixture', 'project-reference', 'app', 'tsconfig.json');
  const referenceSharedConfig = path.join(ROOT, 'fixture', 'project-reference', 'shared', 'tsconfig.json');

  const ts5Base = runAdapter(versions.ts5, 'typescript-5.9', baseConfig, 1);
  const ts6Base = runAdapter(versions.ts6, 'typescript-6', baseConfig, 1);
  const ts5Reference = runAdapter(versions.ts5, 'typescript-5.9', referenceConfig, 2);
  const ts6Reference = runAdapter(versions.ts6, 'typescript-6', referenceConfig, 2);
  const ts5Alias = runAdapter(versions.ts5, 'typescript-5.9-alias', ts5AliasConfig, 3);
  const ts6Alias = runAdapter(versions.ts6, 'typescript-6-alias', ts6AliasConfig, 3);
  const ts5Diagnostics = runAdapter(versions.ts5, 'typescript-5.9-diagnostics', diagnosticsConfig, 4);
  const ts6Diagnostics = runAdapter(versions.ts6, 'typescript-6-diagnostics', diagnosticsConfig, 4);
  const ts5ReferenceApp = runAdapter(versions.ts5, 'typescript-5.9-reference-app', referenceAppConfig, 5);
  const ts6ReferenceApp = runAdapter(versions.ts6, 'typescript-6-reference-app', referenceAppConfig, 5);
  const ts5ReferenceShared = runAdapter(versions.ts5, 'typescript-5.9-reference-shared', referenceSharedConfig, 6);
  const ts6ReferenceShared = runAdapter(versions.ts6, 'typescript-6-reference-shared', referenceSharedConfig, 6);

  const baseSource = path.join(ROOT, 'fixture', 'base', 'src', 'main.ts');
  const originalHash = crypto.createHash('sha256').update(fs.readFileSync(baseSource)).digest('hex');
  fs.appendFileSync(baseSource, '\n// FSP008 incremental edit\n');
  const editedHash = crypto.createHash('sha256').update(fs.readFileSync(baseSource)).digest('hex');
  const ts6Incremental = runAdapter(versions.ts6, 'typescript-6', baseConfig, 2);
  fs.writeFileSync(baseSource, fs.readFileSync(baseSource, 'utf8').replace('\n// FSP008 incremental edit\n', '\n'));

  let betaProbe = null;
  if (versions.beta) {
    try {
      const betaApi = versions.beta;
      betaProbe = {
        available: true,
        version: getVersion(require('typescript')),
        exports: Object.keys(betaApi).slice(0, 50),
        createSourceFile: typeof betaApi.createSourceFile === 'function',
        parseConfigFileTextToJson: typeof betaApi.parseConfigFileTextToJson === 'function',
      };
    } catch (error) {
      betaProbe = { available: false, reason: error.message };
    }
  } else {
    betaProbe = { available: false, reason: 'typescript/sync unavailable' };
  }

  const betaHistoricalProbe = {
    testedPackage: 'typescript@7.1.0-beta',
    syncExportAvailable: true,
    createSourceFileInSync: false,
    legacyCreateProgramInSync: false,
    productionDependency: false,
  };

  const acceptance = {
    ts5Baseline: Boolean(ts5Base.available && ts5Base.model?.ok),
    ts6Baseline: Boolean(ts6Base.available && ts6Base.model?.ok),
    aliasTs5: Boolean(ts5Alias.available && ts5Alias.model?.ok),
    aliasTs6: Boolean(ts6Alias.available && ts6Alias.model?.ok),
    semanticDiagnosticsTs5: Boolean(ts5Diagnostics.available && ts5Diagnostics.model?.diagnostics?.some((d) => d.code === 2322)),
    semanticDiagnosticsTs6: Boolean(ts6Diagnostics.available && ts6Diagnostics.model?.diagnostics?.some((d) => d.code === 2322)),
    referenceAppTs5: Boolean(ts5ReferenceApp.available && ts5ReferenceApp.model?.sourceFileCount === 1),
    referenceAppTs6: Boolean(ts6ReferenceApp.available && ts6ReferenceApp.model?.sourceFileCount === 1),
    referenceSharedTs5: Boolean(ts5ReferenceShared.available && ts5ReferenceShared.model?.sourceFileCount === 1),
    referenceSharedTs6: Boolean(ts6ReferenceShared.available && ts6ReferenceShared.model?.sourceFileCount === 1),
    modelSupersession: Boolean(
      ts6Base.available &&
      ts6Incremental.available &&
      ts6Base.model.modelVersion !== ts6Incremental.model.modelVersion
    ),
  };

  const evidence = {
    runTimestamp: new Date().toISOString(),
    environment: {
      os: `${os.platform()} ${os.release()} ${os.arch()}`,
      node: process.version,
    },
    packageAvailability: {
      ts5: Boolean(versions.ts5),
      ts6: Boolean(versions.ts6),
      ts71Beta: Boolean(versions.beta),
    },
    ts5Base,
    ts6Base,
    ts5Reference,
    ts6Reference,
    ts5Alias,
    ts6Alias,
    ts5Diagnostics,
    ts6Diagnostics,
    ts5ReferenceApp,
    ts6ReferenceApp,
    ts5ReferenceShared,
    ts6ReferenceShared,
    incremental: {
      originalHash,
      editedHash,
      ts6Incremental,
      modelSupersession:
        ts6Base.available &&
        ts6Incremental.available &&
        ts6Base.model.modelVersion !== ts6Incremental.model.modelVersion,
    },
    betaProbe,
    betaHistoricalProbe,
    acceptance,
  };
  fs.writeFileSync(path.join(RESULTS, 'comparison.json'), JSON.stringify(evidence, null, 2));
  console.log(JSON.stringify(evidence, null, 2));
}

main();
