'use strict';

const ts = require('typescript');

function transformJavaScript(code, sourceName) {
  const source = ts.createSourceFile(sourceName, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const fnStack = [];

  const visitor = (context) => {
    const factory = context.factory;
    const visit = (node) => {
      if (ts.isFunctionDeclaration(node) && node.name) {
        const name = node.name.text;
        const params = node.parameters.map((p) => p.name && ts.isIdentifier(p.name) ? p.name.text : 'arg');
        fnStack.push(name);

        const bodyStatements = node.body ? node.body.statements.map((stmt) => ts.visitNode(stmt, visit)) : [];
        const argArray = factory.createArrayLiteralExpression(
          params.map((p) => factory.createIdentifier(p)),
          false,
        );
        const invName = '__fsp4Invocation';
        const enterStmt = factory.createVariableStatement(
          undefined,
          factory.createVariableDeclarationList([
            factory.createVariableDeclaration(
              invName,
              undefined,
              undefined,
              factory.createCallExpression(
                factory.createPropertyAccessExpression(
                  factory.createIdentifier('__fsp4'),
                  'enter',
                ),
                undefined,
                [
                  factory.createStringLiteral(sourceName),
                  factory.createStringLiteral(name),
                  argArray,
                ],
              ),
            ),
          ], ts.NodeFlags.Const),
        );
        const completionVar = factory.createVariableStatement(
          undefined,
          factory.createVariableDeclarationList([
            factory.createVariableDeclaration('__fsp4Completion', undefined, undefined, factory.createStringLiteral('returned')),
          ], ts.NodeFlags.Let),
        );
        const catchClause = factory.createCatchClause(
          '__fsp4Error',
          factory.createBlock([
            factory.createExpressionStatement(
              factory.createCallExpression(
                factory.createPropertyAccessExpression(factory.createIdentifier('__fsp4'), 'exception'),
                undefined,
                [factory.createIdentifier(invName), factory.createIdentifier('__fsp4Error')],
              ),
            ),
            factory.createExpressionStatement(
              factory.createAssignment(
                factory.createIdentifier('__fsp4Completion'),
                factory.createStringLiteral('threw'),
              ),
            ),
            factory.createThrowStatement(factory.createIdentifier('__fsp4Error')),
          ]),
        );
        const finallyBlock = factory.createBlock([
          factory.createExpressionStatement(
            factory.createCallExpression(
              factory.createPropertyAccessExpression(factory.createIdentifier('__fsp4'), 'exit'),
              undefined,
              [factory.createIdentifier(invName), factory.createIdentifier('__fsp4Completion')],
            ),
          ),
        ]);
        const tryStmt = factory.createTryStatement(
          factory.createBlock(bodyStatements, true),
          catchClause,
          finallyBlock,
        );
        const body = factory.createBlock([enterStmt, completionVar, tryStmt], true);
        fnStack.pop();
        return factory.updateFunctionDeclaration(
          node,
          node.modifiers,
          node.asteriskToken,
          node.name,
          node.typeParameters,
          node.parameters,
          node.type,
          body,
        );
      }

      if (ts.isReturnStatement(node) && fnStack.length) {
        if (!node.expression) return node;
        const expr = ts.visitNode(node.expression, visit);
        return factory.updateReturnStatement(
          node,
          factory.createCallExpression(
            factory.createPropertyAccessExpression(factory.createIdentifier('__fsp4'), 'returnValue'),
            undefined,
            [factory.createIdentifier('__fsp4Invocation'), expr],
          ),
        );
      }

      if (ts.isCallExpression(node) && fnStack.length) {
        const calleeText = node.expression.getText(source);
        if (!calleeText.startsWith('__fsp4') && !calleeText.startsWith('console.') &&
            !calleeText.startsWith('require(')) {
          const args = node.arguments.map((arg) => ts.visitNode(arg, visit));
          const invocation = factory.createIdentifier('__fsp4Invocation');
          const callee = ts.visitNode(node.expression, visit);
          const callback = factory.createArrowFunction(
            undefined,
            undefined,
            [],
            undefined,
            factory.createToken(ts.SyntaxKind.EqualsGreaterThanToken),
            factory.createCallExpression(callee, node.typeArguments, args),
          );
          return factory.createCallExpression(
            factory.createPropertyAccessExpression(factory.createIdentifier('__fsp4'), 'call'),
            undefined,
            [
              invocation,
              factory.createStringLiteral(sourceName),
              factory.createStringLiteral(calleeText),
              factory.createArrayLiteralExpression(args, false),
              callback,
            ],
          );
        }
      }

      if (ts.isBinaryExpression(node) &&
          (node.operatorToken.kind === ts.SyntaxKind.EqualsToken ||
           node.operatorToken.kind === ts.SyntaxKind.PlusEqualsToken ||
           node.operatorToken.kind === ts.SyntaxKind.MinusEqualsToken ||
           node.operatorToken.kind === ts.SyntaxKind.AsteriskAsteriskEqualsToken ||
           node.operatorToken.kind === ts.SyntaxKind.AsteriskEqualsToken ||
           node.operatorToken.kind === ts.SyntaxKind.SlashEqualsToken)) {
        const leftText = node.left.getText(source);
        if (ts.isPropertyAccessExpression(node.left)) {
          const objectExpr = ts.visitNode(node.left.expression, visit);
          const propertyName = ts.visitNode(node.left.name, visit);
          let rightExpr = ts.visitNode(node.right, visit);
          if (node.operatorToken.kind !== ts.SyntaxKind.EqualsToken) {
            const operator =
              node.operatorToken.kind === ts.SyntaxKind.PlusEqualsToken ? '+' :
              node.operatorToken.kind === ts.SyntaxKind.MinusEqualsToken ? '-' :
              node.operatorToken.kind === ts.SyntaxKind.AsteriskEqualsToken ? '*' :
              node.operatorToken.kind === ts.SyntaxKind.SlashEqualsToken ? '/' : '**';
            const opToken = operator === '+' ? ts.SyntaxKind.PlusToken :
              operator === '-' ? ts.SyntaxKind.MinusToken :
              operator === '*' ? ts.SyntaxKind.AsteriskToken :
              operator === '/' ? ts.SyntaxKind.SlashToken : ts.SyntaxKind.AsteriskAsteriskToken;
            rightExpr = factory.createBinaryExpression(
              factory.createPropertyAccessExpression(objectExpr, propertyName.text),
              factory.createToken(opToken),
              rightExpr,
            );
          }
          return factory.createBinaryExpression(
            node.left,
            factory.createToken(ts.SyntaxKind.EqualsToken),
            factory.createCallExpression(
              factory.createPropertyAccessExpression(factory.createIdentifier('__fsp4'), 'assign'),
              undefined,
              [objectExpr, factory.createStringLiteral(propertyName.text), rightExpr],
            ),
          );
        }
      }

      return ts.visitEachChild(node, visit, context);
    };
    return (node) => ts.visitNode(node, visit);
  };

  const result = ts.transform(source, [visitor]);
  const transformed = result.transformed[0];
  const printer = ts.createPrinter({ newLine: ts.NewLineKind.LineFeed });
  const printed = printer.printFile(transformed);
  result.dispose();
  return `const __fsp4 = globalThis.__FSP004_SDK__;\n${printed}`;
}

module.exports = { transformJavaScript };
