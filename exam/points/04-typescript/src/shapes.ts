export abstract class Shape {
  constructor(public readonly name: string, protected size = 2) {}
  abstract area(): number;
}
export class Square extends Shape {
  #secret = "kept";
  declare later: string;
  override area(): number {
    return this.size ** 2;
  }
  get secret() {
    return this.#secret;
  }
  static {
    Shape.prototype.toString = function () {
      return `shape ${this.name}`;
    };
  }
}
