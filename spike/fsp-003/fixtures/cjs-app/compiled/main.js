"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
const helper_1 = require("./helper");
const ignored_1 = require("./generated-excluded/ignored");
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { depLabel } = require('fsp003-dep-cjs');
function pausePoint(i) {
    const label = `cjs-${i}`; // FSP-003 CJS breakpoint target (TS line 10)
    const val = (0, helper_1.compute)(i, 2);
    return `${label}:${val}`;
}
function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
async function main() {
    const out = process.env.FSP003_APP_OUT;
    const values = [];
    for (let i = 0; i < 2; i++) {
        values.push(pausePoint(i));
    }
    const dep = depLabel('cjs');
    const exc = (0, ignored_1.ignoredMarker)();
    const base = path.basename(__filename);
    console.log(`FSP003_CJS_STDOUT:${values.join(',')};${dep};${exc}`);
    await sleep(1400);
    const g = globalThis;
    const hooks = g.__FSP003_HOOKS__;
    const report = {
        format: 'commonjs',
        nodeVersion: process.version,
        base,
        values,
        dep,
        exc,
        transformedList: Array.isArray(g.__FSP003_XFORM_LOG__) ? g.__FSP003_XFORM_LOG__ : [],
        secondaryLog: Array.isArray(g.__FSP003_SECONDARY_LOG__) ? g.__FSP003_SECONDARY_LOG__ : [],
        hookReport: hooks && typeof hooks.getReport === 'function' ? hooks.getReport() : null,
        done: true,
    };
    if (out) {
        fs.mkdirSync(path.dirname(out), { recursive: true });
        fs.writeFileSync(out, JSON.stringify(report, null, 2));
    }
    console.log('FSP003_CJS_STDOUT:done');
}
main();
//# sourceMappingURL=main.js.map