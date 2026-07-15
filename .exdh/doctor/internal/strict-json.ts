function skipWhitespace(source: string, start: number): number {
  let index = start;
  while (
    source[index] === " " ||
    source[index] === "\t" ||
    source[index] === "\n" ||
    source[index] === "\r"
  ) {
    index += 1;
  }
  return index;
}

class DuplicateKeyScanner {
  private index = 0;
  private readonly duplicates: string[] = [];

  constructor(private readonly source: string) {}

  scan(): string[] {
    this.index = skipWhitespace(this.source, this.index);
    this.parseValue("$");
    return [...new Set(this.duplicates)].sort();
  }

  private parseValue(path: string): void {
    this.index = skipWhitespace(this.source, this.index);
    const character = this.source[this.index];
    if (character === "{") {
      this.parseObject(path);
      return;
    }
    if (character === "[") {
      this.parseArray(path);
      return;
    }
    if (character === '"') {
      this.parseString();
      return;
    }

    while (this.index < this.source.length && !/[\s,}\]]/.test(this.source[this.index] ?? "")) {
      this.index += 1;
    }
  }

  private parseObject(path: string): void {
    this.index += 1;
    this.index = skipWhitespace(this.source, this.index);
    if (this.source[this.index] === "}") {
      this.index += 1;
      return;
    }

    const keys = new Set<string>();
    while (this.index < this.source.length) {
      this.index = skipWhitespace(this.source, this.index);
      const key = this.parseString();
      const keyPath = `${path}[${JSON.stringify(key)}]`;
      if (keys.has(key)) {
        this.duplicates.push(keyPath);
      } else {
        keys.add(key);
      }

      this.index = skipWhitespace(this.source, this.index);
      this.index += 1; // JSON.parse already proved this character is ':'.
      this.parseValue(keyPath);
      this.index = skipWhitespace(this.source, this.index);
      if (this.source[this.index] === "}") {
        this.index += 1;
        return;
      }
      this.index += 1; // JSON.parse already proved this character is ','.
    }
  }

  private parseArray(path: string): void {
    this.index += 1;
    this.index = skipWhitespace(this.source, this.index);
    if (this.source[this.index] === "]") {
      this.index += 1;
      return;
    }

    let itemIndex = 0;
    while (this.index < this.source.length) {
      this.parseValue(`${path}[${itemIndex}]`);
      itemIndex += 1;
      this.index = skipWhitespace(this.source, this.index);
      if (this.source[this.index] === "]") {
        this.index += 1;
        return;
      }
      this.index += 1; // JSON.parse already proved this character is ','.
    }
  }

  private parseString(): string {
    const start = this.index;
    this.index += 1;
    while (this.index < this.source.length) {
      const character = this.source[this.index];
      if (character === "\\") {
        this.index += 2;
        continue;
      }
      this.index += 1;
      if (character === '"') {
        return JSON.parse(this.source.slice(start, this.index));
      }
    }
    return "";
  }
}

export function parseJsonWithUniqueKeys(source: string): unknown {
  const value: unknown = JSON.parse(source);
  const duplicatePaths = new DuplicateKeyScanner(source).scan();
  if (duplicatePaths.length > 0) {
    throw new SyntaxError(
      `duplicate object key${duplicatePaths.length === 1 ? "" : "s"}: ${duplicatePaths.join(", ")}`,
    );
  }
  return value;
}
