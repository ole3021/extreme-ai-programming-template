import { afterEach, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { loadComponentChecks, planComponentChecks } from "../internal/component-checks.ts";

const temporaryRoots: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryRoots.splice(0).map((root) => rm(root, { recursive: true, force: true })),
  );
});

async function createRoot(): Promise<string> {
  const root = await mkdtemp(resolve(tmpdir(), "component-checks-"));
  temporaryRoots.push(root);
  await mkdir(resolve(root, "apps"), { recursive: true });
  await mkdir(resolve(root, "contexts"), { recursive: true });
  return root;
}

async function write(root: string, path: string, value: string): Promise<void> {
  const target = resolve(root, path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, value);
}

function manifest(overrides: Record<string, unknown> = {}): string {
  return `${JSON.stringify(
    {
      schemaVersion: 1,
      checks: [
        {
          id: "verify",
          argv: [process.execPath, "--version"],
          cwd: ".",
          onMissingTool: "fail",
        },
      ],
      ...overrides,
    },
    null,
    2,
  )}\n`;
}

describe("component check configuration", () => {
  test("accepts a repository with no components", async () => {
    const root = await createRoot();

    expect(await loadComponentChecks(root)).toEqual({
      components: [],
      problems: [],
    });
  });

  test("loads valid manifests in stable component order", async () => {
    const root = await createRoot();
    await write(root, "contexts/boundary-two/checks.json", manifest());
    await write(root, "apps/runtime-one/checks.json", manifest());

    const result = await loadComponentChecks(root);
    expect(result.problems).toEqual([]);
    expect(result.components.map((component) => component.component.relativeRoot)).toEqual([
      "apps/runtime-one",
      "contexts/boundary-two",
    ]);
  });

  test("uses the default Bun check from a component package", async () => {
    const root = await createRoot();
    await write(
      root,
      "apps/runtime-one/package.json",
      `${JSON.stringify({ scripts: { check: "bun test" } }, null, 2)}\n`,
    );

    const result = await loadComponentChecks(root);
    expect(result.problems).toEqual([]);
    expect(result.components[0]?.manifest.checks).toEqual([
      {
        id: "check",
        argv: ["bun", "run", "check"],
        cwd: ".",
        onMissingTool: "fail",
      },
    ]);
    expect(result.components[0]?.sourcePath).toBe("apps/runtime-one/package.json");
  });

  test("extends or overrides the default Bun check by id", async () => {
    const root = await createRoot();
    await write(
      root,
      "apps/extended/package.json",
      `${JSON.stringify({ scripts: { check: "bun test" } }, null, 2)}\n`,
    );
    await write(
      root,
      "apps/extended/checks.json",
      manifest({
        checks: [
          {
            id: "integration",
            argv: [process.execPath, "--version"],
            cwd: ".",
            onMissingTool: "fail",
          },
        ],
      }),
    );
    await write(
      root,
      "apps/overridden/package.json",
      `${JSON.stringify({ scripts: { check: "bun test" } }, null, 2)}\n`,
    );
    await write(
      root,
      "apps/overridden/checks.json",
      manifest({
        checks: [
          {
            id: "check",
            argv: [process.execPath, "--version"],
            cwd: ".",
            onMissingTool: "fail",
          },
        ],
      }),
    );

    const result = await loadComponentChecks(root);
    expect(result.problems).toEqual([]);
    expect(
      result.components
        .find((component) => component.component.name === "extended")
        ?.manifest.checks.map((check) => check.id),
    ).toEqual(["check", "integration"]);
    expect(
      result.components.find((component) => component.component.name === "overridden")?.manifest
        .checks,
    ).toEqual([
      {
        id: "check",
        argv: [process.execPath, "--version"],
        cwd: ".",
        onMissingTool: "fail",
      },
    ]);
  });

  test("lets an explicit check id override the default for a non-Bun package", async () => {
    const root = await createRoot();
    await write(
      root,
      "apps/runtime-one/package.json",
      `${JSON.stringify(
        {
          packageManager: "pnpm@10.0.0",
          scripts: { check: "pnpm test" },
        },
        null,
        2,
      )}\n`,
    );
    await write(
      root,
      "apps/runtime-one/checks.json",
      manifest({
        checks: [
          {
            id: "check",
            argv: [process.execPath, "--version"],
            cwd: ".",
            onMissingTool: "fail",
          },
        ],
      }),
    );

    const result = await loadComponentChecks(root);

    expect(result.problems).toEqual([]);
    expect(result.components[0]?.manifest.checks).toEqual([
      {
        id: "check",
        argv: [process.execPath, "--version"],
        cwd: ".",
        onMissingTool: "fail",
      },
    ]);
  });

  test("discovers an activated technical package", async () => {
    const root = await createRoot();
    await write(root, "packages/runtime-storage/checks.json", manifest());

    const result = await loadComponentChecks(root);
    expect(result.problems).toEqual([]);
    expect(result.components.map((component) => component.component.relativeRoot)).toEqual([
      "packages/runtime-storage",
    ]);
  });

  test("requires a default script or custom manifest and rejects invalid JSON", async () => {
    const root = await createRoot();
    await mkdir(resolve(root, "apps/runtime-one"), { recursive: true });
    await write(root, "contexts/boundary-one/checks.json", "{invalid");

    const result = await loadComponentChecks(root);
    expect(result.problems).toContainEqual({
      path: "apps/runtime-one/package.json.scripts.check",
      message: "expected a non-empty 'check' script when checks.json is absent",
    });
    expect(
      result.problems.some(
        (problem) =>
          problem.path === "contexts/boundary-one/checks.json" &&
          problem.message.startsWith("invalid JSON:"),
      ),
    ).toBe(true);
  });

  test("rejects a malformed declared default even with an explicit plan", async () => {
    const root = await createRoot();
    await write(
      root,
      "apps/runtime-one/package.json",
      `${JSON.stringify({ scripts: { check: "   " } }, null, 2)}\n`,
    );
    await write(root, "apps/runtime-one/checks.json", manifest());

    expect(await loadComponentChecks(root)).toEqual({
      components: [],
      problems: [
        {
          path: "apps/runtime-one/package.json.scripts.check",
          message: "expected a non-empty string without NUL characters",
        },
      ],
    });
  });

  test("rejects duplicate JSON object keys", async () => {
    const root = await createRoot();
    await write(
      root,
      "apps/runtime-one/checks.json",
      '{"schemaVersion":1,"schemaVersion":1,"checks":[]}',
    );

    expect(await loadComponentChecks(root)).toEqual({
      components: [],
      problems: [
        {
          path: "apps/runtime-one/checks.json",
          message: 'invalid JSON: duplicate object key: $["schemaVersion"]',
        },
      ],
    });
  });

  test("rejects duplicate keys in a component package manifest", async () => {
    const root = await createRoot();
    await write(
      root,
      "apps/runtime-one/package.json",
      '{"scripts":{"check":"bun test","check":"bun run lint"}}\n',
    );

    expect(await loadComponentChecks(root)).toEqual({
      components: [],
      problems: [
        {
          path: "apps/runtime-one/package.json",
          message: 'invalid JSON: duplicate object key: $["scripts"]["check"]',
        },
      ],
    });
  });

  test("rejects a symbolic-link manifest", async () => {
    const root = await createRoot();
    const outside = await mkdtemp(resolve(tmpdir(), "manifest-outside-"));
    temporaryRoots.push(outside);
    await writeFile(resolve(outside, "checks.json"), manifest());
    await mkdir(resolve(root, "apps/runtime-one"), { recursive: true });
    await symlink(
      resolve(outside, "checks.json"),
      resolve(root, "apps/runtime-one/checks.json"),
      "file",
    );

    expect(await loadComponentChecks(root)).toEqual({
      components: [],
      problems: [
        {
          path: "apps/runtime-one/checks.json",
          message: "component check manifest must be a regular file",
        },
      ],
    });
  });

  test("rejects a symbolic-link component package manifest", async () => {
    const root = await createRoot();
    const outside = await mkdtemp(resolve(tmpdir(), "package-outside-"));
    temporaryRoots.push(outside);
    await writeFile(
      resolve(outside, "package.json"),
      `${JSON.stringify({ scripts: { check: "bun test" } })}\n`,
    );
    await mkdir(resolve(root, "apps/runtime-one"), { recursive: true });
    await symlink(
      resolve(outside, "package.json"),
      resolve(root, "apps/runtime-one/package.json"),
      "file",
    );

    expect(await loadComponentChecks(root)).toEqual({
      components: [],
      problems: [
        {
          path: "apps/runtime-one/package.json",
          message: "component package manifest must be a regular file",
        },
      ],
    });
  });

  test("strictly rejects unknown fields and invalid commands", async () => {
    const root = await createRoot();
    await write(
      root,
      "apps/runtime-one/checks.json",
      manifest({
        unexpected: true,
        checks: [
          {
            id: "Bad Id",
            argv: [],
            cwd: "../../../outside",
            onMissingTool: "skip",
            requires: { platforms: ["darwn"] },
            extra: true,
          },
        ],
      }),
    );

    const result = await loadComponentChecks(root);
    const messages = result.problems.map((problem) => `${problem.path}: ${problem.message}`);
    expect(messages).toContain("apps/runtime-one/checks.json.unexpected: unknown property");
    expect(messages).toContain("apps/runtime-one/checks.json.checks[0].extra: unknown property");
    expect(messages).toContain(
      "apps/runtime-one/checks.json.checks[0].id: expected portable kebab-case",
    );
    expect(messages).toContain(
      "apps/runtime-one/checks.json.checks[0].argv: array must not be empty",
    );
    expect(messages).toContain(
      "apps/runtime-one/checks.json.checks[0].cwd: cwd escapes the repository",
    );
    expect(messages).toContain(
      "apps/runtime-one/checks.json.checks[0].onMissingTool: v1 requires onMissingTool to be 'fail'",
    );
    expect(messages).toContain(
      "apps/runtime-one/checks.json.checks[0].requires.platforms[0]: unknown process platform",
    );
  });

  test("preflights an available executable without a shell", async () => {
    const root = await createRoot();
    await write(root, "apps/runtime-one/checks.json", manifest());
    const loaded = await loadComponentChecks(root);

    const plan = await planComponentChecks(root, loaded.components);
    expect(plan).toHaveLength(1);
    expect(plan[0]?.status).toBe("run");
    expect(plan[0]?.check.argv).toEqual([process.execPath, "--version"]);
  });

  test("marks a non-matching platform as an explicit skip", async () => {
    const root = await createRoot();
    await write(
      root,
      "apps/runtime-one/checks.json",
      manifest({
        checks: [
          {
            id: "verify",
            argv: ["missing-tool"],
            cwd: ".",
            requires: { platforms: ["linux"] },
            onMissingTool: "fail",
          },
        ],
      }),
    );
    const loaded = await loadComponentChecks(root);

    const plan = await planComponentChecks(root, loaded.components, {
      platform: "darwin",
      environment: {},
    });
    expect(plan[0]?.status).toBe("skip");
    expect(plan[0]?.reason).toContain("darwin");
  });

  test("blocks a working directory symlink that escapes the repository", async () => {
    const root = await createRoot();
    const outside = await mkdtemp(resolve(tmpdir(), "component-outside-"));
    temporaryRoots.push(outside);
    await mkdir(resolve(root, "apps/runtime-one"), { recursive: true });
    await symlink(outside, resolve(root, "apps/runtime-one/outside-link"), "dir");
    await write(
      root,
      "apps/runtime-one/checks.json",
      manifest({
        checks: [
          {
            id: "verify",
            argv: [process.execPath, "--version"],
            cwd: "outside-link",
            requires: { platforms: ["linux"] },
            onMissingTool: "fail",
          },
        ],
      }),
    );
    const loaded = await loadComponentChecks(root);

    const plan = await planComponentChecks(root, loaded.components, {
      platform: "darwin",
    });
    expect(plan[0]?.status).toBe("blocked");
    expect(plan[0]?.reason).toBe("cwd resolves outside the repository or is not a directory");
  });

  test("blocks missing environment and tools before execution", async () => {
    const root = await createRoot();
    await write(
      root,
      "apps/runtime-one/checks.json",
      manifest({
        checks: [
          {
            id: "environment",
            argv: [process.execPath, "--version"],
            cwd: ".",
            requires: { env: ["REQUIRED_VALUE"] },
            onMissingTool: "fail",
          },
          {
            id: "tool",
            argv: ["definitely-missing-tool"],
            cwd: ".",
            onMissingTool: "fail",
          },
        ],
      }),
    );
    const loaded = await loadComponentChecks(root);

    const plan = await planComponentChecks(root, loaded.components, {
      environment: { PATH: process.env.PATH, REQUIRED_VALUE: "" },
    });
    expect(plan.map((check) => [check.check.id, check.status])).toEqual([
      ["environment", "blocked"],
      ["tool", "blocked"],
    ]);
    expect(plan[0]?.reason).toBe("missing environment: REQUIRED_VALUE");
    expect(plan[1]?.reason).toBe("missing executable: definitely-missing-tool");
  });
});
