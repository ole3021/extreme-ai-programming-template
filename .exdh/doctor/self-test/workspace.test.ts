import { describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import type { Violation } from "../internal/check-structure.ts";
import { checkWorkspaceRules } from "../internal/workspace.ts";

const requiredWorkspaces = ["apps/*", "contexts/*", "contracts/*", "packages/*"];

function rootManifest(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    name: "governance-root",
    private: true,
    workspaces: requiredWorkspaces,
    ...overrides,
  };
}

async function writeFixture(
  root: string,
  files: Record<string, Record<string, unknown> | string>,
): Promise<void> {
  for (const [path, content] of Object.entries(files)) {
    const absolutePath = resolve(root, path);
    await mkdir(dirname(absolutePath), { recursive: true });
    await writeFile(
      absolutePath,
      typeof content === "string" ? content : `${JSON.stringify(content, null, 2)}\n`,
    );
  }
}

async function withFixture(
  files: Record<string, Record<string, unknown> | string>,
  assertion: (root: string) => Promise<void>,
): Promise<void> {
  const root = await mkdtemp(resolve(tmpdir(), "workspace-rules-"));
  try {
    await writeFixture(root, { "bun.lock": "", "package.json": rootManifest(), ...files });
    await assertion(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

function messages(violations: Violation[], rule: string): string[] {
  return violations.filter((item) => item.rule === rule).map((item) => item.message);
}

async function runGit(root: string, arguments_: string[]): Promise<void> {
  const process = Bun.spawn(["git", ...arguments_], {
    cwd: root,
    stdin: "ignore",
    stdout: "ignore",
    stderr: "pipe",
  });
  const [exitCode, error] = await Promise.all([
    process.exited,
    new Response(process.stderr).text(),
  ]);
  expect(exitCode, error).toBe(0);
}

describe("Doctor workspace rules", () => {
  test("accepts an empty native area and a public app-to-context workspace edge", async () => {
    await withFixture(
      {
        "apps/native/entry.swift": "struct Entry {}\n",
        "apps/runtime/package.json": {
          name: "@fixture/runtime",
          private: true,
          exports: {},
          dependencies: { "@fixture/boundary": "workspace:*" },
          devDependencies: { "@fixture/boundary": "workspace:*" },
        },
        "apps/runtime/src/local.ts": "export const local = true;\n",
        "apps/runtime/src/main.ts": [
          'import type { Boundary } from "@fixture/boundary";',
          'import { publicValue } from "@fixture/boundary/public/value";',
          'import { local } from "./local.ts";',
          "export const result: Boundary = { value: publicValue && local };",
          "",
        ].join("\n"),
        "contexts/boundary/package.json": {
          name: "@fixture/boundary",
          private: true,
          exports: {
            ".": { import: "./src/index.ts", types: "./src/index.ts" },
            "./public/*": "./src/public/*.ts",
          },
        },
        "contexts/boundary/src/index.ts": "export interface Boundary { value: boolean }\n",
        "contexts/boundary/src/public/value.ts": "export const publicValue = true;\n",
      },
      async (root) => {
        expect(await checkWorkspaceRules(root)).toEqual([]);
      },
    );
  });

  test("reports strict root membership, manifest, and single-lock violations", async () => {
    await withFixture(
      {
        "package.json": {
          name: "governance-root",
          private: false,
          workspaces: ["apps/*", "apps/*", "contexts/*", "extra/*", 7],
        },
        "package-lock.json": "{}\n",
        "apps/runtime/package.json": {
          name: "@fixture/runtime",
          exports: {},
        },
        "apps/runtime/fixture/bun.lock": "",
      },
      async (root) => {
        const violations = await checkWorkspaceRules(root);
        const rootMessages = messages(violations, "WORKSPACE-001");
        expect(rootMessages).toContain("root workspace package must be private");
        expect(rootMessages).toContain("every workspace pattern must be a string");
        expect(rootMessages).toContain("workspace patterns must not be duplicated");
        expect(rootMessages.some((message) => message.includes("contracts/*"))).toBe(true);
        expect(rootMessages.some((message) => message.includes("extra/*"))).toBe(true);
        expect(rootMessages).toContain("the Bun workspace uses only the root bun.lock");
        expect(rootMessages).toContain("workspace components must use the single root bun.lock");
      },
    );

    await withFixture({ "package.json": '{"private":true,"private":false}\n' }, async (root) => {
      expect(messages(await checkWorkspaceRules(root), "WORKSPACE-001")[0]).toContain(
        "root package manifest is not strict JSON",
      );
    });
  });

  test("requires the root lockfile to be a regular owned file", async () => {
    await withFixture({}, async (root) => {
      await rm(resolve(root, "bun.lock"));
      expect(messages(await checkWorkspaceRules(root), "WORKSPACE-001")).toContain(
        "root Bun workspace requires one regular non-symbolic-link bun.lock",
      );

      await symlink(resolve(root, "package.json"), resolve(root, "bun.lock"));
      expect(messages(await checkWorkspaceRules(root), "WORKSPACE-001")).toContain(
        "root Bun workspace requires one regular non-symbolic-link bun.lock",
      );
    });
  });

  test("reports invalid, colliding, duplicate package identities and export surfaces", async () => {
    await withFixture(
      {
        "apps/runtime/package.json": { name: "Invalid Name" },
        "contexts/first/package.json": {
          name: "@fixture/shared",
          exports: { ".": "./src/index.ts", import: "./src/index.ts" },
        },
        "contexts/second/package.json": { name: "@fixture/shared", exports: {} },
        "contexts/root-collision/package.json": {
          name: "governance-root",
          exports: null,
        },
      },
      async (root) => {
        const identityMessages = messages(await checkWorkspaceRules(root), "WORKSPACE-002");
        expect(identityMessages.some((message) => message.includes("portable lowercase"))).toBe(
          true,
        );
        expect(identityMessages.some((message) => message.includes("duplicate workspace"))).toBe(
          true,
        );
        expect(identityMessages.some((message) => message.includes("collides with the root"))).toBe(
          true,
        );
        expect(identityMessages.filter((message) => message.includes("exports")).length).toBe(3);
      },
    );
  });

  test("requires direct workspace-star declarations without aliases", async () => {
    await withFixture(
      {
        "package.json": rootManifest({
          dependencies: { "provider-root-alias": "file:./contexts/provider" },
        }),
        "apps/runtime/package.json": {
          name: "@fixture/runtime",
          exports: {},
          dependencies: {
            "@fixture/missing": "workspace:*",
            "@fixture/provider": "^1.0.0",
            "provider-alias": "npm:@fixture/provider@1.0.0",
            "root-alias": "file:../..",
          },
        },
        "contexts/provider/package.json": {
          name: "@fixture/provider",
          exports: { ".": "./src/index.ts" },
        },
        "contexts/provider/src/index.ts": "export const value = true;\n",
      },
      async (root) => {
        const dependencyMessages = messages(await checkWorkspaceRules(root), "WORKSPACE-003");
        expect(dependencyMessages.some((message) => message.includes("must use workspace:*"))).toBe(
          true,
        );
        expect(
          dependencyMessages.some((message) => message.includes("no component provides")),
        ).toBe(true);
        expect(dependencyMessages.some((message) => message.includes("instead of alias"))).toBe(
          true,
        );
        const directionMessages = messages(await checkWorkspaceRules(root), "WORKSPACE-004");
        expect(
          directionMessages.some((message) => message.includes("root governance package")),
        ).toBe(true);
        expect(directionMessages.some((message) => message.includes("product component"))).toBe(
          true,
        );
      },
    );
  });

  test("keeps undeclared, forbidden, and unexported access as orthogonal findings", async () => {
    await withFixture(
      {
        "apps/consumer/package.json": { name: "@fixture/consumer", exports: {} },
        "apps/consumer/src/main.ts": 'import "@fixture/provider/internal";\n',
        "apps/provider/package.json": {
          name: "@fixture/provider",
          exports: { ".": "./src/index.ts" },
        },
        "apps/provider/src/index.ts": "export const value = true;\n",
      },
      async (root) => {
        const violations = await checkWorkspaceRules(root);
        expect(violations.map((item) => item.rule)).toEqual([
          "WORKSPACE-003",
          "WORKSPACE-004",
          "WORKSPACE-005",
        ]);
      },
    );
  });

  test("rejects deterministic owner-direction violations and technical package cycles", async () => {
    await withFixture(
      {
        "package.json": rootManifest({
          dependencies: { "@fixture/runtime": "workspace:*" },
        }),
        "apps/runtime/package.json": { name: "@fixture/runtime", exports: {} },
        "contexts/boundary/package.json": {
          name: "@fixture/boundary",
          exports: {},
          dependencies: { "@fixture/technical-a": "workspace:*" },
        },
        "contracts/schema/package.json": {
          name: "@fixture/schema",
          exports: {},
          dependencies: { "@fixture/technical-a": "workspace:*" },
        },
        "packages/technical-a/package.json": {
          name: "@fixture/technical-a",
          exports: {},
          dependencies: {
            "@fixture/runtime": "workspace:*",
            "@fixture/technical-b": "workspace:*",
          },
        },
        "packages/technical-b/package.json": {
          name: "@fixture/technical-b",
          exports: {},
          dependencies: { "@fixture/technical-a": "workspace:*" },
        },
      },
      async (root) => {
        const directionMessages = messages(await checkWorkspaceRules(root), "WORKSPACE-004");
        expect(directionMessages.some((message) => message.includes("root governance"))).toBe(true);
        expect(directionMessages.some((message) => message.includes("depend on an app"))).toBe(
          true,
        );
        expect(directionMessages.some((message) => message.includes("context must not"))).toBe(
          true,
        );
        expect(directionMessages.some((message) => message.includes("contract must not"))).toBe(
          true,
        );
        expect(directionMessages.some((message) => message.includes("cyclic group"))).toBe(true);
      },
    );
  });

  test("checks import forms, exports, root subpaths, relative escapes, and symlinks", async () => {
    await withFixture(
      {
        "apps/runtime/package.json": {
          name: "@fixture/runtime",
          exports: {},
          dependencies: { "@fixture/provider": "workspace:*" },
        },
        "apps/runtime/src/main.ts": [
          'import type { PublicType } from "@fixture/provider";',
          'export type { PublicType as Reexported } from "@fixture/provider/exact";',
          'import type { PrivateType } from "@fixture/provider/type-private";',
          'void import("@fixture/provider/public/value");',
          'void import("@fixture/provider/dynamic-private");',
          'require("@fixture/provider/blocked");',
          'import "governance-root/internal";',
          'import "../../../contexts/provider/src/index.ts";',
          'import "/private/absolute.ts";',
          'import "file:///private/file-url.ts";',
          "const illustration = 'import \"@fixture/provider/not-real\"';",
          '// import "@fixture/provider/not-real";',
          "const loader = { import: (_value: string) => undefined };",
          'loader.import("@fixture/provider/method-not-real");',
          'import "./linked.ts";',
          "",
        ].join("\n"),
        "contexts/provider/package.json": {
          name: "@fixture/provider",
          exports: {
            ".": { import: "./src/index.ts", types: "./src/index.ts" },
            "./blocked": null,
            "./escape": "./../outside.ts",
            "./exact": "./src/exact.ts",
            "./linked": "./linked",
            "./pattern/*": "./src/*/linked",
            "./pattern-escape/*": "./src/*/../../../outside",
            "./public/*": "./src/public/*.ts",
          },
        },
        "contexts/provider/src/branch/anchor.ts": "export const anchor = true;\n",
        "contexts/provider/src/exact.ts": "export interface PublicType {}\n",
        "contexts/provider/src/index.ts": "export interface PublicType {}\n",
        "contexts/provider/src/public/value.ts": "export const value = true;\n",
      },
      async (root) => {
        await symlink(
          resolve(root, "contexts/provider/src/index.ts"),
          resolve(root, "apps/runtime/src/linked.ts"),
        );
        await symlink(resolve(root, "apps/runtime/src"), resolve(root, "contexts/provider/linked"));
        await symlink(
          resolve(root, "apps/runtime/src"),
          resolve(root, "contexts/provider/src/branch/linked"),
        );
        const violations = await checkWorkspaceRules(root);
        const directionMessages = messages(violations, "WORKSPACE-004");
        const accessMessages = messages(violations, "WORKSPACE-005");
        expect(directionMessages).toEqual([
          "component source must not import the root governance package: governance-root/internal",
        ]);
        expect(accessMessages.some((message) => message.includes("blocked"))).toBe(true);
        expect(accessMessages.some((message) => message.includes("dynamic-private"))).toBe(true);
        expect(accessMessages.some((message) => message.includes("type-private"))).toBe(true);
        expect(accessMessages.some((message) => message.includes("relative import escapes"))).toBe(
          true,
        );
        expect(accessMessages.some((message) => message.includes("absolute filesystem"))).toBe(
          true,
        );
        expect(accessMessages.some((message) => message.includes("file-url"))).toBe(true);
        expect(accessMessages.some((message) => message.includes("export target escapes"))).toBe(
          true,
        );
        expect(accessMessages.some((message) => message.includes("export target resolves"))).toBe(
          true,
        );
        expect(accessMessages.some((message) => message.includes("pattern traverses"))).toBe(true);
        expect(
          accessMessages.some(
            (message) => message.includes("export target escapes") && message.includes("../../../"),
          ),
        ).toBe(true);
        expect(accessMessages.some((message) => message.includes("symbolic link"))).toBe(true);
        expect(accessMessages.some((message) => message.includes("method-not-real"))).toBe(false);
        expect(accessMessages.some((message) => message.includes("not-real"))).toBe(false);
      },
    );
  });

  test("uses Git visible files so ignored output is skipped but tracked output is checked", async () => {
    await withFixture(
      {
        ".gitignore": "dist/\n",
        "apps/runtime/package.json": {
          name: "@fixture/runtime",
          exports: {},
          dependencies: { "@fixture/provider": "workspace:*" },
        },
        "apps/runtime/dist/generated.ts": 'import "@fixture/provider/internal";\n',
        "contexts/provider/package.json": {
          name: "@fixture/provider",
          exports: { ".": "./src/index.ts" },
        },
        "contexts/provider/src/index.ts": "export const value = true;\n",
      },
      async (root) => {
        await runGit(root, ["init", "--quiet"]);
        expect(messages(await checkWorkspaceRules(root), "WORKSPACE-005")).toEqual([]);

        await runGit(root, ["add", "--force", "apps/runtime/dist/generated.ts"]);
        expect(messages(await checkWorkspaceRules(root), "WORKSPACE-005")).toEqual([
          "import bypasses the provider's declared exports: @fixture/provider/internal",
        ]);
      },
    );
  });

  test("honors Git ignore rules without repository metadata", async () => {
    await withFixture(
      {
        ".gitignore": "generated/\n",
        "apps/runtime/package.json": {
          name: "@fixture/runtime",
          exports: {},
          dependencies: { "@fixture/provider": "workspace:*" },
        },
        "apps/runtime/generated/package-lock.json": "{}\n",
        "apps/runtime/generated/private.ts": 'import "@fixture/provider/internal";\n',
        "contexts/provider/package.json": {
          name: "@fixture/provider",
          exports: { ".": "./src/index.ts" },
        },
        "contexts/provider/src/index.ts": "export const value = true;\n",
      },
      async (root) => {
        expect(await Bun.file(resolve(root, ".git")).exists()).toBe(false);
        expect(messages(await checkWorkspaceRules(root), "WORKSPACE-001")).toEqual([]);
        expect(messages(await checkWorkspaceRules(root), "WORKSPACE-005")).toEqual([]);
      },
    );
  });
});
