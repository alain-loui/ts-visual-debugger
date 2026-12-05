function compute(a: number, b: number): number {
  const sum = a + b;
  return sum * 2;
}

function mutate(record: { count: number; password: string }): number {
  record.count += 1;
  record.password = 'visible-secret';
  return record.count;
}

function fail(message: string): never {
  throw new Error(message);
}

function factorial(n: number): number {
  if (n <= 1) return 1;
  return n * factorial(n - 1);
}

async function main(): Promise<void> {
  const record = { count: 1, password: 'initial-secret' };
  const value = compute(2, 3);
  const count = mutate(record);
  const factorialValue = factorial(4);
  let caught = '';
  try {
    fail('expected failure');
  } catch (error) {
    caught = error instanceof Error ? error.message : String(error);
  }
  await new Promise((resolve) => setTimeout(resolve, 1400));
  console.log(`FSP004_CJS:${value}:${count}:${factorialValue}:${caught}`);
}

main();
