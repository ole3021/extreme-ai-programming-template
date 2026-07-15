import { afterEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { type ExdhConfig, loadExdhConfig } from "../internal/exdh-config.ts";

const temporaryRoots: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryRoots.splice(0).map((root) => rm(root, { recursive: true, force: true })),
  );
});

async function createRoot(): Promise<string> {
  const root = await mkdtemp(resolve(tmpdir(), "exdh-config-"));
  temporaryRoots.push(root);
  return root;
}

function validConfig(language: "en" | "zh-CN" = "en"): ExdhConfig {
  return {
    schemaVersion: 3,
    domain: { language },
  };
}

async function writeConfig(root: string, value: unknown): Promise<void> {
  await writeFile(resolve(root, "ExDH.json"), `${JSON.stringify(value, null, 2)}\n`);
}

describe("ExDH configuration loader", () => {
  test("loads the exact v3 English and Chinese configurations", async () => {
    for (const language of ["en", "zh-CN"] as const) {
      const root = await createRoot();
      await writeConfig(root, validConfig(language));
      expect(await loadExdhConfig(root)).toEqual({
        config: validConfig(language),
        problems: [],
      });
    }
  });

  test("reports a missing or non-ordinary configuration", async () => {
    const missingRoot = await createRoot();
    expect(await loadExdhConfig(missingRoot)).toEqual({
      problems: [{ path: "ExDH.json", message: "configuration file is missing" }],
    });

    const linkedRoot = await createRoot();
    const outside = await createRoot();
    await writeConfig(outside, validConfig());
    await symlink(resolve(outside, "ExDH.json"), resolve(linkedRoot, "ExDH.json"), "file");
    expect(await loadExdhConfig(linkedRoot)).toEqual({
      problems: [{ path: "ExDH.json", message: "expected a regular non-symlink file" }],
    });
  });

  test("rejects duplicate JSON keys", async () => {
    const root = await createRoot();
    await writeFile(resolve(root, "ExDH.json"), '{"schemaVersion":3,"schemaVersion":3}\n');
    expect(await loadExdhConfig(root)).toEqual({
      problems: [
        {
          path: "ExDH.json",
          message: 'invalid JSON: duplicate object key: $["schemaVersion"]',
        },
      ],
    });
  });

  test("rejects unknown properties at every level", async () => {
    const root = await createRoot();
    const value = {
      ...validConfig(),
      unexpected: true,
      domain: { ...validConfig().domain, unexpected: true },
    };
    await writeConfig(root, value);
    expect((await loadExdhConfig(root)).problems).toEqual([
      { path: "ExDH.json.domain.unexpected", message: "unknown property" },
      { path: "ExDH.json.unexpected", message: "unknown property" },
    ]);
  });

  test("rejects incompatible versions and languages", async () => {
    const root = await createRoot();
    await writeConfig(root, {
      ...validConfig(),
      schemaVersion: 2,
      domain: { language: "fr" },
    });
    expect((await loadExdhConfig(root)).problems).toEqual([
      { path: "ExDH.json.domain.language", message: "expected 'en' or 'zh-CN'" },
      { path: "ExDH.json.schemaVersion", message: "expected 3" },
    ]);
  });

  test("rejects every removed v2 option instead of treating Core rules as settings", async () => {
    const root = await createRoot();
    await writeConfig(root, {
      ...validConfig(),
      coreProtocolVersion: 2,
      profile: { id: "bun-typescript", version: 1 },
      documentation: { mode: "domain-first", componentReadmes: "intent-only" },
      records: { path: ".exdh/decisions", format: "json" },
    });
    expect((await loadExdhConfig(root)).problems).toEqual([
      { path: "ExDH.json.coreProtocolVersion", message: "unknown property" },
      { path: "ExDH.json.documentation", message: "unknown property" },
      { path: "ExDH.json.profile", message: "unknown property" },
      { path: "ExDH.json.records", message: "unknown property" },
    ]);
  });

  test("rejects missing nested objects without inventing defaults", async () => {
    const root = await createRoot();
    await writeConfig(root, { schemaVersion: 3 });
    expect((await loadExdhConfig(root)).problems).toEqual([
      { path: "ExDH.json.domain", message: "expected an object" },
    ]);
  });
});
