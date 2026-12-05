"use strict";
function compute(a, b) {
    const sum = a + b;
    return sum * 2;
}
function mutate(record) {
    record.count += 1;
    record.password = 'visible-secret';
    return record.count;
}
function fail(message) {
    throw new Error(message);
}
function factorial(n) {
    if (n <= 1)
        return 1;
    return n * factorial(n - 1);
}
async function main() {
    const record = { count: 1, password: 'initial-secret' };
    const value = compute(2, 3);
    const count = mutate(record);
    const factorialValue = factorial(4);
    let caught = '';
    try {
        fail('expected failure');
    }
    catch (error) {
        caught = error instanceof Error ? error.message : String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 1400));
    console.log(`FSP004_CJS:${value}:${count}:${factorialValue}:${caught}`);
}
main();
//# sourceMappingURL=main.js.map