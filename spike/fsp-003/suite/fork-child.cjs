'use strict';

process.send({
  nodeVersion: process.version,
  preloadVisible: Boolean(globalThis.__FSP003_HOOKS__),
  claimedPid: process.env.FSP003_CLAIMED_BY_PID || null,
  execArgv: process.execArgv,
});
