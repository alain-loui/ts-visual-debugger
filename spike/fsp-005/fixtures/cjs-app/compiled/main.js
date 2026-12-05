"use strict";
function nested(value) {
    const result = value * 2;
    return result + 1;
}
class Service {
    charge(amount) {
        const tax = amount * 0.1;
        return amount + tax;
    }
}
async function runAsync(value) {
    await new Promise((resolve) => setTimeout(resolve, 20));
    return nested(value);
}
async function main() {
    const pauseValue = nested(7);
    const service = new Service();
    const charged = service.charge(pauseValue);
    const asyncValue = await runAsync(charged);
    console.log(`FSP005_CJS:${pauseValue}:${charged}:${asyncValue}`);
}
main();
//# sourceMappingURL=main.js.map