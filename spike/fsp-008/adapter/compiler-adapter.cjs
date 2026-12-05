'use strict';

function stableDiscriminator(kind, name, index, position) {
  return `${kind}:${name || 'anonymous'}:${index}:${position}`;
}

function createCompilerAdapter(ts) {
  function createSourceModel(configPath, modelVersion) {
    const fs = require('node:fs');
    if (typeof ts.readConfigFile !== 'function' ||
        typeof ts.parseJsonConfigFileContent !== 'function' ||
        typeof ts.createProgram !== 'function') {
      return {
        modelVersion,
        ok: false,
        unsupported: true,
        reason: 'legacy-compiler-api-unavailable',
        missing: [
          typeof ts.readConfigFile !== 'function' ? 'readConfigFile' : null,
          typeof ts.parseJsonConfigFileContent !== 'function' ? 'parseJsonConfigFileContent' : null,
          typeof ts.createProgram !== 'function' ? 'createProgram' : null,
        ].filter(Boolean),
        entities: [],
        relations: [],
        diagnostics: [],
      };
    }
    const sys = ts.sys || {
      readFile: (fileName) => {
        try { return fs.readFileSync(fileName, 'utf8'); } catch { return undefined; }
      },
      fileExists: fs.existsSync,
      directoryExists: fs.existsSync,
      getCurrentDirectory: () => process.cwd(),
      getDirectories: (dir) => fs.readdirSync(dir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name),
    };
    const configFile = ts.readConfigFile(configPath, sys.readFile);
    if (configFile.error) {
      return {
        modelVersion,
        ok: false,
        diagnostics: [ts.flattenDiagnosticMessageText(configFile.error.messageText, '\n')],
        entities: [],
        relations: [],
      };
    }
    const parsed = ts.parseJsonConfigFileContent(configFile.config, sys, require('node:path').dirname(configPath));
    const start = process.hrtime.bigint();
    let rootNames = parsed.fileNames;
    if (parsed.projectReferences && parsed.projectReferences.length) {
      rootNames = [...parsed.fileNames];
      for (const ref of parsed.projectReferences) {
        const refConfigPath = ref.path.endsWith('.json')
          ? ref.path
          : require('node:path').join(ref.path, 'tsconfig.json');
        const refConfig = ts.readConfigFile(refConfigPath, ts.sys.readFile);
        if (!refConfig.error) {
          const refParsed = ts.parseJsonConfigFileContent(
            refConfig.config,
            ts.sys,
            require('node:path').dirname(refConfigPath),
          );
          rootNames.push(...refParsed.fileNames);
        }
      }
    }
    const program = ts.createProgram({
      rootNames,
      options: parsed.options,
      projectReferences: parsed.projectReferences,
    });
    const checker = program.getTypeChecker();
    const entities = [];
    const relations = [];
    let anonymousIndex = 0;
    let overloadCount = 0;

    for (const sourceFile of program.getSourceFiles()) {
      if (parsed.fileNames.indexOf(sourceFile.fileName) < 0) continue;
      const fileEntity = `fsp008-model-v${modelVersion}:file:${sourceFile.fileName.replace(/\\/g, '/')}`;
      entities.push({
        localId: fileEntity,
        kind: 'file',
        evidence: 'static',
        fileName: sourceFile.fileName,
        textSpan: { start: 0, end: sourceFile.text.length },
      });

      const visit = (node) => {
        const sourcePosition = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
        if (ts.isFunctionDeclaration(node)) {
          const name = node.name ? node.name.text : 'anonymous';
          const symbol = node.name ? checker.getSymbolAtLocation(node.name) : null;
          const overload = node.body ? 0 : ++overloadCount;
          const overloadSignature = overload === 0
            ? 'implementation'
            : `signature:${overload}`;
          const localId = `fsp008-model-v${modelVersion}:function:${name}:${overloadSignature}`;
          entities.push({
            localId,
            kind: 'function',
            evidence: 'static',
            name,
            overload,
            symbolResolved: Boolean(symbol),
            fileName: sourceFile.fileName,
            location: { line: sourcePosition.line + 1, column: sourcePosition.character + 1 },
          });
        } else if (ts.isFunctionExpression(node) || ts.isArrowFunction(node)) {
          anonymousIndex++;
          entities.push({
            localId: `fsp008-model-v${modelVersion}:anonymous:${stableDiscriminator(ts.SyntaxKind[node.kind], null, anonymousIndex, node.getStart(sourceFile))}`,
            kind: 'anonymous-function',
            evidence: 'static',
            name: null,
            fileName: sourceFile.fileName,
            location: { line: sourcePosition.line + 1, column: sourcePosition.character + 1 },
          });
        } else if (ts.isClassDeclaration(node) || ts.isClassExpression(node)) {
          const name = node.name ? node.name.text : 'anonymous-class';
          entities.push({
            localId: `fsp008-model-v${modelVersion}:class:${name}:${node.getStart(sourceFile)}`,
            kind: 'class',
            evidence: 'static',
            name,
            fileName: sourceFile.fileName,
            location: { line: sourcePosition.line + 1, column: sourcePosition.character + 1 },
          });
        } else if (ts.isMethodDeclaration(node)) {
          const name = node.name && ts.isIdentifier(node.name) ? node.name.text : 'method';
          entities.push({
            localId: `fsp008-model-v${modelVersion}:method:${name}:${node.getStart(sourceFile)}`,
            kind: 'method',
            evidence: 'static',
            name,
            fileName: sourceFile.fileName,
            location: { line: sourcePosition.line + 1, column: sourcePosition.character + 1 },
          });
        } else if (ts.isImportDeclaration(node)) {
          const moduleText = node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)
            ? node.moduleSpecifier.text
            : null;
          relations.push({
            kind: 'static-import',
            evidence: 'static',
            from: fileEntity,
            to: moduleText,
            fileName: sourceFile.fileName,
          });
        } else if (ts.isExportDeclaration(node)) {
          relations.push({
            kind: 'static-export',
            evidence: 'static',
            from: fileEntity,
            to: node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)
              ? node.moduleSpecifier.text
              : 'local',
            fileName: sourceFile.fileName,
          });
        }
        ts.forEachChild(node, visit);
      };
      visit(sourceFile);
    }

    const diagnostics = ts.getPreEmitDiagnostics(program).map((diagnostic) => ({
      category: ts.DiagnosticCategory[diagnostic.category],
      code: diagnostic.code,
      message: ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
      fileName: diagnostic.file ? diagnostic.file.fileName : null,
    }));
    const elapsedMs = Number(process.hrtime.bigint() - start) / 1e6;
    const heapUsedBytes = process.memoryUsage().heapUsed;
    return {
      modelVersion,
      ok: true,
      configPath,
      entities,
      relations,
      diagnostics,
      elapsedMs,
      heapUsedBytes,
      sourceFileCount: program.getSourceFiles().filter((sourceFile) => parsed.fileNames.indexOf(sourceFile.fileName) >= 0).length,
    };
  }

  return { createSourceModel };
}

module.exports = { createCompilerAdapter, stableDiscriminator };
