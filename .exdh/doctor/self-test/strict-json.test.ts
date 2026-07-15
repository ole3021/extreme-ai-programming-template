import { describe, expect, test } from "bun:test";
import { parseJsonWithUniqueKeys } from "../internal/strict-json.ts";

describe("strict JSON parsing", () => {
  test("returns valid JSON values", () => {
    expect(parseJsonWithUniqueKeys('{"schemaVersion":1,"items":[{"id":"one"}]}')).toEqual({
      schemaVersion: 1,
      items: [{ id: "one" }],
    });
  });

  test("rejects duplicate keys at nested paths", () => {
    expect(() => parseJsonWithUniqueKeys('{"items":[{"id":"one","id":"two"}]}')).toThrow(
      'duplicate object key: $["items"][0]["id"]',
    );
  });

  test("detects equivalent escaped key spellings", () => {
    expect(() => parseJsonWithUniqueKeys('{"name":1,"n\\u0061me":2}')).toThrow(
      'duplicate object key: $["name"]',
    );
  });
});
