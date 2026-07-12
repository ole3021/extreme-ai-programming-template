import { afterEach, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { checkRepository, sanitizedGitEnvironment } from "./check-structure.ts";

const temporaryRoots: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryRoots.splice(0).map((root) => rm(root, { recursive: true, force: true })),
  );
});

async function write(root: string, path: string, content = ""): Promise<void> {
  const target = resolve(root, path);
  await mkdir(resolve(target, ".."), { recursive: true });
  await writeFile(target, content);
}

async function runGit(root: string, arguments_: string[]): Promise<void> {
  const child = Bun.spawn(["git", ...arguments_], {
    cwd: root,
    stdin: "ignore",
    stdout: "ignore",
    stderr: "pipe",
  });
  const [exitCode, stderr] = await Promise.all([child.exited, new Response(child.stderr).text()]);
  if (exitCode !== 0) {
    throw new Error(`git ${arguments_.join(" ")} failed: ${stderr}`);
  }
}

async function writeChecks(root: string, componentRoot: string, id = "verify"): Promise<void> {
  await write(
    root,
    `${componentRoot}/checks.json`,
    `${JSON.stringify(
      {
        schemaVersion: 1,
        checks: [
          {
            id,
            argv: ["native-check"],
            cwd: ".",
            onMissingTool: "fail",
          },
        ],
      },
      null,
      2,
    )}\n`,
  );
}

async function writeMappedApp(root: string, name: string): Promise<void> {
  await writeChecks(root, `apps/${name}`);
  await write(
    root,
    `docs/apps/${name}.md`,
    `# ${name}\n\n## Code map\n\n- [Root](../../apps/${name}/)\n\n## Checks\n\n- [Manifest](../../apps/${name}/checks.json)\n`,
  );
}

async function writeMappedTechnicalPackage(
  root: string,
  name: string,
  consumers: string[],
): Promise<void> {
  await write(root, "packages/README.md", "# Technical packages\n");
  await write(root, "docs/packages/README.md", "# Technical package documents\n");
  await writeChecks(root, `packages/${name}`);
  const consumerLinks = consumers
    .map((consumer) => `- [${consumer}](../apps/${consumer}.md)`)
    .join("\n");
  await write(
    root,
    `docs/packages/${name}.md`,
    `# ${name}\n\n## Consumers\n\n${consumerLinks}\n\n## Code map\n\n- [Root](../../packages/${name}/)\n\n## Checks\n\n- [Manifest](../../packages/${name}/checks.json)\n`,
  );
}

function httpsExternalConsumer(
  id: string,
  ref = `https://consumers.example.invalid/${id}`,
): {
  id: string;
  evidence: { kind: "https"; ref: string };
} {
  return { id, evidence: { kind: "https", ref } };
}

async function writeMappedExternalTechnicalPackage(
  root: string,
  name: string,
  consumers: string[] = [],
  externalConsumers: Array<{
    id: string;
    evidence: { kind: "https" | "repository"; ref: string };
  }> = [httpsExternalConsumer("consumer-one"), httpsExternalConsumer("consumer-two")],
): Promise<void> {
  await write(root, "packages/README.md", "# Technical packages\n");
  await write(root, "docs/packages/README.md", "# Technical package documents\n");
  await writeChecks(root, `packages/${name}`, "public-api-compatibility");
  await write(
    root,
    `packages/${name}/distribution.json`,
    `${JSON.stringify(
      {
        schemaVersion: 1,
        artifactId: `registry.example/${name}`,
        externalConsumers,
        compatibilityCheckIds: ["public-api-compatibility"],
      },
      null,
      2,
    )}\n`,
  );
  const consumerLinks = consumers.map((consumer) => `- [${consumer}](../apps/${consumer}.md)`);
  await write(
    root,
    `docs/packages/${name}.md`,
    [
      `# ${name}`,
      "",
      "## Consumers",
      "",
      ...consumerLinks,
      "- External consumers are identified by distribution evidence.",
      "",
      "## Distribution",
      "",
      `- [Manifest](../../packages/${name}/distribution.json)`,
      "",
      "## Compatibility",
      "",
      "- Public API compatibility is guarded by the registered component check.",
      "",
      "## Code map",
      "",
      `- [Root](../../packages/${name}/)`,
      "",
      "## Checks",
      "",
      `- [Manifest](../../packages/${name}/checks.json)`,
      "",
    ].join("\n"),
  );
}

async function writeTechnicalPackageProjectMap(
  root: string,
  packageName: string,
  apps: string[] = [],
): Promise<void> {
  const lines = ["[Architecture](architecture.md)", ""];
  if (apps.length > 0) {
    lines.push("## Applications", "");
    for (const app of apps) {
      lines.push(`[${app}](apps/${app}.md)`);
    }
    lines.push("");
  }
  lines.push("## Technical packages", "", `[${packageName}](packages/${packageName}.md)`, "");
  await write(root, "docs/index.md", lines.join("\n"));
}

function rootEntriesManifest(
  extraEntries: Array<{
    path: string;
    kind: "file" | "directory";
    purpose: string;
  }> = [],
): string {
  return `${JSON.stringify(
    {
      schemaVersion: 1,
      entries: [
        {
          path: ".gitignore",
          kind: "file",
          purpose: "Local exclusions",
        },
        {
          path: "AGENTS.md",
          kind: "file",
          purpose: "Agent entrypoint",
        },
        {
          path: "package.json",
          kind: "file",
          purpose: "Governance commands",
        },
        {
          path: "README.md",
          kind: "file",
          purpose: "Repository navigation",
        },
        ...extraEntries,
      ],
    },
    null,
    2,
  )}\n`;
}

async function createMinimalRepository(): Promise<string> {
  const root = await mkdtemp(resolve(tmpdir(), "structure-check-"));
  temporaryRoots.push(root);

  const files: Record<string, string> = {
    ".gitignore": "generated/\n",
    "AGENTS.md": "[Project map](docs/index.md)\n",
    "README.md": "[Project map](docs/index.md)\n",
    "package.json": "{}\n",
    "root-entries.json": rootEntriesManifest(),
    "apps/README.md": "# Apps\n",
    "contexts/README.md": "# Contexts\n",
    "docs/apps/README.md": "# App documents\n",
    "docs/contexts/README.md": "# Context documents\n",
    "docs/decisions/README.md": "# Decisions\n",
    "docs/index.md": "[Architecture](architecture.md)\n",
    "docs/architecture.md": "[Evolution](evolution.md)\n",
    "docs/adaptation.md": "# Adaptation\n",
    "docs/component-checks.md": "# Component checks\n",
    "docs/doctor.md": "# Doctor\n",
    "docs/evolution.md": "# Evolution\n",
    "docs/glossary.md": "# Glossary\n",
    "docs/root-entries.md": "# Root entries\n",
    "docs/technology.md": "# Technology\n",
    "tools/doctor/rules.ts": "export {};\n",
    "tools/doctor.ts": "export {};\n",
    "tools/README.md": "# Tools\n",
  };

  for (const [path, content] of Object.entries(files)) {
    await write(root, path, content);
  }

  return root;
}

describe("repository structure check", () => {
  test("removes Git override variables case-insensitively", () => {
    expect(
      sanitizedGitEnvironment({
        PATH: "/tooling",
        GIT_DIR: "/outside/git",
        Git_Work_Tree: "/outside/worktree",
        git_index_file: "/outside/index",
        OPTIONAL_VALUE: undefined,
      }),
    ).toEqual({ PATH: "/tooling" });
  });

  test("accepts the zero-component base", async () => {
    const root = await createMinimalRepository();

    expect(await checkRepository(root)).toEqual([]);
  });

  test("reports a missing governance entrypoint", async () => {
    const root = await createMinimalRepository();
    await rm(resolve(root, "docs/evolution.md"));

    expect(await checkRepository(root)).toContainEqual({
      rule: "CORE-001",
      path: "docs/evolution.md",
      message: "expected file, found missing",
    });
  });

  test("rejects a symbolic-link governance entrypoint", async () => {
    const root = await createMinimalRepository();
    await rm(resolve(root, "AGENTS.md"));
    await symlink(resolve(root, "README.md"), resolve(root, "AGENTS.md"), "file");

    expect(await checkRepository(root)).toEqual([
      {
        rule: "CORE-005",
        path: "AGENTS.md",
        message: "governance entrypoints must not be symbolic links",
      },
    ]);
  });

  test("rejects a symbolic-link ignore policy before reading it", async () => {
    const root = await createMinimalRepository();
    const outside = await mkdtemp(resolve(tmpdir(), "ignore-outside-"));
    temporaryRoots.push(outside);
    await write(outside, "ignore", "libraries/\n");
    await rm(resolve(root, ".gitignore"));
    await symlink(resolve(outside, "ignore"), resolve(root, ".gitignore"), "file");

    expect(await checkRepository(root)).toEqual([
      {
        rule: "CORE-005",
        path: ".gitignore",
        message: "governance entrypoints must not be symbolic links",
      },
    ]);
  });

  test("stops after detecting an unsafe optional area root", async () => {
    const root = await createMinimalRepository();
    const outside = await mkdtemp(resolve(tmpdir(), "structure-outside-"));
    temporaryRoots.push(outside);
    await write(outside, "boundary-one/checks.json", "{invalid");
    await symlink(outside, resolve(root, "contracts"), "dir");
    await write(root, "docs/contracts/README.md", "# Contract documents\n");

    expect(await checkRepository(root)).toEqual([
      {
        rule: "CORE-005",
        path: "contracts",
        message: "component area roots must not be symbolic links",
      },
    ]);
  });

  test("reports inaccessible children when a required parent is a file", async () => {
    const root = await createMinimalRepository();
    await rm(resolve(root, "docs"), { recursive: true });
    await write(root, "docs", "not a directory\n");

    expect(await checkRepository(root)).toContainEqual({
      rule: "CORE-001",
      path: "docs/apps",
      message: "expected directory, found missing",
    });
  });

  test("rejects every unregistered root entry and skips ignored output", async () => {
    const root = await createMinimalRepository();
    await write(root, "libraries/runtime/source.native", "unowned source\n");
    await write(root, "generated/broken.md", "[Generated](missing.md)\n");
    await write(root, ".tooling/config", "tool metadata\n");
    await write(root, "business.ts", "export const misplaced = true;\n");
    await write(root, ".gitignore", "generated/\n");

    const violations = await checkRepository(root);
    const rootViolations = violations.filter((violation) => violation.rule === "CORE-002");
    expect(rootViolations).toEqual([
      {
        rule: "CORE-002",
        path: ".tooling",
        message:
          "root entry must be registered in root-entries.json, owned by a governed area, or ignored by Git",
      },
      {
        rule: "CORE-002",
        path: "business.ts",
        message:
          "root entry must be registered in root-entries.json, owned by a governed area, or ignored by Git",
      },
      {
        rule: "CORE-002",
        path: "libraries",
        message:
          "root entry must be registered in root-entries.json, owned by a governed area, or ignored by Git",
      },
    ]);
    expect(violations.filter((violation) => violation.rule === "DOC-001")).toHaveLength(0);
  });

  test("does not exempt a top-level directory after an ignore negation", async () => {
    const root = await createMinimalRepository();
    await write(root, "generated/source.native", "source\n");
    await write(root, ".gitignore", "generated/\n!generated/\n");

    expect(await checkRepository(root)).toContainEqual({
      rule: "CORE-002",
      path: "generated",
      message:
        "root entry must be registered in root-entries.json, owned by a governed area, or ignored by Git",
    });
  });

  test("fails closed on unsupported fallback ignore negations", async () => {
    const root = await createMinimalRepository();
    await write(root, "generated/source.native", "source\n");
    await write(root, ".gitignore", "generated/\n!gen*/\n");

    expect(await checkRepository(root)).toContainEqual({
      rule: "CORE-002",
      path: "generated",
      message:
        "root entry must be registered in root-entries.json, owned by a governed area, or ignored by Git",
    });
  });

  test("does not exempt ignored directories containing tracked files", async () => {
    const root = await createMinimalRepository();
    await write(root, "tracked-output/business.ts", "export const value = 1;\n");
    await write(root, ".gitignore", "tracked-output/\n");
    await runGit(root, ["init", "--quiet"]);
    await runGit(root, ["add", "--force", "tracked-output/business.ts"]);

    const previousIndex = process.env.GIT_INDEX_FILE;
    process.env.GIT_INDEX_FILE = resolve(root, "alternate-index");
    try {
      expect(await checkRepository(root)).toContainEqual({
        rule: "CORE-002",
        path: "tracked-output",
        message:
          "root entry must be registered in root-entries.json, owned by a governed area, or ignored by Git",
      });
    } finally {
      if (previousIndex === undefined) {
        delete process.env.GIT_INDEX_FILE;
      } else {
        process.env.GIT_INDEX_FILE = previousIndex;
      }
    }
  });

  test("accepts an explicitly registered repository-wide root file", async () => {
    const root = await createMinimalRepository();
    await write(root, "workspace.config", "native workspace metadata\n");
    await write(
      root,
      "root-entries.json",
      rootEntriesManifest([
        {
          path: "workspace.config",
          kind: "file",
          purpose: "Coordinates native component builds",
        },
      ]),
    );

    expect(await checkRepository(root)).toEqual([]);
  });

  test("rejects duplicate root-manifest object keys", async () => {
    const root = await createMinimalRepository();
    await write(
      root,
      "root-entries.json",
      rootEntriesManifest().replace(
        '"schemaVersion": 1,',
        '"schemaVersion": 1,\n  "schemaVersion": 1,',
      ),
    );

    expect(await checkRepository(root)).toContainEqual({
      rule: "CORE-006",
      path: "root-entries.json",
      message: 'invalid JSON: duplicate object key: $["schemaVersion"]',
    });
  });

  test("strictly validates root-manifest schema and entry fields", async () => {
    interface MutableRootManifest {
      schemaVersion: unknown;
      entries: Array<Record<string, unknown>>;
      [key: string]: unknown;
    }

    function firstEntry(manifest: MutableRootManifest): Record<string, unknown> {
      const entry = manifest.entries[0];
      if (entry === undefined) {
        throw new Error("fixture root manifest must contain an entry");
      }
      return entry;
    }

    const cases: Array<{
      mutate: (manifest: MutableRootManifest) => void;
      path: string;
      message: string;
    }> = [
      {
        mutate: (manifest) => {
          manifest.schemaVersion = 2;
        },
        path: "root-entries.json.schemaVersion",
        message: "expected schemaVersion 1",
      },
      {
        mutate: (manifest) => {
          manifest.unexpected = true;
        },
        path: "root-entries.json.unexpected",
        message: "unknown property",
      },
      {
        mutate: (manifest) => {
          manifest.entries = [];
        },
        path: "root-entries.json.entries",
        message: "expected a non-empty array",
      },
      {
        mutate: (manifest) => {
          firstEntry(manifest).kind = "socket";
        },
        path: "root-entries.json.entries[0].kind",
        message: "expected 'file' or 'directory'",
      },
      {
        mutate: (manifest) => {
          firstEntry(manifest).purpose = "visible\u202ehidden";
        },
        path: "root-entries.json.entries[0].purpose",
        message: "expected a non-empty single-line purpose",
      },
      {
        mutate: (manifest) => {
          manifest.entries.push({
            path: "readme.md",
            kind: "file",
            purpose: "Case-collision fixture",
          });
        },
        path: "root-entries.json.entries[4].path",
        message: "duplicate or case-colliding root entry: readme.md",
      },
    ];

    for (const fixture of cases) {
      const root = await createMinimalRepository();
      const manifest = JSON.parse(rootEntriesManifest()) as MutableRootManifest;
      fixture.mutate(manifest);
      await write(root, "root-entries.json", `${JSON.stringify(manifest, null, 2)}\n`);

      expect(await checkRepository(root)).toContainEqual({
        rule: "CORE-006",
        path: fixture.path,
        message: fixture.message,
      });
    }
  });

  test("rejects root entries with Windows reserved device stems", async () => {
    const root = await createMinimalRepository();
    await write(root, "CON.txt", "not portable\n");
    await write(
      root,
      "root-entries.json",
      rootEntriesManifest([
        {
          path: "CON.txt",
          kind: "file",
          purpose: "Invalid portability fixture",
        },
      ]),
    );

    expect(await checkRepository(root)).toContainEqual({
      rule: "CORE-006",
      path: "root-entries.json.entries[4].path",
      message: "expected one non-reserved root-level name",
    });
  });

  test("does not let registration legitimize ownershipless product roots", async () => {
    const root = await createMinimalRepository();
    await write(root, "src/main.native", "product source\n");
    await write(
      root,
      "root-entries.json",
      rootEntriesManifest([
        {
          path: "src",
          kind: "directory",
          purpose: "Invalid attempt to register product source",
        },
      ]),
    );

    expect(await checkRepository(root)).toContainEqual({
      rule: "CORE-006",
      path: "root-entries.json.entries[4].path",
      message: "expected one non-reserved root-level name",
    });
  });

  test("reports missing and symbolic-link registered root entries", async () => {
    const root = await createMinimalRepository();
    const outside = await mkdtemp(resolve(tmpdir(), "root-entry-outside-"));
    temporaryRoots.push(outside);
    await write(outside, "workspace.config", "outside metadata\n");
    await symlink(resolve(outside, "workspace.config"), resolve(root, "linked.config"), "file");
    await write(
      root,
      "root-entries.json",
      rootEntriesManifest([
        {
          path: "missing.config",
          kind: "file",
          purpose: "Missing fixture",
        },
        {
          path: "linked.config",
          kind: "file",
          purpose: "Unsafe fixture",
        },
      ]),
    );

    const violations = await checkRepository(root);
    expect(violations).toContainEqual({
      rule: "CORE-006",
      path: "missing.config",
      message: "registered root entry is missing",
    });
    expect(violations).toContainEqual({
      rule: "CORE-005",
      path: "linked.config",
      message: "registered root entries must not be symbolic links",
    });
  });

  test("maps opaque components without requiring one package ecosystem", async () => {
    const root = await createMinimalRepository();
    await mkdir(resolve(root, "apps/runtime-one"), { recursive: true });
    await mkdir(resolve(root, "contexts/boundary-one"), { recursive: true });
    await write(root, "apps/runtime-one/native-project/config.native", "opaque app metadata\n");
    await write(root, "contexts/boundary-one/source/domain.unit", "opaque context source\n");
    await writeChecks(root, "apps/runtime-one");
    await writeChecks(root, "contexts/boundary-one");
    await write(
      root,
      "docs/apps/runtime-one.md",
      "# Runtime one\n\n## Code map\n\n- [Root](../../apps/runtime-one/)\n\n## Checks\n\n- [Manifest](../../apps/runtime-one/checks.json)\n",
    );
    await write(
      root,
      "docs/contexts/boundary-one.md",
      "# Boundary one\n\n## Code map\n\n- [Root](../../contexts/boundary-one/)\n\n## Checks\n\n- [Manifest](../../contexts/boundary-one/checks.json)\n",
    );
    await write(
      root,
      "docs/index.md",
      [
        "[Architecture](architecture.md)",
        "",
        "## Applications",
        "",
        "[Runtime one](apps/runtime-one.md)",
        "",
        "## Bounded contexts",
        "",
        "[Boundary one](contexts/boundary-one.md)",
      ].join("\n"),
    );

    expect(await checkRepository(root)).toEqual([]);
  });

  test("requires both sides of an optional contract area", async () => {
    const root = await createMinimalRepository();
    await write(root, "contracts/boundary-one/schema.contract", "opaque contract\n");

    expect(await checkRepository(root)).toContainEqual({
      rule: "CORE-004",
      path: "docs/contracts",
      message: "optional contract area requires a documentation directory",
    });
  });

  test("rejects a documentation-only optional contract area", async () => {
    const root = await createMinimalRepository();
    await write(root, "docs/contracts/README.md", "# Contract documents\n");

    expect(await checkRepository(root)).toContainEqual({
      rule: "CORE-004",
      path: "contracts",
      message: "optional contract area requires a directory when its documentation area exists",
    });
  });

  test("rejects an empty optional contract area", async () => {
    const root = await createMinimalRepository();
    await write(root, "contracts/README.md", "# Contracts\n");
    await write(root, "docs/contracts/README.md", "# Contract documents\n");

    expect(await checkRepository(root)).toContainEqual({
      rule: "CORE-004",
      path: "contracts",
      message: "optional contract area must contain a component or remain absent",
    });
  });

  test("maps an optional contract only after the area exists", async () => {
    const root = await createMinimalRepository();
    await write(root, "contracts/README.md", "# Contracts\n");
    await write(root, "docs/contracts/README.md", "# Contract documents\n");
    await write(root, "contracts/boundary-one/schema.contract", "opaque contract\n");
    await writeChecks(root, "contracts/boundary-one");
    await write(
      root,
      "docs/contracts/boundary-one.md",
      "# Boundary one\n\n## Code map\n\n- [Root](../../contracts/boundary-one/)\n\n## Checks\n\n- [Manifest](../../contracts/boundary-one/checks.json)\n",
    );
    await write(
      root,
      "docs/index.md",
      "[Architecture](architecture.md)\n\n## Boundary contracts\n\n[Boundary contract](contracts/boundary-one.md)\n",
    );

    expect(await checkRepository(root)).toEqual([]);
  });

  test("requires both sides of an optional technical-package area", async () => {
    const root = await createMinimalRepository();
    await write(root, "packages/runtime-storage/source.native", "opaque technical source\n");

    expect(await checkRepository(root)).toContainEqual({
      rule: "CORE-004",
      path: "docs/packages",
      message: "optional technical package area requires a documentation directory",
    });
  });

  test("maps a technical package with two existing app consumers", async () => {
    const root = await createMinimalRepository();
    await writeMappedApp(root, "runtime-one");
    await writeMappedApp(root, "runtime-two");
    await writeMappedTechnicalPackage(root, "runtime-storage", ["runtime-one", "runtime-two"]);
    await write(
      root,
      "docs/index.md",
      [
        "[Architecture](architecture.md)",
        "",
        "## Applications",
        "",
        "[Runtime one](apps/runtime-one.md)",
        "[Runtime two](apps/runtime-two.md)",
        "",
        "## Technical packages",
        "",
        "[Runtime storage](packages/runtime-storage.md)",
      ].join("\n"),
    );

    expect(await checkRepository(root)).toEqual([]);
  });

  test("qualifies a technical package with two external consumers", async () => {
    const root = await createMinimalRepository();
    await writeMappedExternalTechnicalPackage(root, "runtime-storage");
    await writeTechnicalPackageProjectMap(root, "runtime-storage");

    expect(await checkRepository(root)).toEqual([]);
  });

  test("accepts shared repository evidence with optional distinct fragments", async () => {
    const root = await createMinimalRepository();
    await writeMappedExternalTechnicalPackage(
      root,
      "runtime-storage",
      [],
      [
        {
          id: "consumer-one",
          evidence: {
            kind: "repository",
            ref: "consumer-evidence.md#consumer-one",
          },
        },
        {
          id: "consumer-two",
          evidence: {
            kind: "repository",
            ref: "consumer-evidence.md#consumer-two",
          },
        },
        {
          id: "consumer-three",
          evidence: {
            kind: "repository",
            ref: "consumer-evidence.md#consumer-one",
          },
        },
        {
          id: "consumer-four",
          evidence: {
            kind: "repository",
            ref: "consumer-evidence.md",
          },
        },
      ],
    );
    await write(
      root,
      "packages/runtime-storage/consumer-evidence.md",
      "# Sanitized consumer review\n",
    );
    await writeTechnicalPackageProjectMap(root, "runtime-storage");

    expect(await checkRepository(root)).toEqual([]);
  });

  test("combines one app and one external consumer for qualification", async () => {
    const root = await createMinimalRepository();
    await writeMappedApp(root, "runtime-one");
    await writeMappedExternalTechnicalPackage(
      root,
      "runtime-storage",
      ["runtime-one"],
      [httpsExternalConsumer("consumer-one")],
    );
    await writeTechnicalPackageProjectMap(root, "runtime-storage", ["runtime-one"]);

    expect(await checkRepository(root)).toEqual([]);
  });

  test("requires two current consumers even with a valid distribution manifest", async () => {
    const root = await createMinimalRepository();
    await writeMappedExternalTechnicalPackage(
      root,
      "runtime-storage",
      [],
      [httpsExternalConsumer("consumer-one")],
    );
    await writeTechnicalPackageProjectMap(root, "runtime-storage");

    expect(await checkRepository(root)).toContainEqual({
      rule: "DOC-004",
      path: "docs/packages/runtime-storage.md",
      message:
        "technical package must declare at least two independent current consumers across existing app-document links in '## Consumers' and valid external consumer ids in distribution.json",
    });
  });

  test("strictly validates distribution manifest shape even with two app consumers", async () => {
    const root = await createMinimalRepository();
    await writeMappedApp(root, "runtime-one");
    await writeMappedApp(root, "runtime-two");
    await writeMappedExternalTechnicalPackage(root, "runtime-storage", [
      "runtime-one",
      "runtime-two",
    ]);
    await writeTechnicalPackageProjectMap(root, "runtime-storage", ["runtime-one", "runtime-two"]);
    await write(
      root,
      "packages/runtime-storage/distribution.json",
      `${JSON.stringify(
        {
          schemaVersion: 2,
          artifactId: " unsafe-artifact ",
          externalConsumers: [],
          compatibilityCheckIds: [],
          unexpected: true,
        },
        null,
        2,
      )}\n`,
    );

    const distributionViolations = (await checkRepository(root)).filter(
      (violation) => violation.rule === "DIST-001",
    );
    expect(distributionViolations).toEqual(
      expect.arrayContaining([
        {
          rule: "DIST-001",
          path: "packages/runtime-storage/distribution.json.unexpected",
          message: "unknown property",
        },
        {
          rule: "DIST-001",
          path: "packages/runtime-storage/distribution.json.schemaVersion",
          message: "expected schemaVersion 1",
        },
        {
          rule: "DIST-001",
          path: "packages/runtime-storage/distribution.json.artifactId",
          message: "expected trimmed non-empty single-line safe text",
        },
        {
          rule: "DIST-001",
          path: "packages/runtime-storage/distribution.json.externalConsumers",
          message: "expected a non-empty array",
        },
        {
          rule: "DIST-001",
          path: "packages/runtime-storage/distribution.json.compatibilityCheckIds",
          message: "expected a non-empty array",
        },
      ]),
    );
  });

  test("strictly rejects unknown consumer and evidence properties", async () => {
    const root = await createMinimalRepository();
    await writeMappedExternalTechnicalPackage(root, "runtime-storage");
    await writeTechnicalPackageProjectMap(root, "runtime-storage");
    await write(
      root,
      "packages/runtime-storage/distribution.json",
      `${JSON.stringify(
        {
          schemaVersion: 1,
          artifactId: "registry.example/runtime-storage",
          externalConsumers: [
            {
              id: "consumer-one",
              evidence: {
                kind: "https",
                ref: "https://consumers.example.invalid/consumer-one",
                note: "not part of schema v1",
              },
              label: "not part of schema v1",
            },
            httpsExternalConsumer("consumer-two"),
          ],
          compatibilityCheckIds: ["public-api-compatibility"],
        },
        null,
        2,
      )}\n`,
    );

    const violations = await checkRepository(root);
    expect(violations).toContainEqual({
      rule: "DIST-001",
      path: "packages/runtime-storage/distribution.json.externalConsumers[0].label",
      message: "unknown property",
    });
    expect(violations).toContainEqual({
      rule: "DIST-001",
      path: "packages/runtime-storage/distribution.json.externalConsumers[0].evidence.note",
      message: "unknown property",
    });
    expect(violations).toContainEqual({
      rule: "DOC-004",
      path: "docs/packages/runtime-storage.md",
      message:
        "technical package must declare at least two independent current consumers across existing app-document links in '## Consumers' and valid external consumer ids in distribution.json",
    });
  });

  test("rejects duplicate distribution JSON keys", async () => {
    const root = await createMinimalRepository();
    await writeMappedApp(root, "runtime-one");
    await writeMappedApp(root, "runtime-two");
    await writeMappedExternalTechnicalPackage(root, "runtime-storage", [
      "runtime-one",
      "runtime-two",
    ]);
    await writeTechnicalPackageProjectMap(root, "runtime-storage", ["runtime-one", "runtime-two"]);
    await write(
      root,
      "packages/runtime-storage/distribution.json",
      '{"schemaVersion":1,"artifactId":"registry.example/runtime-storage","externalConsumers":[{"id":"consumer-one","id":"consumer-one","evidence":{"kind":"https","ref":"https://consumers.example.invalid/consumer-one"}}],"compatibilityCheckIds":["public-api-compatibility"]}\n',
    );

    expect(await checkRepository(root)).toContainEqual({
      rule: "DIST-001",
      path: "packages/runtime-storage/distribution.json",
      message: 'invalid JSON: duplicate object key: $["externalConsumers"][0]["id"]',
    });
  });

  test("counts unique external consumer ids rather than evidence refs", async () => {
    const root = await createMinimalRepository();
    await writeMappedExternalTechnicalPackage(
      root,
      "runtime-storage",
      [],
      [
        httpsExternalConsumer("consumer-one"),
        httpsExternalConsumer("consumer-one", "https://consumers.example.invalid/another-review"),
      ],
    );
    await writeTechnicalPackageProjectMap(root, "runtime-storage");

    const violations = await checkRepository(root);
    expect(violations).toContainEqual({
      rule: "DIST-002",
      path: "packages/runtime-storage/distribution.json.externalConsumers[1].id",
      message: "duplicate external consumer id: consumer-one",
    });
    expect(violations).toContainEqual({
      rule: "DOC-004",
      path: "docs/packages/runtime-storage.md",
      message:
        "technical package must declare at least two independent current consumers across existing app-document links in '## Consumers' and valid external consumer ids in distribution.json",
    });
  });

  test("validates HTTPS evidence without using refs as consumer identity", async () => {
    const root = await createMinimalRepository();
    await writeMappedExternalTechnicalPackage(root, "runtime-storage");
    await writeTechnicalPackageProjectMap(root, "runtime-storage");
    await write(
      root,
      "packages/runtime-storage/distribution.json",
      `${JSON.stringify(
        {
          schemaVersion: 1,
          artifactId: "registry.example/runtime-storage",
          externalConsumers: [
            httpsExternalConsumer("insecure-consumer", "http://consumers.example.invalid/insecure"),
            httpsExternalConsumer(
              "credentialed-consumer",
              "https://user:secret@consumers.example.invalid/private",
            ),
            httpsExternalConsumer(
              "consumer-one",
              "https://consumers.example.invalid/shared-review",
            ),
            httpsExternalConsumer(
              "consumer-two",
              "https://consumers.example.invalid/shared-review",
            ),
          ],
          compatibilityCheckIds: ["public-api-compatibility"],
        },
        null,
        2,
      )}\n`,
    );

    const violations = await checkRepository(root);
    expect(violations).toContainEqual({
      rule: "DIST-002",
      path: "packages/runtime-storage/distribution.json.externalConsumers[0].evidence.ref",
      message: "https evidence ref must be a trimmed safe absolute HTTPS URL without credentials",
    });
    expect(violations).toContainEqual({
      rule: "DIST-002",
      path: "packages/runtime-storage/distribution.json.externalConsumers[1].evidence.ref",
      message: "https evidence ref must be a trimmed safe absolute HTTPS URL without credentials",
    });
    expect(violations.filter((violation) => violation.rule === "DIST-002")).toHaveLength(2);
    expect(violations.some((violation) => violation.rule === "DOC-004")).toBe(false);
  });

  test("rejects unsafe or unavailable repository evidence refs", async () => {
    const root = await createMinimalRepository();
    await writeMappedExternalTechnicalPackage(root, "runtime-storage");
    await write(
      root,
      "packages/runtime-storage/consumer-evidence.md",
      "# Sanitized consumer review\n",
    );
    await symlink(
      resolve(root, "packages/runtime-storage/consumer-evidence.md"),
      resolve(root, "packages/runtime-storage/linked-evidence.md"),
      "file",
    );
    await writeTechnicalPackageProjectMap(root, "runtime-storage");
    await write(
      root,
      "packages/runtime-storage/distribution.json",
      `${JSON.stringify(
        {
          schemaVersion: 1,
          artifactId: "registry.example/runtime-storage",
          externalConsumers: [
            {
              id: "missing-evidence",
              evidence: {
                kind: "repository",
                ref: "missing-evidence.md#consumer",
              },
            },
            {
              id: "escaped-evidence",
              evidence: {
                kind: "repository",
                ref: "../../../outside-evidence.md#consumer",
              },
            },
            {
              id: "file-scheme-evidence",
              evidence: {
                kind: "repository",
                ref: "file:///private/tmp/private-evidence.md#consumer",
              },
            },
            {
              id: "symlink-evidence",
              evidence: {
                kind: "repository",
                ref: "linked-evidence.md#consumer",
              },
            },
            {
              id: "query-evidence",
              evidence: {
                kind: "repository",
                ref: "consumer-evidence.md?consumer=one",
              },
            },
            {
              id: "consumer-one",
              evidence: {
                kind: "repository",
                ref: "consumer-evidence.md#shared-review",
              },
            },
            {
              id: "consumer-two",
              evidence: {
                kind: "repository",
                ref: "consumer-evidence.md#shared-review",
              },
            },
          ],
          compatibilityCheckIds: ["public-api-compatibility"],
        },
        null,
        2,
      )}\n`,
    );

    const violations = await checkRepository(root);
    expect(violations).toContainEqual({
      rule: "DIST-002",
      path: "packages/runtime-storage/distribution.json.externalConsumers[0].evidence.ref",
      message: "repository-relative evidence URL must target an existing regular non-symlink file",
    });
    expect(violations).toContainEqual({
      rule: "DIST-002",
      path: "packages/runtime-storage/distribution.json.externalConsumers[1].evidence.ref",
      message: "repository-relative evidence URL must resolve inside the repository",
    });
    expect(violations).toContainEqual({
      rule: "DIST-002",
      path: "packages/runtime-storage/distribution.json.externalConsumers[2].evidence.ref",
      message: "repository evidence ref must be a safe URL relative to distribution.json",
    });
    expect(violations).toContainEqual({
      rule: "DIST-002",
      path: "packages/runtime-storage/distribution.json.externalConsumers[3].evidence.ref",
      message: "repository-relative evidence URL must target an existing regular non-symlink file",
    });
    expect(violations).toContainEqual({
      rule: "DIST-002",
      path: "packages/runtime-storage/distribution.json.externalConsumers[4].evidence.ref",
      message: "repository evidence ref must be a safe URL relative to distribution.json",
    });
    expect(violations.some((violation) => violation.rule === "DOC-004")).toBe(false);
  });

  test("requires same-package valid compatibility check ids", async () => {
    const root = await createMinimalRepository();
    await writeMappedApp(root, "runtime-one");
    await writeMappedExternalTechnicalPackage(root, "runtime-storage");
    await writeTechnicalPackageProjectMap(root, "runtime-storage", ["runtime-one"]);
    await write(
      root,
      "packages/runtime-storage/distribution.json",
      `${JSON.stringify(
        {
          schemaVersion: 1,
          artifactId: "registry.example/runtime-storage",
          externalConsumers: [
            httpsExternalConsumer("consumer-one"),
            httpsExternalConsumer("consumer-two"),
          ],
          compatibilityCheckIds: [
            "Bad_ID",
            "verify",
            "public-api-compatibility",
            "public-api-compatibility",
          ],
        },
        null,
        2,
      )}\n`,
    );

    const violations = await checkRepository(root);
    expect(violations).toContainEqual({
      rule: "DIST-002",
      path: "packages/runtime-storage/distribution.json.compatibilityCheckIds[0]",
      message: "expected portable kebab-case",
    });
    expect(violations).toContainEqual({
      rule: "DIST-002",
      path: "packages/runtime-storage/distribution.json.compatibilityCheckIds[1]",
      message: "must reference a valid normalized check id from packages/runtime-storage",
    });
    expect(violations).toContainEqual({
      rule: "DIST-002",
      path: "packages/runtime-storage/distribution.json.compatibilityCheckIds[3]",
      message: "compatibility check ids must be unique",
    });
  });

  test("requires distribution manifests to be regular non-symlink files", async () => {
    const symlinkRoot = await createMinimalRepository();
    await writeMappedExternalTechnicalPackage(symlinkRoot, "runtime-storage");
    await writeTechnicalPackageProjectMap(symlinkRoot, "runtime-storage");
    await rm(resolve(symlinkRoot, "packages/runtime-storage/distribution.json"));
    await symlink(
      resolve(symlinkRoot, "README.md"),
      resolve(symlinkRoot, "packages/runtime-storage/distribution.json"),
      "file",
    );

    expect(await checkRepository(symlinkRoot)).toContainEqual({
      rule: "DIST-001",
      path: "packages/runtime-storage/distribution.json",
      message: "distribution manifest must be a regular file and not a symbolic link",
    });

    const directoryRoot = await createMinimalRepository();
    await writeMappedExternalTechnicalPackage(directoryRoot, "runtime-storage");
    await writeTechnicalPackageProjectMap(directoryRoot, "runtime-storage");
    await rm(resolve(directoryRoot, "packages/runtime-storage/distribution.json"));
    await mkdir(resolve(directoryRoot, "packages/runtime-storage/distribution.json"));

    expect(await checkRepository(directoryRoot)).toContainEqual({
      rule: "DIST-001",
      path: "packages/runtime-storage/distribution.json",
      message: "distribution manifest must be a regular file and not a symbolic link",
    });
  });

  test("requires external distribution documentation and an ordinary manifest link", async () => {
    const root = await createMinimalRepository();
    await writeMappedExternalTechnicalPackage(root, "runtime-storage");
    await writeTechnicalPackageProjectMap(root, "runtime-storage");
    await write(
      root,
      "docs/packages/runtime-storage.md",
      [
        "# Runtime storage",
        "",
        "## Consumers",
        "",
        "```md",
        "Illustrative consumer only.",
        "```",
        "",
        "## Distribution",
        "",
        "![Manifest](../../packages/runtime-storage/distribution.json)",
        "",
        "## Compatibility",
        "",
        "```md",
        "Illustrative policy only.",
        "```",
        "",
        "## Code map",
        "",
        "- [Root](../../packages/runtime-storage/)",
        "",
        "## Checks",
        "",
        "- [Manifest](../../packages/runtime-storage/checks.json)",
        "",
      ].join("\n"),
    );

    const documentationViolations = (await checkRepository(root)).filter(
      (violation) => violation.rule === "DOC-005",
    );
    expect(documentationViolations).toEqual([
      {
        rule: "DOC-005",
        path: "docs/packages/runtime-storage.md",
        message:
          "externally distributed technical package document must contain a non-empty '## Compatibility' section",
      },
      {
        rule: "DOC-005",
        path: "docs/packages/runtime-storage.md",
        message:
          "externally distributed technical package document must contain a non-empty '## Consumers' section",
      },
      {
        rule: "DOC-005",
        path: "docs/packages/runtime-storage.md",
        message:
          "externally distributed technical package document must contain a non-empty '## Distribution' section with an ordinary link to its distribution.json",
      },
    ]);
  });

  test("rejects a stale empty package section when packages are active", async () => {
    const root = await createMinimalRepository();
    await writeMappedApp(root, "runtime-one");
    await writeMappedApp(root, "runtime-two");
    await writeMappedTechnicalPackage(root, "runtime-storage", ["runtime-one", "runtime-two"]);
    await write(
      root,
      "docs/index.md",
      [
        "[Architecture](architecture.md)",
        "",
        "## Applications",
        "",
        "[Runtime one](apps/runtime-one.md)",
        "[Runtime two](apps/runtime-two.md)",
        "",
        "## Technical packages",
        "",
        "none. This stale statement must be replaced.",
        "",
        "  ## Knowledge",
        "",
        "[Misplaced package link](packages/runtime-storage.md)",
      ].join("\n"),
    );

    const violations = await checkRepository(root);
    expect(violations).toContainEqual({
      rule: "MAP-006",
      path: "docs/index.md",
      message: "the 'Technical packages' section declares no components while packages/ is active",
    });
    expect(violations).toContainEqual({
      rule: "MAP-003",
      path: "docs/index.md",
      message: "missing project-map link to docs/packages/runtime-storage.md",
    });
  });

  test("ignores illustrative empty-state text inside fenced code", async () => {
    const root = await createMinimalRepository();
    await writeMappedApp(root, "runtime-one");
    await writeMappedApp(root, "runtime-two");
    await writeMappedTechnicalPackage(root, "runtime-storage", ["runtime-one", "runtime-two"]);
    await write(
      root,
      "docs/index.md",
      [
        "[Architecture](architecture.md)",
        "",
        "## Applications",
        "",
        "[Runtime one](apps/runtime-one.md)",
        "[Runtime two](apps/runtime-two.md)",
        "",
        "## Technical packages",
        "",
        "```md",
        "None. Illustrative empty state.",
        "```",
        "",
        "[Runtime storage](packages/runtime-storage.md)",
      ].join("\n"),
    );

    expect(await checkRepository(root)).toEqual([]);
  });

  test("requires two distinct app consumers for a technical package", async () => {
    const root = await createMinimalRepository();
    await writeMappedApp(root, "runtime-one");
    await writeMappedTechnicalPackage(root, "runtime-storage", ["runtime-one", "runtime-one"]);
    await write(
      root,
      "docs/index.md",
      [
        "[Architecture](architecture.md)",
        "[Runtime one](apps/runtime-one.md)",
        "[Runtime storage](packages/runtime-storage.md)",
      ].join("\n"),
    );

    expect(await checkRepository(root)).toContainEqual({
      rule: "DOC-004",
      path: "docs/packages/runtime-storage.md",
      message:
        "technical package must declare at least two independent current consumers across existing app-document links in '## Consumers' and valid external consumer ids in distribution.json",
    });
  });

  test("does not count image destinations as technical-package consumers", async () => {
    const root = await createMinimalRepository();
    await writeMappedApp(root, "runtime-one");
    await writeMappedApp(root, "runtime-two");
    await writeMappedTechnicalPackage(root, "runtime-storage", []);
    await write(
      root,
      "docs/packages/runtime-storage.md",
      [
        "# Runtime storage",
        "",
        "## Consumers",
        "",
        "![Runtime one](../apps/runtime-one.md)",
        "![Runtime two](../apps/runtime-two.md)",
        "",
        "## Code map",
        "",
        "- [Root](../../packages/runtime-storage/)",
        "",
        "## Checks",
        "",
        "- [Manifest](../../packages/runtime-storage/checks.json)",
        "",
      ].join("\n"),
    );
    await write(
      root,
      "docs/index.md",
      [
        "[Architecture](architecture.md)",
        "[Runtime one](apps/runtime-one.md)",
        "[Runtime two](apps/runtime-two.md)",
        "[Runtime storage](packages/runtime-storage.md)",
      ].join("\n"),
    );

    expect(await checkRepository(root)).toContainEqual({
      rule: "DOC-004",
      path: "docs/packages/runtime-storage.md",
      message:
        "technical package must declare at least two independent current consumers across existing app-document links in '## Consumers' and valid external consumer ids in distribution.json",
    });
  });

  test("does not count reference-image destinations as package consumers", async () => {
    const root = await createMinimalRepository();
    await writeMappedApp(root, "runtime-one");
    await writeMappedApp(root, "runtime-two");
    await writeMappedTechnicalPackage(root, "runtime-storage", []);
    await write(
      root,
      "docs/packages/runtime-storage.md",
      [
        "# Runtime storage",
        "",
        "## Consumers",
        "",
        "![Runtime one][runtime-one]",
        "![Runtime two][runtime-two]",
        "",
        "[runtime-one]: ../apps/runtime-one.md",
        "[runtime-two]: ../apps/runtime-two.md",
        "",
        "## Code map",
        "",
        "- [Root](../../packages/runtime-storage/)",
        "",
        "## Checks",
        "",
        "- [Manifest](../../packages/runtime-storage/checks.json)",
        "",
      ].join("\n"),
    );
    await write(
      root,
      "docs/index.md",
      [
        "[Architecture](architecture.md)",
        "",
        "## Applications",
        "",
        "[Runtime one](apps/runtime-one.md)",
        "[Runtime two](apps/runtime-two.md)",
        "",
        "## Technical packages",
        "",
        "[Runtime storage](packages/runtime-storage.md)",
      ].join("\n"),
    );

    expect(await checkRepository(root)).toContainEqual({
      rule: "DOC-004",
      path: "docs/packages/runtime-storage.md",
      message:
        "technical package must declare at least two independent current consumers across existing app-document links in '## Consumers' and valid external consumer ids in distribution.json",
    });
  });

  test("rejects generic technical-package bucket names", async () => {
    for (const name of ["common", "helpers", "shared", "utils"]) {
      const root = await createMinimalRepository();
      await writeMappedApp(root, "runtime-one");
      await writeMappedApp(root, "runtime-two");
      await writeMappedTechnicalPackage(root, name, ["runtime-one", "runtime-two"]);
      await write(
        root,
        "docs/index.md",
        [
          "[Architecture](architecture.md)",
          "[Runtime one](apps/runtime-one.md)",
          "[Runtime two](apps/runtime-two.md)",
          `[Package](packages/${name}.md)`,
        ].join("\n"),
      );

      expect(await checkRepository(root)).toContainEqual({
        rule: "NAME-002",
        path: `packages/${name}`,
        message: "reserved generic technical-package bucket name is forbidden",
      });
    }

    const nearMissRoot = await createMinimalRepository();
    await writeMappedApp(nearMissRoot, "runtime-one");
    await writeMappedApp(nearMissRoot, "runtime-two");
    await writeMappedTechnicalPackage(nearMissRoot, "shared-cache", ["runtime-one", "runtime-two"]);
    await write(
      nearMissRoot,
      "docs/index.md",
      [
        "[Architecture](architecture.md)",
        "[Runtime one](apps/runtime-one.md)",
        "[Runtime two](apps/runtime-two.md)",
        "[Shared cache](packages/shared-cache.md)",
      ].join("\n"),
    );
    expect(
      (await checkRepository(nearMissRoot)).filter((violation) => violation.rule === "NAME-002"),
    ).toEqual([]);
  });

  test("reports missing and orphaned component documents", async () => {
    const root = await createMinimalRepository();
    await mkdir(resolve(root, "apps/runtime-one"), { recursive: true });
    await write(root, "docs/contexts/boundary-one.md", "# Boundary one\n");

    const violations = await checkRepository(root);
    expect(violations).toContainEqual({
      rule: "MAP-001",
      path: "apps/runtime-one",
      message: "missing docs/apps/runtime-one.md",
    });
    expect(violations).toContainEqual({
      rule: "MAP-002",
      path: "docs/contexts/boundary-one.md",
      message: "orphaned document without contexts/boundary-one/",
    });
  });

  test("rejects placeholder-style and non-portable component names", async () => {
    const root = await createMinimalRepository();
    await mkdir(resolve(root, "apps/_runtime"), { recursive: true });
    await write(root, "docs/apps/_runtime.md", "# Runtime\n");

    expect(await checkRepository(root)).toContainEqual({
      rule: "NAME-001",
      path: "apps/_runtime",
      message: "app names must use portable kebab-case",
    });
  });

  test("rejects component names reserved by common filesystems", async () => {
    const root = await createMinimalRepository();
    await mkdir(resolve(root, "apps/con"), { recursive: true });
    await writeChecks(root, "apps/con");
    await write(
      root,
      "docs/apps/con.md",
      "# Runtime\n\n## Code map\n\n- [Root](../../apps/con/)\n\n## Checks\n\n- [Manifest](../../apps/con/checks.json)\n",
    );
    await write(root, "docs/index.md", "[Architecture](architecture.md)\n[Runtime](apps/con.md)\n");

    expect(await checkRepository(root)).toContainEqual({
      rule: "NAME-001",
      path: "apps/con",
      message: "app names must use portable kebab-case",
    });
  });

  test("rejects loose files and symbolic links in component roots", async () => {
    const root = await createMinimalRepository();
    await write(root, "apps/loose-file.txt", "loose\n");
    await symlink(resolve(root, "contexts"), resolve(root, "apps/context-link"), "dir");

    const violations = await checkRepository(root);
    expect(violations).toContainEqual({
      rule: "CORE-003",
      path: "apps/loose-file.txt",
      message: "component navigation roots may contain only README.md and component directories",
    });
    expect(violations).toContainEqual({
      rule: "CORE-003",
      path: "apps/context-link",
      message: "component navigation roots must not contain symbolic links",
    });
  });

  test("rejects symbolic links anywhere inside documentation", async () => {
    const root = await createMinimalRepository();
    await symlink(resolve(root, "README.md"), resolve(root, "docs/linked.md"), "file");

    expect(await checkRepository(root)).toContainEqual({
      rule: "CORE-005",
      path: "docs/linked.md",
      message: "documentation must not contain symbolic links",
    });
  });

  test("requires the project map and component Code map", async () => {
    const root = await createMinimalRepository();
    await mkdir(resolve(root, "apps/runtime-one"), { recursive: true });
    await write(root, "docs/apps/runtime-one.md", "# Runtime one\n");

    const violations = await checkRepository(root);
    expect(violations).toContainEqual({
      rule: "MAP-003",
      path: "docs/index.md",
      message: "missing project-map link to docs/apps/runtime-one.md",
    });
    expect(violations).toContainEqual({
      rule: "DOC-002",
      path: "docs/apps/runtime-one.md",
      message: "component document must contain a '## Code map' section",
    });
  });

  test("does not use reference images as project-map, Code-map, or Checks links", async () => {
    const root = await createMinimalRepository();
    await writeChecks(root, "apps/runtime-one");
    await write(
      root,
      "docs/apps/runtime-one.md",
      "# Runtime one\n\n## Code map\n\n![Root][root]\n\n[root]: ../../apps/runtime-one/\n\n## Checks\n\n![Manifest][manifest]\n\n[manifest]: ../../apps/runtime-one/checks.json\n",
    );
    await write(
      root,
      "docs/index.md",
      "[Architecture](architecture.md)\n\n## Applications\n\n![Runtime][runtime]\n\n[runtime]: apps/runtime-one.md\n",
    );

    const violations = await checkRepository(root);
    expect(violations).toContainEqual({
      rule: "MAP-003",
      path: "docs/index.md",
      message: "missing project-map link to docs/apps/runtime-one.md",
    });
    expect(violations).toContainEqual({
      rule: "DOC-002",
      path: "docs/apps/runtime-one.md",
      message: "Code map must link to an existing path inside apps/runtime-one/",
    });
    expect(violations).toContainEqual({
      rule: "DOC-003",
      path: "docs/apps/runtime-one.md",
      message: "component document must link to its checks.json from the '## Checks' section",
    });
  });

  test("requires a Code map link into the owning component", async () => {
    const root = await createMinimalRepository();
    await mkdir(resolve(root, "apps/runtime-one"), { recursive: true });
    await writeChecks(root, "apps/runtime-one");
    await write(
      root,
      "docs/apps/runtime-one.md",
      "# Runtime one\n\n## Code map\n\n- [Wrong owner](../architecture.md)\n\n## Checks\n\n- [Manifest](../../apps/runtime-one/checks.json)\n",
    );
    await write(
      root,
      "docs/index.md",
      "[Architecture](architecture.md)\n[Runtime](apps/runtime-one.md)\n",
    );

    expect(await checkRepository(root)).toContainEqual({
      rule: "DOC-002",
      path: "docs/apps/runtime-one.md",
      message: "Code map must link to an existing path inside apps/runtime-one/",
    });
  });

  test("rejects a Code map target that escapes through a nested symbolic link", async () => {
    const root = await createMinimalRepository();
    const outside = await mkdtemp(resolve(tmpdir(), "structure-outside-"));
    temporaryRoots.push(outside);
    await write(outside, "source.native", "outside source\n");
    await writeChecks(root, "apps/runtime-one");
    await symlink(outside, resolve(root, "apps/runtime-one/external-source"), "dir");
    await write(
      root,
      "docs/apps/runtime-one.md",
      "# Runtime one\n\n## Code map\n\n- [Source](../../apps/runtime-one/external-source/source.native)\n\n## Checks\n\n- [Manifest](../../apps/runtime-one/checks.json)\n",
    );
    await write(
      root,
      "docs/index.md",
      "[Architecture](architecture.md)\n[Runtime](apps/runtime-one.md)\n",
    );

    expect(await checkRepository(root)).toContainEqual({
      rule: "DOC-002",
      path: "docs/apps/runtime-one.md",
      message: "Code map must link to an existing path inside apps/runtime-one/",
    });
  });

  test("requires a default package check or an explicit check manifest", async () => {
    const root = await createMinimalRepository();
    await mkdir(resolve(root, "contexts/boundary-one"), { recursive: true });
    await write(
      root,
      "docs/contexts/boundary-one.md",
      "# Boundary one\n\n## Code map\n\n- [Root](../../contexts/boundary-one/)\n\n## Checks\n\n- [Manifest](../../contexts/boundary-one/checks.json)\n",
    );
    await write(
      root,
      "docs/index.md",
      "[Architecture](architecture.md)\n[Boundary](contexts/boundary-one.md)\n",
    );

    expect(await checkRepository(root)).toContainEqual({
      rule: "GATE-001",
      path: "contexts/boundary-one/package.json.scripts.check",
      message: "expected a non-empty 'check' script when checks.json is absent",
    });
  });

  test("accepts and documents a default component package check", async () => {
    const root = await createMinimalRepository();
    await write(
      root,
      "contexts/boundary-one/package.json",
      `${JSON.stringify({ scripts: { check: "bun test" } }, null, 2)}\n`,
    );
    await write(
      root,
      "docs/contexts/boundary-one.md",
      "# Boundary one\n\n## Code map\n\n- [Root](../../contexts/boundary-one/)\n\n## Checks\n\n- [Default check](../../contexts/boundary-one/package.json)\n",
    );
    await write(
      root,
      "docs/index.md",
      "[Architecture](architecture.md)\n\n## Bounded contexts\n\n[Boundary](contexts/boundary-one.md)\n",
    );

    expect(await checkRepository(root)).toEqual([]);
  });

  test("requires the Checks section to link the default package source", async () => {
    const root = await createMinimalRepository();
    await write(
      root,
      "contexts/boundary-one/package.json",
      `${JSON.stringify({ scripts: { check: "bun test" } }, null, 2)}\n`,
    );
    await write(
      root,
      "docs/contexts/boundary-one.md",
      "# Boundary one\n\n## Code map\n\n- [Root](../../contexts/boundary-one/)\n\n## Checks\n\nUses the default gate.\n",
    );
    await write(
      root,
      "docs/index.md",
      "[Architecture](architecture.md)\n\n## Bounded contexts\n\n[Boundary](contexts/boundary-one.md)\n",
    );

    expect(await checkRepository(root)).toContainEqual({
      rule: "DOC-003",
      path: "docs/contexts/boundary-one.md",
      message:
        "component document must link to its package.json default check source from the '## Checks' section",
    });
  });

  test("requires both sources when explicit checks extend the default", async () => {
    const root = await createMinimalRepository();
    await write(
      root,
      "contexts/boundary-one/package.json",
      `${JSON.stringify({ scripts: { check: "bun test" } }, null, 2)}\n`,
    );
    await writeChecks(root, "contexts/boundary-one", "integration");
    await write(
      root,
      "docs/contexts/boundary-one.md",
      "# Boundary one\n\n## Code map\n\n- [Root](../../contexts/boundary-one/)\n\n## Checks\n\n- [Extensions](../../contexts/boundary-one/checks.json)\n",
    );
    await write(
      root,
      "docs/index.md",
      "[Architecture](architecture.md)\n\n## Bounded contexts\n\n[Boundary](contexts/boundary-one.md)\n",
    );

    expect(await checkRepository(root)).toContainEqual({
      rule: "DOC-003",
      path: "docs/contexts/boundary-one.md",
      message:
        "component document must link every active check source from the '## Checks' section; missing: contexts/boundary-one/package.json",
    });

    await write(
      root,
      "docs/contexts/boundary-one.md",
      "# Boundary one\n\n## Code map\n\n- [Root](../../contexts/boundary-one/)\n\n## Checks\n\n- [Default](../../contexts/boundary-one/package.json)\n- [Extensions](../../contexts/boundary-one/checks.json)\n",
    );
    expect(await checkRepository(root)).toEqual([]);
  });

  test("requires the Checks section to link the manifest", async () => {
    const root = await createMinimalRepository();
    await mkdir(resolve(root, "contexts/boundary-one"), { recursive: true });
    await writeChecks(root, "contexts/boundary-one");
    await write(
      root,
      "docs/contexts/boundary-one.md",
      "# Boundary one\n\n## Code map\n\n- [Root](../../contexts/boundary-one/)\n\n## Checks\n\nSee the component gate.\n",
    );
    await write(
      root,
      "docs/index.md",
      "[Architecture](architecture.md)\n[Boundary](contexts/boundary-one.md)\n",
    );

    expect(await checkRepository(root)).toContainEqual({
      rule: "DOC-003",
      path: "docs/contexts/boundary-one.md",
      message: "component document must link to its checks.json from the '## Checks' section",
    });
  });

  test("reports missing local links but accepts anchors and external links", async () => {
    const root = await createMinimalRepository();
    await write(
      root,
      "docs/links.md",
      [
        "[Missing](missing.md)",
        "[Anchor](#section)",
        "[External](https://example.invalid/path)",
      ].join("\n"),
    );

    const violations = await checkRepository(root);
    expect(violations).toContainEqual({
      rule: "DOC-001",
      path: "docs/links.md",
      message: "missing link target: missing.md",
    });
    expect(violations.filter((violation) => violation.rule === "DOC-001")).toHaveLength(1);
  });

  test("does not scan nested Git-ignored generated Markdown", async () => {
    const root = await createMinimalRepository();
    await runGit(root, ["init", "-q"]);
    await write(root, "docs/generated/ignored.md", "[Generated missing link](missing.md)\n");
    await write(root, "docs/visible.md", "[Visible missing link](missing.md)\n");

    const violations = await checkRepository(root);
    expect(violations).toContainEqual({
      rule: "DOC-001",
      path: "docs/visible.md",
      message: "missing link target: missing.md",
    });
    expect(violations.some((violation) => violation.path === "docs/generated/ignored.md")).toBe(
      false,
    );
  });

  test("rejects a local Markdown link that escapes through a symbolic link", async () => {
    const root = await createMinimalRepository();
    const outside = await mkdtemp(resolve(tmpdir(), "structure-outside-"));
    temporaryRoots.push(outside);
    await write(outside, "target.md", "# Outside\n");
    await symlink(outside, resolve(root, "external-content"), "dir");
    await write(root, "docs/links.md", "[Escaped](../external-content/target.md)\n");

    expect(await checkRepository(root)).toContainEqual({
      rule: "DOC-001",
      path: "docs/links.md",
      message: "link resolves outside repository: ../external-content/target.md",
    });
  });

  test("checks reference links and ignores links inside code", async () => {
    const root = await createMinimalRepository();
    await write(
      root,
      "docs/links.md",
      [
        "[Broken][target]",
        "",
        "[target]: missing.md",
        "",
        "```md",
        "[Illustrative](ignored.md)",
        "```",
        "Inline `[Illustrative](also-ignored.md)`.",
      ].join("\n"),
    );

    const linkViolations = (await checkRepository(root)).filter(
      (violation) => violation.rule === "DOC-001",
    );
    expect(linkViolations).toEqual([
      {
        rule: "DOC-001",
        path: "docs/links.md",
        message: "missing link target: missing.md",
      },
    ]);
  });

  test("rejects non-portable absolute link forms", async () => {
    const root = await createMinimalRepository();
    await write(root, "docs/links.md", "[Drive path](C:/private/file.md)\n");

    expect(await checkRepository(root)).toContainEqual({
      rule: "DOC-001",
      path: "docs/links.md",
      message: "non-portable absolute link: C:/private/file.md",
    });
  });

  test("sorts violations deterministically", async () => {
    const root = await createMinimalRepository();
    await mkdir(resolve(root, "contexts/_second"), { recursive: true });
    await mkdir(resolve(root, "apps/_first"), { recursive: true });

    const violations = await checkRepository(root);
    expect(violations).toEqual(
      [...violations].sort(
        (left, right) =>
          left.rule.localeCompare(right.rule) ||
          left.path.localeCompare(right.path) ||
          left.message.localeCompare(right.message),
      ),
    );
  });
});
