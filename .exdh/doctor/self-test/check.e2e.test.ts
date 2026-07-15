import { afterEach, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

interface FixtureCheck {
  id: string;
  argv: string[];
  cwd: string;
  onMissingTool: "fail";
}

interface RunResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

const temporaryRoots: string[] = [];
const productionCheckModule = pathToFileURL(resolve(import.meta.dir, "../internal/check.ts")).href;

afterEach(async () => {
  await Promise.all(
    temporaryRoots.splice(0).map((root) => rm(root, { recursive: true, force: true })),
  );
});

async function write(root: string, path: string, content: string): Promise<void> {
  const target = resolve(root, path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, content);
}

async function exists(path: string): Promise<boolean> {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

async function writeManifest(root: string, checks: FixtureCheck[]): Promise<void> {
  await writeManifestAt(root, "apps/runtime-one", checks);
}

async function writeManifestAt(
  root: string,
  componentRoot: string,
  checks: FixtureCheck[],
): Promise<void> {
  await write(
    root,
    `${componentRoot}/checks.json`,
    `${JSON.stringify({ schemaVersion: 1, checks }, null, 2)}\n`,
  );
}

async function createFixture(): Promise<{
  root: string;
  eventsPath: string;
}> {
  const root = await mkdtemp(resolve(tmpdir(), "root-check-e2e-"));
  temporaryRoots.push(root);
  const eventsPath = resolve(root, "events.log");

  const files: Record<string, string> = {
    ".gitignore": "events.log\n",
    "AGENTS.md": "# Fixture agent entrypoint\n",
    "README.md": "# Fixture\n",
    "ExDH.json": `${JSON.stringify(
      {
        schemaVersion: 3,
        domain: { language: "en" },
      },
      null,
      2,
    )}\n`,
    "package.json":
      '{"private":true,"type":"module","scripts":{"typecheck":"bun --version","lint":"bun --version","test":"bun test ./.exdh/doctor/self-test"}}\n',
    ".exdh/doctor/cli.ts": "export {};\n",
    ".exdh/doctor/self-test/repository.test.ts": [
      'import { test } from "bun:test";',
      'import { appendFileSync } from "node:fs";',
      "",
      'test("repository governance", () => {',
      `  appendFileSync(${JSON.stringify(eventsPath)}, "repository\\n");`,
      "});",
      "",
    ].join("\n"),
    "apps/runtime-one/gate.ts": [
      'import { appendFileSync, readFileSync, rmSync, writeFileSync } from "node:fs";',
      "",
      "const [operation, ...arguments_] = process.argv.slice(2);",
      'if (operation === "append") {',
      "  const [events, label, literal] = arguments_;",
      '  appendFileSync(events ?? "", (label ?? "") + (literal === undefined ? "" : "|" + literal) + "\\n");',
      '} else if (operation === "exit") {',
      "  const [events, label, exitCode] = arguments_;",
      '  appendFileSync(events ?? "", (label ?? "") + "\\n");',
      "  process.exit(Number(exitCode));",
      '} else if (operation === "delete-cwd") {',
      "  const [events, label, target] = arguments_;",
      '  appendFileSync(events ?? "", (label ?? "") + "\\n");',
      '  rmSync(target ?? "", { recursive: true, force: true });',
      '} else if (operation === "rewrite-manifest") {',
      "  const [events, label, manifestPath, replacementMarker] = arguments_;",
      '  appendFileSync(events ?? "", (label ?? "") + "\\n");',
      '  const manifest = JSON.parse(readFileSync(manifestPath ?? "", "utf8"));',
      '  const target = manifest.checks.find((check: { id: string }) => check.id === "beta");',
      '  target.argv = [process.execPath, "gate.ts", "touch", replacementMarker];',
      '  writeFileSync(manifestPath ?? "", JSON.stringify(manifest, null, 2) + "\\n");',
      '} else if (operation === "rewrite-package-check") {',
      "  const [events, label, packagePath, replacementMarker] = arguments_;",
      '  appendFileSync(events ?? "", (label ?? "") + "\\n");',
      '  const packageManifest = JSON.parse(readFileSync(packagePath ?? "", "utf8"));',
      '  packageManifest.scripts.check = "bun run gate.ts touch " + replacementMarker;',
      '  writeFileSync(packagePath ?? "", JSON.stringify(packageManifest, null, 2) + "\\n");',
      '} else if (operation === "append-source-newline") {',
      "  const [events, label, sourcePath] = arguments_;",
      '  appendFileSync(events ?? "", (label ?? "") + "\\n");',
      '  appendFileSync(sourcePath ?? "", "\\n");',
      '} else if (operation === "touch") {',
      "  const [target] = arguments_;",
      '  writeFileSync(target ?? "", "executed\\n");',
      "} else {",
      '  throw new Error("unknown gate operation: " + operation);',
      "}",
      "",
    ].join("\n"),
    ".exdh/doctor/self-test/run-check.ts": [
      `import { runChecks } from ${JSON.stringify(productionCheckModule)};`,
      `const exitCode = await runChecks(${JSON.stringify(root)}, process.argv.slice(2));`,
      "process.exit(exitCode);",
      "",
    ].join("\n"),
  };

  for (const skill of ["core", "feature", "doctor", "evolve"]) {
    files[`.agents/skills/exdh-${skill}/SKILL.md`] = `# ExDH ${skill}\n`;
    files[`.agents/skills/exdh-${skill}/agents/openai.yaml`] = "interface: {}\n";
  }

  for (const [path, content] of Object.entries(files)) {
    await write(root, path, content);
  }

  return { root, eventsPath };
}

async function runFixture(root: string, arguments_: string[] = []): Promise<RunResult> {
  const child = Bun.spawn(
    [process.execPath, resolve(root, ".exdh/doctor/self-test/run-check.ts"), ...arguments_],
    {
      cwd: root,
      env: process.env,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    },
  );
  const [exitCode, stdout, stderr] = await Promise.all([
    child.exited,
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);
  return { exitCode, stdout, stderr };
}

describe("root component-check orchestration", () => {
  test("executes the default Bun component check without checks.json", async () => {
    const { root, eventsPath } = await createFixture();
    await write(
      root,
      "apps/runtime-one/package.json",
      `${JSON.stringify(
        {
          scripts: {
            check: `bun run gate.ts append ${eventsPath} default`,
          },
        },
        null,
        2,
      )}\n`,
    );
    const result = await runFixture(root);

    expect(result.exitCode).toBe(0);
    expect((await readFile(eventsPath, "utf8")).split("\n")).toEqual(["repository", "default", ""]);
    expect(result.stdout).toContain("RUN apps/runtime-one:check");
  });

  test("initial preflight failure executes neither repository tests nor gates", async () => {
    const { root, eventsPath } = await createFixture();
    await writeManifest(root, [
      {
        id: "alpha",
        argv: ["definitely-missing-root-check-tool"],
        cwd: ".",
        onMissingTool: "fail",
      },
    ]);

    const result = await runFixture(root);

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain(
      "Preflight failed; no repository tests or component checks were executed.",
    );
    expect(await exists(eventsPath)).toBe(false);
  });

  test("lists, preflights, and runs checks in qualified-id dictionary order", async () => {
    const { root, eventsPath } = await createFixture();
    await writeManifest(root, [
      {
        id: "zeta",
        argv: [process.execPath, "gate.ts", "append", eventsPath, "zeta"],
        cwd: ".",
        onMissingTool: "fail",
      },
      {
        id: "alpha",
        argv: [process.execPath, "gate.ts", "append", eventsPath, "alpha"],
        cwd: ".",
        onMissingTool: "fail",
      },
      {
        id: "middle",
        argv: [process.execPath, "gate.ts", "append", eventsPath, "middle"],
        cwd: ".",
        onMissingTool: "fail",
      },
    ]);

    const listed = await runFixture(root, ["--list"]);
    const dryRun = await runFixture(root, ["--dry-run"]);
    const executed = await runFixture(root);
    const idsFrom = (output: string, prefix: string): string[] =>
      output
        .split("\n")
        .filter((line) => line.startsWith(prefix))
        .map((line) => line.split(" ")[1] ?? "");
    const expected = ["apps/runtime-one:alpha", "apps/runtime-one:middle", "apps/runtime-one:zeta"];

    expect(listed.exitCode).toBe(0);
    expect(dryRun.exitCode).toBe(0);
    expect(executed.exitCode).toBe(0);
    expect(idsFrom(listed.stdout, "REGISTERED ")).toEqual(expected);
    expect(idsFrom(dryRun.stdout, "RUN ")).toEqual(expected);
    expect(idsFrom(executed.stdout, "RUN ")).toEqual(expected);
    expect((await readFile(eventsPath, "utf8")).split("\n")).toEqual([
      "repository",
      "alpha",
      "middle",
      "zeta",
      "",
    ]);
  });

  test("fails when the final gate rewrites its own configuration", async () => {
    const { root, eventsPath } = await createFixture();
    const manifestPath = resolve(root, "apps/runtime-one/checks.json");
    await writeManifest(root, [
      {
        id: "alpha",
        argv: [
          process.execPath,
          "gate.ts",
          "append-source-newline",
          eventsPath,
          "alpha",
          manifestPath,
        ],
        cwd: ".",
        onMissingTool: "fail",
      },
    ]);

    const result = await runFixture(root);

    expect(result.exitCode).toBe(1);
    expect((await readFile(eventsPath, "utf8")).split("\n")).toEqual(["repository", "alpha", ""]);
    expect(result.stderr).toContain(
      'BLOCKED apps/runtime-one:alpha reason="component gate configuration plan changed during execution"',
    );
  });

  test("passes literal argv, runs stable order, propagates exit 37, and stops", async () => {
    const { root, eventsPath } = await createFixture();
    const shellMarker = resolve(root, "shell-expanded");
    const literal = `$(touch ${shellMarker})`;
    await writeManifest(root, [
      {
        id: "gamma",
        argv: [process.execPath, "gate.ts", "append", eventsPath, "gamma"],
        cwd: ".",
        onMissingTool: "fail",
      },
      {
        id: "beta",
        argv: [process.execPath, "gate.ts", "exit", eventsPath, "beta", "37"],
        cwd: ".",
        onMissingTool: "fail",
      },
      {
        id: "alpha",
        argv: [process.execPath, "gate.ts", "append", eventsPath, "alpha", literal],
        cwd: ".",
        onMissingTool: "fail",
      },
    ]);

    const result = await runFixture(root);

    expect(result.exitCode).toBe(37);
    expect((await readFile(eventsPath, "utf8")).split("\n")).toEqual([
      "repository",
      `alpha|${literal}`,
      "beta",
      "",
    ]);
    expect(await exists(shellMarker)).toBe(false);
    expect(result.stderr).toContain("FAILED apps/runtime-one:beta exitCode=37");
  });

  test("blocks when an earlier gate removes a later gate cwd", async () => {
    const { root, eventsPath } = await createFixture();
    const laterCwd = resolve(root, "apps/runtime-one/later");
    await mkdir(laterCwd, { recursive: true });
    await writeManifest(root, [
      {
        id: "beta",
        argv: [process.execPath, "../gate.ts", "append", eventsPath, "beta"],
        cwd: "later",
        onMissingTool: "fail",
      },
      {
        id: "alpha",
        argv: [process.execPath, "gate.ts", "delete-cwd", eventsPath, "alpha", laterCwd],
        cwd: ".",
        onMissingTool: "fail",
      },
    ]);

    const result = await runFixture(root);

    expect(result.exitCode).toBe(1);
    expect((await readFile(eventsPath, "utf8")).split("\n")).toEqual(["repository", "alpha", ""]);
    expect(result.stderr).toContain(
      'BLOCKED apps/runtime-one:alpha reason="component gate configuration plan changed during execution"',
    );
  });

  test("blocks when an earlier gate rewrites a later gate manifest", async () => {
    const { root, eventsPath } = await createFixture();
    const originalMarker = resolve(root, "original-gate-executed");
    const replacementMarker = resolve(root, "replacement-gate-executed");
    const manifestPath = resolve(root, "apps/runtime-one/checks.json");
    await writeManifest(root, [
      {
        id: "beta",
        argv: [process.execPath, "gate.ts", "touch", originalMarker],
        cwd: ".",
        onMissingTool: "fail",
      },
      {
        id: "alpha",
        argv: [
          process.execPath,
          "gate.ts",
          "rewrite-manifest",
          eventsPath,
          "alpha",
          manifestPath,
          replacementMarker,
        ],
        cwd: ".",
        onMissingTool: "fail",
      },
    ]);

    const result = await runFixture(root);

    expect(result.exitCode).toBe(1);
    expect((await readFile(eventsPath, "utf8")).split("\n")).toEqual(["repository", "alpha", ""]);
    expect(await exists(originalMarker)).toBe(false);
    expect(await exists(replacementMarker)).toBe(false);
    expect(result.stderr).toContain(
      'BLOCKED apps/runtime-one:alpha reason="component gate configuration plan changed during execution"',
    );
  });

  test("blocks when an extension rewrites the default package check", async () => {
    const { root, eventsPath } = await createFixture();
    const originalMarker = resolve(root, "original-default-executed");
    const replacementMarker = resolve(root, "replacement-default-executed");
    const packagePath = resolve(root, "apps/runtime-one/package.json");
    await write(
      root,
      "apps/runtime-one/package.json",
      `${JSON.stringify(
        {
          scripts: {
            check: `bun run gate.ts touch ${originalMarker}`,
          },
        },
        null,
        2,
      )}\n`,
    );
    await writeManifest(root, [
      {
        id: "alpha",
        argv: [
          process.execPath,
          "gate.ts",
          "rewrite-package-check",
          eventsPath,
          "alpha",
          packagePath,
          replacementMarker,
        ],
        cwd: ".",
        onMissingTool: "fail",
      },
    ]);

    const result = await runFixture(root);

    expect(result.exitCode).toBe(1);
    expect((await readFile(eventsPath, "utf8")).split("\n")).toEqual(["repository", "alpha", ""]);
    expect(await exists(originalMarker)).toBe(false);
    expect(await exists(replacementMarker)).toBe(false);
    expect(result.stderr).toContain(
      'BLOCKED apps/runtime-one:alpha reason="component gate configuration plan changed during execution"',
    );
  });

  test("discovers and executes an activated technical-package gate", async () => {
    const { root, eventsPath } = await createFixture();
    const gateScript = resolve(root, "apps/runtime-one/gate.ts");
    const appendCheck = (label: string): FixtureCheck => ({
      id: "verify",
      argv: [process.execPath, gateScript, "append", eventsPath, label],
      cwd: ".",
      onMissingTool: "fail",
    });
    await writeManifest(root, [appendCheck("app-one")]);
    await writeManifestAt(root, "apps/runtime-two", [appendCheck("app-two")]);
    await writeManifestAt(root, "packages/runtime-storage", [appendCheck("package")]);
    await write(
      root,
      "packages/runtime-storage/package.json",
      '{"name":"@fixture/runtime-storage"}\n',
    );
    await write(
      root,
      "apps/runtime-one/package.json",
      '{"name":"@fixture/runtime-one","dependencies":{"@fixture/runtime-storage":"workspace:*"}}\n',
    );
    await write(
      root,
      "apps/runtime-two/package.json",
      '{"name":"@fixture/runtime-two","dependencies":{"@fixture/runtime-storage":"workspace:*"}}\n',
    );

    const result = await runFixture(root);

    expect(result.exitCode).toBe(0);
    expect((await readFile(eventsPath, "utf8")).split("\n")).toEqual([
      "repository",
      "app-one",
      "app-two",
      "package",
      "",
    ]);
    expect(result.stdout).toContain("RUN packages/runtime-storage:verify");
  });

  test("executes an externally qualified package compatibility gate", async () => {
    const { root, eventsPath } = await createFixture();
    const gateScript = resolve(root, "apps/runtime-one/gate.ts");
    await writeManifest(root, [
      {
        id: "verify",
        argv: [process.execPath, gateScript, "append", eventsPath, "app-one"],
        cwd: ".",
        onMissingTool: "fail",
      },
    ]);
    await writeManifestAt(root, "packages/public-client", [
      {
        id: "compatibility",
        argv: [process.execPath, gateScript, "append", eventsPath, "compatibility"],
        cwd: ".",
        onMissingTool: "fail",
      },
    ]);
    await write(root, "packages/public-client/package.json", '{"name":"@fixture/public-client"}\n');
    await write(
      root,
      "packages/public-client/consumer-evidence.md",
      "# Consumer evidence\n\nTwo independent external consumers.\n",
    );
    await write(
      root,
      "packages/public-client/distribution.json",
      `${JSON.stringify(
        {
          schemaVersion: 1,
          artifactId: "public-client",
          externalConsumers: [
            {
              id: "consumer-one",
              evidence: {
                kind: "repository",
                ref: "consumer-evidence.md#consumer-one-evidence",
              },
            },
            {
              id: "consumer-two",
              evidence: {
                kind: "repository",
                ref: "consumer-evidence.md#consumer-two-evidence",
              },
            },
          ],
          compatibilityCheckIds: ["compatibility"],
        },
        null,
        2,
      )}\n`,
    );

    const result = await runFixture(root);

    expect(result.exitCode).toBe(0);
    expect((await readFile(eventsPath, "utf8")).split("\n")).toEqual([
      "repository",
      "app-one",
      "compatibility",
      "",
    ]);
    expect(result.stdout).toContain("RUN packages/public-client:compatibility");
  });
});
