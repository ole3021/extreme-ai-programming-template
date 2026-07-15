import { afterEach, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { checkRepository, sanitizedGitEnvironment } from "../internal/check-structure.ts";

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

const EXDH_CONFIG = {
  schemaVersion: 3,
  domain: { language: "en" },
} as const;

async function writeExdh(root: string, language: "en" | "zh-CN" = "en"): Promise<void> {
  await write(
    root,
    "ExDH.json",
    `${JSON.stringify({ ...EXDH_CONFIG, domain: { language } }, null, 2)}\n`,
  );
}

function rootOwnershipManifest(
  entries: Array<{
    path: string;
    kind: "file" | "directory";
    purpose: string;
  }>,
): string {
  return `${JSON.stringify(
    {
      schemaVersion: 1,
      entries,
    },
    null,
    2,
  )}\n`;
}

async function createMinimalRepository(): Promise<string> {
  const root = await mkdtemp(resolve(tmpdir(), "structure-check-"));
  temporaryRoots.push(root);
  await write(root, ".gitignore", "generated/\n");
  await write(root, "AGENTS.md", "# Agent entrypoint\n");
  await write(root, "README.md", "# Repository\n");
  await writeExdh(root);
  await write(root, "package.json", "{}\n");
  for (const skill of ["core", "feature", "doctor", "evolve"]) {
    await write(root, `.agents/skills/exdh-${skill}/SKILL.md`, `# ExDH ${skill}\n`);
    await write(root, `.agents/skills/exdh-${skill}/agents/openai.yaml`, "interface: {}\n");
  }
  await write(root, ".exdh/doctor/cli.ts", "export {};\n");
  return root;
}

async function writeChecks(root: string, componentRoot: string, id = "verify"): Promise<void> {
  await write(
    root,
    `${componentRoot}/checks.json`,
    `${JSON.stringify(
      {
        schemaVersion: 1,
        checks: [{ id, argv: ["native-check"], cwd: ".", onMissingTool: "fail" }],
      },
      null,
      2,
    )}\n`,
  );
}

function englishModel(implementation = "../source/domain.unit"): string {
  return [
    "# Boundary domain",
    "",
    "## Goal and boundaries",
    "",
    "Own one accepted business boundary.",
    "",
    "## Language",
    "",
    "One context-owned term.",
    "",
    "## Business rules",
    "",
    "One accepted business invariant.",
    "",
    "## Scenarios",
    "",
    "Given an accepted state, the behavior produces the accepted outcome.",
    "",
    "## Implementation map",
    "",
    `- [Behavior](${implementation})`,
    "",
  ].join("\n");
}

function chineseModel(implementation = "../source/domain.unit"): string {
  return [
    "# 业务领域",
    "",
    "## 业务目标与边界",
    "",
    "拥有一个已确认的业务边界。",
    "",
    "## 业务语言",
    "",
    "一个由当前上下文拥有的术语。",
    "",
    "## 业务规则",
    "",
    "一个已经确认的业务不变量。",
    "",
    "## 业务场景",
    "",
    "给定有效状态，执行行为后得到已经确认的结果。",
    "",
    "## 实现映射",
    "",
    `- [领域实现](${implementation})`,
    "",
  ].join("\n");
}

async function writeContext(root: string, name: string, model = englishModel()): Promise<void> {
  await write(root, `contexts/${name}/source/domain.unit`, "opaque behavior\n");
  await write(root, `contexts/${name}/domain/model.md`, model);
  await writeChecks(root, `contexts/${name}`);
}

async function writeApp(
  root: string,
  name: string,
  dependencies: Record<string, string> = {},
): Promise<void> {
  await writeChecks(root, `apps/${name}`);
  await write(
    root,
    `apps/${name}/package.json`,
    `${JSON.stringify({ name: `@test/${name}`, dependencies }, null, 2)}\n`,
  );
}

async function writeTechnicalPackage(root: string, name: string): Promise<string> {
  const packageName = `@test/${name}`;
  await writeChecks(root, `packages/${name}`, "public-api-compatibility");
  await write(
    root,
    `packages/${name}/package.json`,
    `${JSON.stringify({ name: packageName }, null, 2)}\n`,
  );
  return packageName;
}

function externalConsumer(id: string, ref = `https://consumers.example.invalid/${id}`) {
  return { id, evidence: { kind: "https", ref } };
}

async function writeDistribution(
  root: string,
  name: string,
  consumers: unknown[],
  compatibilityCheckIds: unknown[] = ["public-api-compatibility"],
): Promise<void> {
  await write(
    root,
    `packages/${name}/distribution.json`,
    `${JSON.stringify(
      {
        schemaVersion: 1,
        artifactId: `registry.example/${name}`,
        externalConsumers: consumers,
        compatibilityCheckIds,
      },
      null,
      2,
    )}\n`,
  );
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

  test("accepts a docs-free zero-component base", async () => {
    const root = await createMinimalRepository();
    expect(await checkRepository(root)).toEqual([]);
  });

  test("reports missing and invalid ExDH configuration without falling back", async () => {
    const root = await createMinimalRepository();
    await rm(resolve(root, "ExDH.json"));
    expect(await checkRepository(root)).toContainEqual({
      rule: "CORE-007",
      path: "ExDH.json",
      message: "configuration file is missing",
    });

    await writeExdh(root);
    await write(root, "ExDH.json", '{"schemaVersion":3,"schemaVersion":3}\n');
    expect(await checkRepository(root)).toContainEqual({
      rule: "CORE-007",
      path: "ExDH.json",
      message: 'invalid JSON: duplicate object key: $["schemaVersion"]',
    });
  });

  test("reports a missing governance entrypoint", async () => {
    const root = await createMinimalRepository();
    await rm(resolve(root, ".exdh/doctor/cli.ts"));
    expect(await checkRepository(root)).toContainEqual({
      rule: "CORE-001",
      path: ".exdh/doctor/cli.ts",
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

  test("requires ordinary repository Skill entrypoints", async () => {
    const missingAgents = await createMinimalRepository();
    await rm(resolve(missingAgents, ".agents"), { recursive: true });
    expect(await checkRepository(missingAgents)).toContainEqual({
      rule: "CORE-001",
      path: ".agents",
      message: "expected directory, found missing",
    });

    const linkedAgents = await createMinimalRepository();
    const outside = await mkdtemp(resolve(tmpdir(), "agents-outside-"));
    temporaryRoots.push(outside);
    await rm(resolve(linkedAgents, ".agents"), { recursive: true });
    await symlink(outside, resolve(linkedAgents, ".agents"), "dir");
    expect(await checkRepository(linkedAgents)).toContainEqual({
      rule: "CORE-005",
      path: ".agents",
      message: "governance entrypoints must not be symbolic links",
    });

    const missingSkill = await createMinimalRepository();
    await rm(resolve(missingSkill, ".agents/skills/exdh-evolve/SKILL.md"));
    expect(await checkRepository(missingSkill)).toContainEqual({
      rule: "CORE-001",
      path: ".agents/skills/exdh-evolve/SKILL.md",
      message: "expected file, found missing",
    });
  });

  test("rejects invalid optional standard root entries", async () => {
    const linkedGit = await createMinimalRepository();
    const outsideGit = await mkdtemp(resolve(tmpdir(), "git-outside-"));
    temporaryRoots.push(outsideGit);
    await symlink(outsideGit, resolve(linkedGit, ".git"), "dir");
    expect(await checkRepository(linkedGit)).toContainEqual({
      rule: "CORE-005",
      path: ".git",
      message: "standard root entries must not be symbolic links",
    });

    const invalidReadme = await createMinimalRepository();
    await mkdir(resolve(invalidReadme, "README_ZH_CN.md"));
    expect(await checkRepository(invalidReadme)).toContainEqual({
      rule: "CORE-001",
      path: "README_ZH_CN.md",
      message: "expected file, found directory",
    });

    const linkedBiome = await createMinimalRepository();
    await symlink(resolve(linkedBiome, "README.md"), resolve(linkedBiome, "biome.json"), "file");
    expect(await checkRepository(linkedBiome)).toContainEqual({
      rule: "CORE-005",
      path: "biome.json",
      message: "standard root entries must not be symbolic links",
    });

    const danglingReadme = await createMinimalRepository();
    await symlink(
      resolve(danglingReadme, "missing-readme"),
      resolve(danglingReadme, "README_ZH_CN.md"),
      "file",
    );
    expect(await checkRepository(danglingReadme)).toContainEqual({
      rule: "CORE-005",
      path: "README_ZH_CN.md",
      message: "standard root entries must not be symbolic links",
    });
  });

  test("rejects unowned root entries and accepts optional explicit ownership", async () => {
    const root = await createMinimalRepository();
    await write(root, "toolchain.toml", "version = 1\n");
    expect(await checkRepository(root)).toContainEqual({
      rule: "CORE-002",
      path: "toolchain.toml",
      message:
        "non-standard root entry must be declared in .exdh/root-ownership.json or ignored by Git",
    });

    await write(
      root,
      ".exdh/root-ownership.json",
      rootOwnershipManifest([
        { path: "toolchain.toml", kind: "file", purpose: "Repository toolchain policy" },
      ]),
    );
    expect(await checkRepository(root)).toEqual([]);
  });

  test("strictly validates optional root ownership and rejects an empty registry", async () => {
    const root = await createMinimalRepository();
    await write(root, ".exdh/root-ownership.json", '{"schemaVersion":1,"schemaVersion":1}\n');
    expect(await checkRepository(root)).toContainEqual({
      rule: "CORE-006",
      path: ".exdh/root-ownership.json",
      message: 'invalid JSON: duplicate object key: $["schemaVersion"]',
    });

    await write(root, ".exdh/root-ownership.json", rootOwnershipManifest([]));
    expect(await checkRepository(root)).toContainEqual({
      rule: "CORE-006",
      path: ".exdh/root-ownership.json.entries",
      message: "expected a non-empty array; omit the file when there are no custom root entries",
    });
  });

  test("validates every root ownership manifest field", async () => {
    const cases: Array<{
      manifest: unknown;
      path: string;
      message: string;
      createDockerfile?: boolean;
    }> = [
      {
        manifest: {
          schemaVersion: 1,
          entries: [{ path: "Dockerfile", kind: "file", purpose: "Container entrypoint" }],
          unexpected: true,
        },
        path: ".exdh/root-ownership.json.unexpected",
        message: "unknown property",
        createDockerfile: true,
      },
      {
        manifest: {
          schemaVersion: 1,
          entries: [
            {
              path: "Dockerfile",
              kind: "file",
              purpose: "Container entrypoint",
              unexpected: true,
            },
          ],
        },
        path: ".exdh/root-ownership.json.entries[0].unexpected",
        message: "unknown property",
        createDockerfile: true,
      },
      {
        manifest: {
          schemaVersion: 1,
          entries: [{ path: "nested/file", kind: "file", purpose: "Nested entry" }],
        },
        path: ".exdh/root-ownership.json.entries[0].path",
        message: "expected one non-reserved root-level name",
      },
      {
        manifest: {
          schemaVersion: 1,
          entries: [{ path: "CON", kind: "file", purpose: "Reserved entry" }],
        },
        path: ".exdh/root-ownership.json.entries[0].path",
        message: "expected one non-reserved root-level name",
      },
      {
        manifest: {
          schemaVersion: 1,
          entries: [{ path: "Dockerfile", kind: "file", purpose: " \u0007" }],
        },
        path: ".exdh/root-ownership.json.entries[0].purpose",
        message: "expected a non-empty single-line purpose",
        createDockerfile: true,
      },
      {
        manifest: {
          schemaVersion: 1,
          entries: [{ path: "Dockerfile", kind: "directory", purpose: "Container entrypoint" }],
        },
        path: "Dockerfile",
        message: "registered as directory, found file",
        createDockerfile: true,
      },
      {
        manifest: {
          schemaVersion: 1,
          entries: [
            { path: "Dockerfile", kind: "file", purpose: "Container entrypoint" },
            { path: "dockerfile", kind: "file", purpose: "Case collision" },
          ],
        },
        path: ".exdh/root-ownership.json.entries[1].path",
        message: "duplicate or case-colliding root entry: dockerfile",
        createDockerfile: true,
      },
    ];

    for (const fixture of cases) {
      const root = await createMinimalRepository();
      if (fixture.createDockerfile) {
        await write(root, "Dockerfile", "FROM scratch\n");
      }
      await write(
        root,
        ".exdh/root-ownership.json",
        `${JSON.stringify(fixture.manifest, null, 2)}\n`,
      );
      expect(await checkRepository(root)).toContainEqual({
        rule: "CORE-006",
        path: fixture.path,
        message: fixture.message,
      });
    }

    const directoryManifest = await createMinimalRepository();
    await mkdir(resolve(directoryManifest, ".exdh/root-ownership.json"));
    expect(await checkRepository(directoryManifest)).toContainEqual({
      rule: "CORE-006",
      path: ".exdh/root-ownership.json",
      message: "expected a regular file",
    });

    const linkedManifest = await createMinimalRepository();
    await symlink(
      resolve(linkedManifest, "README.md"),
      resolve(linkedManifest, ".exdh/root-ownership.json"),
      "file",
    );
    expect(await checkRepository(linkedManifest)).toContainEqual({
      rule: "CORE-005",
      path: ".exdh/root-ownership.json",
      message: "root ownership configuration must not be a symbolic link",
    });
  });

  test("rejects standard, ignored, missing, and symlink root ownership declarations", async () => {
    const standardRoot = await createMinimalRepository();
    await write(
      standardRoot,
      ".exdh/root-ownership.json",
      rootOwnershipManifest([
        { path: "README.md", kind: "file", purpose: "Duplicate built-in entry" },
      ]),
    );
    expect(await checkRepository(standardRoot)).toContainEqual({
      rule: "CORE-006",
      path: ".exdh/root-ownership.json.entries[0].path",
      message: "standard root entries are built in and must not be declared",
    });

    const ignoredRoot = await createMinimalRepository();
    await write(ignoredRoot, "generated/output.txt", "local\n");
    await write(
      ignoredRoot,
      ".exdh/root-ownership.json",
      rootOwnershipManifest([
        { path: "generated", kind: "directory", purpose: "Incorrect local registration" },
      ]),
    );
    expect(await checkRepository(ignoredRoot)).toContainEqual({
      rule: "CORE-006",
      path: ".exdh/root-ownership.json.entries[0].path",
      message: "Git-ignored local root entries must not be declared",
    });

    const missingRoot = await createMinimalRepository();
    await write(
      missingRoot,
      ".exdh/root-ownership.json",
      rootOwnershipManifest([
        { path: "Dockerfile", kind: "file", purpose: "Container entrypoint" },
      ]),
    );
    expect(await checkRepository(missingRoot)).toContainEqual({
      rule: "CORE-006",
      path: "Dockerfile",
      message: "registered root entry is missing",
    });

    const linkedRoot = await createMinimalRepository();
    const outside = await mkdtemp(resolve(tmpdir(), "root-ownership-outside-"));
    temporaryRoots.push(outside);
    await write(outside, "Dockerfile", "FROM scratch\n");
    await symlink(resolve(outside, "Dockerfile"), resolve(linkedRoot, "Dockerfile"), "file");
    await write(
      linkedRoot,
      ".exdh/root-ownership.json",
      rootOwnershipManifest([
        { path: "Dockerfile", kind: "file", purpose: "Container entrypoint" },
      ]),
    );
    expect(await checkRepository(linkedRoot)).toContainEqual({
      rule: "CORE-005",
      path: "Dockerfile",
      message: "registered root entries must not be symbolic links",
    });
  });

  test("honors root gitignore globs and negation without Git metadata", async () => {
    const root = await createMinimalRepository();
    await write(root, ".gitignore", ".env.*\n*.tsbuildinfo\n!.env.example\ngenerated/\n");
    await write(root, ".env.local", "local=true\n");
    await write(root, "cache.tsbuildinfo", "local\n");
    await write(root, "generated/output.txt", "local\n");
    await write(root, ".env.example", "tracked=true\n");

    expect(await checkRepository(root)).toContainEqual({
      rule: "CORE-002",
      path: ".env.example",
      message:
        "non-standard root entry must be declared in .exdh/root-ownership.json or ignored by Git",
    });
    expect((await checkRepository(root)).map((violation) => violation.path)).not.toContain(
      ".env.local",
    );
    expect((await checkRepository(root)).map((violation) => violation.path)).not.toContain(
      "cache.tsbuildinfo",
    );
    expect((await checkRepository(root)).map((violation) => violation.path)).not.toContain(
      "generated",
    );
  });

  test("uses Git wildmatch semantics for root ownership without metadata", async () => {
    const braces = await createMinimalRepository();
    await write(braces, ".gitignore", "{foo,bar}\n");
    await write(braces, "foo", "unowned\n");
    await write(braces, "bar", "unowned\n");
    await write(braces, "{foo,bar}", "ignored literal\n");
    const bracePaths = (await checkRepository(braces)).map((violation) => violation.path);
    expect(bracePaths).toContain("foo");
    expect(bracePaths).toContain("bar");
    expect(bracePaths).not.toContain("{foo,bar}");

    const trailingSpace = await createMinimalRepository();
    await write(trailingSpace, ".gitignore", "foo \n");
    await write(trailingSpace, "foo", "ignored after Git trims the pattern\n");
    await write(trailingSpace, "foo ", "unowned literal trailing space\n");
    const trailingPaths = (await checkRepository(trailingSpace)).map((violation) => violation.path);
    expect(trailingPaths).not.toContain("foo");
    expect(trailingPaths).toContain("foo ");
  });

  test("does not inherit global Git ignore configuration", async () => {
    const root = await createMinimalRepository();
    const home = await mkdtemp(resolve(tmpdir(), "doctor-git-home-"));
    temporaryRoots.push(home);
    await write(home, "global-excludes", "rogue\n");
    await write(
      home,
      ".gitconfig",
      `[core]\n\texcludesFile = ${resolve(home, "global-excludes")}\n`,
    );
    await write(root, "rogue", "must remain governed\n");

    const previousHome = process.env.HOME;
    process.env.HOME = home;
    try {
      expect(await checkRepository(root)).toContainEqual({
        rule: "CORE-002",
        path: "rogue",
        message:
          "non-standard root entry must be declared in .exdh/root-ownership.json or ignored by Git",
      });
    } finally {
      if (previousHome === undefined) {
        delete process.env.HOME;
      } else {
        process.env.HOME = previousHome;
      }
    }
  });

  test("limits .exdh to Doctor, optional decisions, and optional root ownership", async () => {
    const root = await createMinimalRepository();
    await mkdir(resolve(root, ".exdh/decisions"), { recursive: true });
    expect(await checkRepository(root)).toEqual([]);

    await write(root, ".exdh/runtime.txt", "unsupported\n");
    expect(await checkRepository(root)).toContainEqual({
      rule: "CORE-003",
      path: ".exdh/runtime.txt",
      message:
        ".exdh may contain only doctor/, optional decisions/, and optional root-ownership.json",
    });
  });

  test("allows every component area to remain absent", async () => {
    const root = await createMinimalRepository();
    for (const area of ["apps", "contexts", "contracts", "packages"]) {
      expect(await Bun.file(resolve(root, area)).exists()).toBe(false);
    }
    expect(await checkRepository(root)).toEqual([]);
  });

  test("rejects an empty or non-directory optional component area", async () => {
    const root = await createMinimalRepository();
    await mkdir(resolve(root, "apps"));
    expect(await checkRepository(root)).toContainEqual({
      rule: "CORE-004",
      path: "apps",
      message: "optional app area must contain a component or remain absent",
    });

    await rm(resolve(root, "apps"), { recursive: true });
    await write(root, "apps", "not a directory\n");
    expect(await checkRepository(root)).toContainEqual({
      rule: "CORE-004",
      path: "apps",
      message: "optional app area must be a directory when present",
    });
  });

  test("rejects symbolic links and loose files in component roots", async () => {
    const root = await createMinimalRepository();
    const outside = await mkdtemp(resolve(tmpdir(), "component-outside-"));
    temporaryRoots.push(outside);
    await symlink(outside, resolve(root, "contracts"), "dir");
    expect(await checkRepository(root)).toContainEqual({
      rule: "CORE-005",
      path: "contracts",
      message: "component area roots must not be symbolic links",
    });

    await rm(resolve(root, "contracts"));
    await write(root, "contracts/loose.contract", "loose\n");
    expect(await checkRepository(root)).toContainEqual({
      rule: "CORE-003",
      path: "contracts/loose.contract",
      message: "component area roots may contain only component directories",
    });
  });

  test("rejects legacy component-area navigation README placeholders", async () => {
    const root = await createMinimalRepository();
    await writeChecks(root, "apps/runtime-one");
    await write(root, "apps/README.md", "# Legacy navigation\n");
    expect(await checkRepository(root)).toContainEqual({
      rule: "CORE-003",
      path: "apps/README.md",
      message: "component area roots may contain only component directories",
    });
  });

  test("keeps component naming and gate governance without component documents", async () => {
    const root = await createMinimalRepository();
    await writeChecks(root, "apps/runtime-one");
    expect(await checkRepository(root)).toEqual([]);

    await writeChecks(root, "apps/_placeholder");
    expect(await checkRepository(root)).toContainEqual({
      rule: "NAME-001",
      path: "apps/_placeholder",
      message: "app names must use portable kebab-case",
    });
  });

  test("requires a default package check or an explicit check manifest", async () => {
    const root = await createMinimalRepository();
    await write(root, "apps/runtime-one/source.native", "opaque\n");
    expect(await checkRepository(root)).toContainEqual({
      rule: "GATE-001",
      path: "apps/runtime-one/package.json.scripts.check",
      message: "expected a non-empty 'check' script when checks.json is absent",
    });
  });

  test("accepts an English Domain Model with all five sections", async () => {
    const root = await createMinimalRepository();
    await writeContext(root, "boundary-one");
    expect(await checkRepository(root)).toEqual([]);
  });

  test("accepts a Chinese Domain Model only when configured for zh-CN", async () => {
    const root = await createMinimalRepository();
    await writeExdh(root, "zh-CN");
    await writeContext(root, "boundary-one", chineseModel());
    expect(await checkRepository(root)).toEqual([]);
  });

  test("rejects a Domain Model whose headings do not match configured language", async () => {
    const root = await createMinimalRepository();
    await writeContext(root, "boundary-one", chineseModel());
    expect(await checkRepository(root)).toContainEqual({
      rule: "DOC-006",
      path: "contexts/boundary-one/domain/model.md",
      message: "Domain Model for en must contain a non-empty '## Goal and boundaries' section",
    });
  });

  test("rejects mixed supported-language section headings", async () => {
    const englishRoot = await createMinimalRepository();
    await writeContext(
      englishRoot,
      "boundary-one",
      `${englishModel()}\n## 业务规则\n\n不允许的混合标题。\n`,
    );
    expect(await checkRepository(englishRoot)).toContainEqual({
      rule: "DOC-006",
      path: "contexts/boundary-one/domain/model.md",
      message: "Domain Model configured for en must not contain the zh-CN heading '## 业务规则'",
    });

    const chineseRoot = await createMinimalRepository();
    await writeExdh(chineseRoot, "zh-CN");
    await writeContext(
      chineseRoot,
      "boundary-one",
      `${chineseModel()}\n## Scenarios\n\nForbidden mixed heading.\n`,
    );
    expect(await checkRepository(chineseRoot)).toContainEqual({
      rule: "DOC-006",
      path: "contexts/boundary-one/domain/model.md",
      message: "Domain Model configured for zh-CN must not contain the en heading '## Scenarios'",
    });
  });

  test("requires model.md and rejects legacy README.md or goal.md entrypoints", async () => {
    const root = await createMinimalRepository();
    await writeChecks(root, "contexts/boundary-one");
    expect(await checkRepository(root)).toContainEqual({
      rule: "DOC-006",
      path: "contexts/boundary-one/domain/model.md",
      message: "context must contain an ordinary domain/ directory with model.md as its entrypoint",
    });

    await write(root, "contexts/boundary-one/domain/model.md", englishModel());
    await write(root, "contexts/boundary-one/source/domain.unit", "opaque\n");
    await write(root, "contexts/boundary-one/domain/README.md", "legacy\n");
    await write(root, "contexts/boundary-one/domain/goal.md", "legacy\n");
    const violations = await checkRepository(root);
    for (const legacyName of ["README.md", "goal.md"]) {
      expect(violations).toContainEqual({
        rule: "DOC-006",
        path: `contexts/boundary-one/domain/${legacyName}`,
        message: `legacy domain entrypoint ${legacyName} is forbidden; consolidate current business truth into model.md`,
      });
    }
  });

  test("requires every configured section to be non-empty", async () => {
    const root = await createMinimalRepository();
    await writeContext(
      root,
      "boundary-one",
      englishModel().replace("One accepted business invariant.", "   "),
    );
    expect(await checkRepository(root)).toContainEqual({
      rule: "DOC-006",
      path: "contexts/boundary-one/domain/model.md",
      message: "Domain Model for en must contain a non-empty '## Business rules' section",
    });
  });

  test("accepts directly linked rule and scenario fragments", async () => {
    const root = await createMinimalRepository();
    const model = englishModel()
      .replace("One accepted business invariant.", "- [Lifecycle](rules/lifecycle.md)")
      .replace(
        "Given an accepted state, the behavior produces the accepted outcome.",
        "- [Completion](scenarios/completion.md)",
      );
    await writeContext(root, "boundary-one", model);
    await write(root, "contexts/boundary-one/domain/rules/lifecycle.md", "# Lifecycle\n\nRule.\n");
    await write(
      root,
      "contexts/boundary-one/domain/scenarios/completion.md",
      "# Completion\n\nScenario.\n",
    );
    expect(await checkRepository(root)).toEqual([]);
  });

  test("allows fragments anywhere in domain but requires exactly one direct section owner", async () => {
    const root = await createMinimalRepository();
    const model = englishModel()
      .replace("One context-owned term.", "- [Shared](shared.md)\n- [Note](misc.md)")
      .replace(
        "One accepted business invariant.",
        "- [Lifecycle](rules/lifecycle.md)\n- [Shared](shared.md)",
      );
    await writeContext(root, "boundary-one", model);
    await write(root, "contexts/boundary-one/domain/rules/lifecycle.md", "# Lifecycle\n");
    await write(root, "contexts/boundary-one/domain/rules/orphan.md", "# Orphan\n");
    await write(root, "contexts/boundary-one/domain/shared.md", "# Shared\n");
    await write(root, "contexts/boundary-one/domain/misc.md", "# Note\n");
    const violations = await checkRepository(root);
    expect(violations).toContainEqual({
      rule: "DOC-006",
      path: "contexts/boundary-one/domain/rules/orphan.md",
      message:
        "Domain Model fragment must be linked directly from exactly one required section in model.md",
    });
    expect(violations).toContainEqual({
      rule: "DOC-006",
      path: "contexts/boundary-one/domain/shared.md",
      message:
        "Domain Model fragment is linked from multiple sections in model.md: Business rules, Language",
    });
    expect(violations.some((violation) => violation.path.endsWith("domain/misc.md"))).toBe(false);
  });

  test("rejects fragment-to-fragment navigation", async () => {
    const root = await createMinimalRepository();
    const model = englishModel().replace(
      "One accepted business invariant.",
      "- [Lifecycle](rules/lifecycle.md)\n- [Priority](rules/priority.md)",
    );
    await writeContext(root, "boundary-one", model);
    await write(
      root,
      "contexts/boundary-one/domain/rules/lifecycle.md",
      "# Lifecycle\n\n[Priority](priority.md)\n",
    );
    await write(root, "contexts/boundary-one/domain/rules/priority.md", "# Priority\n");
    expect(await checkRepository(root)).toContainEqual({
      rule: "DOC-006",
      path: "contexts/boundary-one/domain/rules/lifecycle.md",
      message:
        "Domain Model fragments must not link to other Markdown inside domain/; model.md is the only navigation entrypoint",
    });
  });

  test("rejects missing and symbolic-link Domain Model fragments", async () => {
    const root = await createMinimalRepository();
    const model = englishModel().replace(
      "One accepted business invariant.",
      "- [Lifecycle](rules/lifecycle.md)",
    );
    await writeContext(root, "boundary-one", model);
    expect(await checkRepository(root)).toContainEqual({
      rule: "DOC-006",
      path: "contexts/boundary-one/domain/model.md",
      message:
        "Domain Model fragment link must target an existing ordinary Markdown file inside domain/: rules/lifecycle.md",
    });

    const outside = await mkdtemp(resolve(tmpdir(), "domain-fragment-outside-"));
    temporaryRoots.push(outside);
    await write(outside, "lifecycle.md", "# Outside\n");
    await mkdir(resolve(root, "contexts/boundary-one/domain/rules"), { recursive: true });
    await symlink(
      resolve(outside, "lifecycle.md"),
      resolve(root, "contexts/boundary-one/domain/rules/lifecycle.md"),
      "file",
    );
    expect(await checkRepository(root)).toContainEqual({
      rule: "DOC-006",
      path: "contexts/boundary-one/domain/rules/lifecycle.md",
      message: "Domain Model content must not use symbolic links",
    });
  });

  test("requires every Implementation map link to stay in the same context outside domain", async () => {
    const root = await createMinimalRepository();
    await writeContext(
      root,
      "boundary-one",
      englishModel("../../boundary-two/source/domain.unit").replace(
        "- [Behavior](../../boundary-two/source/domain.unit)",
        "- [Other context](../../boundary-two/source/domain.unit)\n- [Missing](../source/missing.unit)",
      ),
    );
    await writeContext(root, "boundary-two");
    const violations = await checkRepository(root);
    expect(violations).toContainEqual({
      rule: "DOC-006",
      path: "contexts/boundary-one/domain/model.md",
      message:
        "Implementation map link must target an existing path inside contexts/boundary-one/ and outside domain/: ../../boundary-two/source/domain.unit",
    });
    expect(violations).toContainEqual({
      rule: "DOC-006",
      path: "contexts/boundary-one/domain/model.md",
      message:
        "Implementation map link must target an existing path inside contexts/boundary-one/ and outside domain/: ../source/missing.unit",
    });
  });

  test("resolves implementation evidence through a directly linked Implementation map fragment", async () => {
    const root = await createMinimalRepository();
    const model = englishModel().replace(
      "- [Behavior](../source/domain.unit)",
      "- [Implementation trace](implementation.md)",
    );
    await writeContext(root, "boundary-one", model);
    await write(
      root,
      "contexts/boundary-one/domain/implementation.md",
      "# Implementation trace\n\n- [Behavior](../source/domain.unit)\n",
    );
    expect(await checkRepository(root)).toEqual([]);
  });

  test("qualifies a technical package from two app workspace dependencies", async () => {
    const root = await createMinimalRepository();
    const provider = await writeTechnicalPackage(root, "runtime-storage");
    await writeApp(root, "runtime-one", { [provider]: "workspace:*" });
    await writeApp(root, "runtime-two", { [provider]: "workspace:*" });
    expect(await checkRepository(root)).toEqual([]);
  });

  test("combines one app and one valid external consumer", async () => {
    const root = await createMinimalRepository();
    const provider = await writeTechnicalPackage(root, "runtime-storage");
    await writeApp(root, "runtime-one", { [provider]: "workspace:*" });
    await writeDistribution(root, "runtime-storage", [externalConsumer("external-one")]);
    expect(await checkRepository(root)).toEqual([]);
  });

  test("requires two independently identified current technical-package consumers", async () => {
    const root = await createMinimalRepository();
    await writeTechnicalPackage(root, "runtime-storage");
    await writeDistribution(root, "runtime-storage", [externalConsumer("external-one")]);
    expect(await checkRepository(root)).toContainEqual({
      rule: "DOC-004",
      path: "packages/runtime-storage",
      message:
        "technical package requires at least two independent current consumers derived from app workspace dependencies and valid external consumer ids",
    });
  });

  test("strictly validates distribution shape and compatibility check ids", async () => {
    const root = await createMinimalRepository();
    await writeTechnicalPackage(root, "runtime-storage");
    await writeDistribution(
      root,
      "runtime-storage",
      [externalConsumer("one"), externalConsumer("two")],
      ["missing-check"],
    );
    expect(await checkRepository(root)).toContainEqual({
      rule: "DIST-002",
      path: "packages/runtime-storage/distribution.json.compatibilityCheckIds[0]",
      message: "must reference a valid normalized check id from packages/runtime-storage",
    });
  });

  test("rejects duplicate external consumer identities", async () => {
    const root = await createMinimalRepository();
    await writeTechnicalPackage(root, "runtime-storage");
    await writeDistribution(root, "runtime-storage", [
      externalConsumer("same"),
      externalConsumer("same", "https://elsewhere.example.invalid/same"),
    ]);
    expect(await checkRepository(root)).toContainEqual({
      rule: "DIST-002",
      path: "packages/runtime-storage/distribution.json.externalConsumers[1].id",
      message: "duplicate external consumer id: same",
    });
  });

  test("rejects generic technical-package bucket names", async () => {
    const root = await createMinimalRepository();
    await writeChecks(root, "packages/shared");
    expect(await checkRepository(root)).toContainEqual({
      rule: "NAME-002",
      path: "packages/shared",
      message: "reserved generic technical-package bucket name is forbidden",
    });
  });

  test("reports missing local Markdown links but accepts anchors and external links", async () => {
    const root = await createMinimalRepository();
    await write(
      root,
      "notes/links.md",
      "[Missing](missing.md) [Anchor](#local) [Web](https://example.com)\n",
    );
    await write(
      root,
      ".exdh/root-ownership.json",
      rootOwnershipManifest([{ path: "notes", kind: "directory", purpose: "Optional notes" }]),
    );
    expect(await checkRepository(root)).toContainEqual({
      rule: "DOC-001",
      path: "notes/links.md",
      message: "missing link target: missing.md",
    });
  });

  test("rejects local Markdown links escaping through symbolic links", async () => {
    const root = await createMinimalRepository();
    const outside = await mkdtemp(resolve(tmpdir(), "markdown-outside-"));
    temporaryRoots.push(outside);
    await write(outside, "target.md", "# Outside\n");
    await mkdir(resolve(root, "notes"));
    await symlink(outside, resolve(root, "notes/external"), "dir");
    await write(root, "notes/links.md", "[Escaped](external/target.md)\n");
    await write(
      root,
      ".exdh/root-ownership.json",
      rootOwnershipManifest([{ path: "notes", kind: "directory", purpose: "Optional notes" }]),
    );
    expect(await checkRepository(root)).toContainEqual({
      rule: "DOC-001",
      path: "notes/links.md",
      message: "link resolves outside repository: external/target.md",
    });
  });

  test("sorts violations deterministically", async () => {
    const root = await createMinimalRepository();
    await write(root, "z-root", "z\n");
    await write(root, "a-root", "a\n");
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
