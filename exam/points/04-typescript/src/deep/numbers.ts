export const enum Small { One = 1, Two }
export enum Color { Red, Green = 5, Blue, Name = "name" }
export namespace Tools {
  export const twice = (n: number) => n * 2;
}
export type OnlyType = { a: number };
export default function sum(...all: number[]): number {
  return all.reduce((a, b) => a + b, 0);
}
