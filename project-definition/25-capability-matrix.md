# 25 — Capability Matrix

| Capability | Status | Evidence |
|---|---|---|
| js-debug DAP observation | PASS | FSP-001 |
| Direct Node launch bootstrap | PASS within scope | FSP-002 |
| CJS module hooks | PARTIAL/PASS narrow | FSP-003 |
| ESM module hooks | PARTIAL/PASS narrow | FSP-003 CLI |
| Runtime event capture | PASS narrow lane | FSP-004 |
| Original-source CJS debugging | PASS Node 26 | FSP-005 |
| Original-source ESM debugging | NOT TESTED | FSP-005 |
| Async context supported lane | PASS | FSP-006 |
| Unknown/custom async causality | COVERED AS UNKNOWN | FSP-006 |
| Secure named-pipe transport | PASS narrow lane | FSP-007 |
| TypeScript 5.9 static model | PASS | FSP-008 |
| TypeScript 6 static model | PASS | FSP-008 |
| TypeScript 7.1 stable adapter | NOT AVAILABLE | FSP-008 beta isolated |
| Synthetic graph renderer | PASS | FSP-009 |
| Real React/webview renderer | NOT TESTED | FSP-009 |
| Overview capture overhead | SYNTHETIC PARTIAL | FSP-010 |
| Argument capture overhead | SYNTHETIC PARTIAL | FSP-010 |
| Mutation/deep capture overhead | CLIFF DETECTED | FSP-010 |
| Production thresholds | NOT DECLARED | FSP-010 |
| Worker/child isolation | NOT READY | FSP-002/003 |
| Universal process isolation | NOT TESTED | FSP-002/003 |
