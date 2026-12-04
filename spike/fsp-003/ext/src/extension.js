const vscode = require('vscode');

function activate(context) {
  context.subscriptions.push(
    vscode.debug.registerDebugAdapterTrackerFactory('*', {
      createDebugAdapterTracker() {
        return {
          onDidSendMessage() {},
          onWillReceiveMessage() {},
          onWillStartSession() {},
          onDidSendError() {},
        };
      },
    }),
  );
}

function deactivate() {}

module.exports = { activate, deactivate };
