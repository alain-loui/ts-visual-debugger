import { Box } from '@shared/box';

function nested(value: number): number {
  function inner(input: number): number {
    return input + 1;
  }
  return inner(value);
}

class Service {
  constructor(private label: string) {}
  run<T>(value: T): T {
    return value;
  }
}

function overload(value: string): string;
function overload(value: number): number;
function overload(value: string | number): string | number {
  return value;
}

const box = new Box<number>(nested(2));
const service = new Service('fsp008');
const text = overload('ok');
const number = overload(42);
console.log(box.value, service.run(text), number);







