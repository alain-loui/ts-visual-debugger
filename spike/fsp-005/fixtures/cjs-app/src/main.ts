function nested(value: number): number {
  const result = value * 2;
  return result + 1;
}

class Service {
  charge(amount: number): number {
    const tax = amount * 0.1;
    return amount + tax;
  }
}

async function runAsync(value: number): Promise<number> {
  await new Promise((resolve) => setTimeout(resolve, 20));
  return nested(value);
}

async function main(): Promise<void> {
  const pauseValue = nested(7);
  const service = new Service();
  const charged = service.charge(pauseValue);
  const asyncValue = await runAsync(charged);
  console.log(`FSP005_CJS:${pauseValue}:${charged}:${asyncValue}`);
}

main();
