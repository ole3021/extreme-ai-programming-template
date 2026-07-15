import { describe, expect, test } from "bun:test";
import { copyFile, cp, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { loadDecisionRecords } from "../internal/decision-records.ts";
import { diagnoseRepository } from "../internal/diagnose.ts";
import { checkDoctorEnvironment, environmentDoctorReport } from "../internal/environment.ts";
import { buildProjectMap } from "../internal/project-map.ts";
import {
  formatDecisionRecords,
  formatDoctorJson,
  formatDoctorRule,
  formatDoctorText,
  formatProjectMap,
} from "../internal/reporters.ts";
import { doctorRule, registeredDoctorRuleCodes } from "../internal/rules.ts";
import type { DoctorReport } from "../internal/types.ts";

const report: DoctorReport = {
  schemaVersion: 2,
  command: "doctor",
  ok: false,
  summary: { errors: 1, warnings: 0, plannedChecks: 0 },
  diagnostics: [
    {
      code: "DOC-006",
      severity: "error",
      path: "contexts/tasks/domain/model.md",
      message: "missing Business rules section",
      title: "Context textual domain model is missing or incomplete",
      explanation: "explanation",
      repair: "repair guidance",
      documentation: [".agents/skills/exdh-doctor/references/health-workflow.md"],
      aiFixable: true,
    },
  ],
  checks: [],
  projectMap: { components: [] },
  decisionRecords: { path: ".exdh/decisions", records: [] },
};

async function writeFixture(
  root: string,
  files: Record<string, string | Record<string, unknown>>,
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

describe("Doctor diagnostic framework", () => {
  test("enriches evaluator findings with repair guidance", async () => {
    const root = await mkdtemp(resolve(tmpdir(), "doctor-diagnostic-"));
    try {
      const diagnosed = await diagnoseRepository(root);
      const missingEntrypoint = diagnosed.diagnostics.find(
        (item) => item.code === "CORE-001" && item.path === "AGENTS.md",
      );

      expect(diagnosed.ok).toBe(false);
      expect(missingEntrypoint?.repair.length).toBeGreaterThan(0);
      expect(missingEntrypoint?.documentation.length).toBeGreaterThan(0);
      expect(missingEntrypoint?.aiFixable).toBe(true);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  test("includes enriched workspace evaluator findings", async () => {
    const root = await mkdtemp(resolve(tmpdir(), "doctor-workspace-diagnostic-"));
    try {
      await writeFile(
        resolve(root, "package.json"),
        `${JSON.stringify({
          name: "governance-root",
          private: false,
          workspaces: ["apps/*", "contexts/*", "contracts/*", "packages/*"],
        })}\n`,
      );
      const diagnosed = await diagnoseRepository(root);
      const workspace = diagnosed.diagnostics.find((item) => item.code === "WORKSPACE-001");

      expect(workspace?.title).toBe("Root Bun workspace coordination is invalid");
      expect(workspace?.documentation).toContain(
        ".agents/skills/exdh-core/references/bun-typescript-profile.md",
      );
      expect(workspace?.aiFixable).toBe(true);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  test("registers repair metadata for every current rule family", () => {
    expect(registeredDoctorRuleCodes()).toContain("CORE-001");
    expect(registeredDoctorRuleCodes()).toContain("CORE-007");
    expect(registeredDoctorRuleCodes()).toContain("DOC-006");
    expect(registeredDoctorRuleCodes()).toContain("ENV-001");
    expect(registeredDoctorRuleCodes()).toContain("WORKSPACE-001");
    expect(registeredDoctorRuleCodes()).toContain("WORKSPACE-005");
    expect(registeredDoctorRuleCodes()).toContain("GATE-003");
    expect(registeredDoctorRuleCodes()).toContain("RECORD-001");
    expect(doctorRule("UNKNOWN-999").aiFixable).toBe(false);
    for (const code of registeredDoctorRuleCodes()) {
      expect(doctorRule(code).documentation.some((path) => path.includes("docs/"))).toBe(false);
    }
  });

  test("emits stable AI-readable JSON", () => {
    const parsed = JSON.parse(formatDoctorJson(report)) as DoctorReport;
    expect(parsed).toEqual(report);
    expect(parsed.diagnostics[0]?.repair).toBe("repair guidance");
    expect(parsed.schemaVersion).toBe(2);
    expect(parsed.projectMap).toEqual({ components: [] });
    expect(parsed.decisionRecords).toEqual({ path: ".exdh/decisions", records: [] });
  });

  test("emits repair and rule context in text output", () => {
    const output = formatDoctorText(report);
    expect(output).toContain("DOC-006 ERROR contexts/tasks/domain/model.md");
    expect(output).toContain("rule: explanation");
    expect(output).toContain("repair: repair guidance");
    expect(output).toContain("ai-fixable: yes");
  });

  test("turns a missing Doctor toolchain module into stable ENV-001 diagnostics", async () => {
    const problem = await checkDoctorEnvironment(async () => {
      throw new Error("raw module resolution failure");
    });

    expect(problem).toEqual({
      path: "node_modules/typescript",
      message:
        "the required Doctor toolchain module typescript/unstable/ast is unavailable; restore the locked root dependencies before running Doctor",
    });
    if (problem === undefined) {
      throw new Error("expected the unavailable toolchain to produce a Doctor problem");
    }
    const diagnosed = environmentDoctorReport(problem);
    expect(diagnosed.ok).toBe(false);
    expect(diagnosed.summary).toEqual({ errors: 1, warnings: 0, plannedChecks: 0 });
    expect(diagnosed.diagnostics[0]).toMatchObject({
      code: "ENV-001",
      severity: "error",
      path: "node_modules/typescript",
      aiFixable: false,
    });
  });

  test("Doctor entrypoint remains structured without installed dependencies", async () => {
    const root = await mkdtemp(resolve(tmpdir(), "doctor-missing-toolchain-"));
    try {
      const sourceFiles = [
        "cli.ts",
        "internal/environment.ts",
        "internal/reporters.ts",
        "internal/rules.ts",
        "internal/types.ts",
      ];
      for (const sourceFile of sourceFiles) {
        const destination = resolve(root, ".exdh/doctor", sourceFile);
        await mkdir(dirname(destination), { recursive: true });
        await copyFile(resolve(import.meta.dir, "..", sourceFile), destination);
      }

      const jsonProcess = Bun.spawn(
        [process.execPath, "run", resolve(root, ".exdh/doctor/cli.ts"), "--json"],
        {
          cwd: root,
          stdout: "pipe",
          stderr: "pipe",
        },
      );
      const [jsonExitCode, stdout, stderr] = await Promise.all([
        jsonProcess.exited,
        new Response(jsonProcess.stdout).text(),
        new Response(jsonProcess.stderr).text(),
      ]);
      const parsed = JSON.parse(stdout) as DoctorReport;
      expect(jsonExitCode).toBe(1);
      expect(stderr).toBe("");
      expect(parsed.schemaVersion).toBe(2);
      expect(parsed.diagnostics).toHaveLength(1);
      expect(parsed.diagnostics[0]?.code).toBe("ENV-001");
      expect(stdout).not.toContain("Cannot find module");

      const explainProcess = Bun.spawn(
        [process.execPath, "run", resolve(root, ".exdh/doctor/cli.ts"), "--explain", "ENV-001"],
        {
          cwd: root,
          stdout: "pipe",
          stderr: "pipe",
        },
      );
      const [explainExitCode, explainOutput, explainError] = await Promise.all([
        explainProcess.exited,
        new Response(explainProcess.stdout).text(),
        new Response(explainProcess.stderr).text(),
      ]);
      expect(explainExitCode).toBe(0);
      expect(explainError).toBe("");
      expect(explainOutput).toContain("ENV-001 Doctor toolchain dependency is unavailable");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  test("Doctor entrypoint finds its repository from import.meta.url, not process cwd", async () => {
    const foreignCwd = await mkdtemp(resolve(tmpdir(), "doctor-foreign-cwd-"));
    const repositoryRoot = resolve(import.meta.dir, "../../..");
    try {
      const child = Bun.spawn(
        [process.execPath, "run", resolve(repositoryRoot, ".exdh/doctor/cli.ts"), "--map"],
        {
          cwd: foreignCwd,
          stdout: "pipe",
          stderr: "pipe",
        },
      );
      const [exitCode, stdout, stderr] = await Promise.all([
        child.exited,
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
      ]);

      expect(exitCode, stderr).toBe(0);
      expect(stdout).toContain("Project map");
      expect(stderr).toBe("");
    } finally {
      await rm(foreignCwd, { recursive: true, force: true });
    }
  });

  test("flushes a large failing JSON report before exiting", async () => {
    const root = await mkdtemp(resolve(tmpdir(), "doctor-large-json-"));
    try {
      const sourceRoot = resolve(import.meta.dir, "../../..");
      const oversizedUnknownKey = `unknown-${"x".repeat(1_100_000)}`;
      await cp(resolve(sourceRoot, ".exdh/doctor"), resolve(root, ".exdh/doctor"), {
        recursive: true,
      });
      await rm(resolve(root, ".exdh/doctor/self-test"), { recursive: true, force: true });
      await symlink(resolve(sourceRoot, "node_modules"), resolve(root, "node_modules"), "dir");
      await writeFixture(root, {
        ".gitignore": "node_modules\n",
        "AGENTS.md": "# Agent entrypoint\n",
        "README.md": "# Fixture\n",
        "ExDH.json": {
          schemaVersion: 3,
          domain: { language: "en" },
          [oversizedUnknownKey]: true,
        },
        "bun.lock": "",
        "package.json": {
          name: "doctor-large-json-fixture",
          private: true,
          workspaces: ["apps/*", "contexts/*", "contracts/*", "packages/*"],
        },
      });
      for (const skill of ["core", "feature", "doctor", "evolve"]) {
        await writeFixture(root, {
          [`.agents/skills/exdh-${skill}/SKILL.md`]: `# ExDH ${skill}\n`,
          [`.agents/skills/exdh-${skill}/agents/openai.yaml`]: "interface: {}\n",
        });
      }
      const child = Bun.spawn(
        [process.execPath, "run", resolve(root, ".exdh/doctor/cli.ts"), "--json"],
        { cwd: root, stdout: "pipe", stderr: "pipe" },
      );
      const [exitCode, stdout, stderr] = await Promise.all([
        child.exited,
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
      ]);

      expect(exitCode).toBe(1);
      expect(stderr).toBe("");
      expect(stdout.length).toBeGreaterThan(1_000_000);
      const parsed = JSON.parse(stdout) as DoctorReport;
      expect(parsed.ok).toBe(false);
      expect(parsed.diagnostics.filter((item) => item.code === "CORE-007")).toHaveLength(1);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  }, 30_000);

  test("discovers a stable project map from ownership roots and manifests", async () => {
    const root = await mkdtemp(resolve(tmpdir(), "doctor-project-map-"));
    try {
      await writeFixture(root, {
        "apps/web/package.json": {
          name: "@fixture/web",
          exports: { ".": "./src/index.ts" },
          dependencies: { "@fixture/tasks": "workspace:*" },
          devDependencies: { typescript: "7.0.2" },
          scripts: { check: "bun test" },
        },
        "apps/web/checks.json": { schemaVersion: 1, checks: [] },
        "contexts/tasks/domain/model.md": "# Tasks\n",
        "contexts/tasks/package.json": {
          name: "@fixture/tasks",
          exports: { ".": "./src/index.ts", "./testing": "./src/testing.ts" },
          scripts: { check: "bun run typecheck" },
        },
        "contracts/todo-api/package.json": {
          name: "@fixture/todo-api",
          exports: {},
        },
        "packages/clock/package.json": "{not json}\n",
      });

      const projectMap = await buildProjectMap(root);
      expect(projectMap.components.map((item) => [item.kind, item.path])).toEqual([
        ["app", "apps/web"],
        ["context", "contexts/tasks"],
        ["contract", "contracts/todo-api"],
        ["technical-package", "packages/clock"],
      ]);
      const app = projectMap.components[0];
      expect(app?.package.name).toBe("@fixture/web");
      expect(app?.package.exports).toEqual([{ subpath: ".", targets: ["./src/index.ts"] }]);
      expect(app?.package.dependencies).toEqual([
        { field: "dependencies", name: "@fixture/tasks", version: "workspace:*" },
        { field: "devDependencies", name: "typescript", version: "7.0.2" },
      ]);
      expect(app?.checkSources).toEqual([
        "apps/web/package.json#scripts.check",
        "apps/web/checks.json",
      ]);
      expect(projectMap.components[1]?.domainModel).toBe("contexts/tasks/domain/model.md");
      expect(projectMap.components[3]?.package.status).toBe("invalid");
      expect(formatProjectMap(projectMap)).toContain("CONTEXT contexts/tasks");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  test("treats a missing decision root as empty and loads valid historical records", async () => {
    const root = await mkdtemp(resolve(tmpdir(), "doctor-decision-records-"));
    try {
      expect(await loadDecisionRecords(root)).toEqual({
        inventory: { path: ".exdh/decisions", records: [] },
        problems: [],
      });
      await writeFixture(root, {
        "contexts/tasks/domain/model.md": "# Tasks\n",
        ".exdh/decisions/task-boundary.json": {
          schemaVersion: 2,
          kind: "DecisionRecord",
          id: "task-boundary",
          title: "Keep task behavior in one context",
          createdAt: "2026-07-14",
          authority: "historical",
          category: "boundary",
          status: "accepted",
          scope: ["contexts/tasks"],
          decision: "Tasks remain one bounded context.",
          rationale: ["The language and lifecycle are shared."],
          currentDomainRefs: ["contexts/tasks/domain/model.md"],
          evidence: [
            {
              kind: "command",
              ref: "bun doctor --map",
              status: "pass",
              detail: "The project map shows one Tasks context.",
            },
          ],
          consequences: [],
          supersedes: [],
          confirmation: { status: "confirmed", evidence: "User approved the boundary." },
        },
      });

      const loaded = await loadDecisionRecords(root);
      expect(loaded.problems).toEqual([]);
      expect(loaded.inventory.records).toHaveLength(1);
      expect(loaded.inventory.records[0]?.authority).toBe("historical");
      expect(formatDecisionRecords(loaded.inventory)).toContain("ACCEPTED task-boundary");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  test("rejects ambiguous decision records and stale Domain references", async () => {
    const root = await mkdtemp(resolve(tmpdir(), "doctor-invalid-decision-records-"));
    try {
      await writeFixture(root, {
        ".exdh/decisions/invalid.json": {
          schemaVersion: 2,
          kind: "DecisionRecord",
          id: "invalid",
          title: "Invalid record",
          createdAt: "2026-07-14",
          authority: "historical",
          category: "boundary",
          status: "accepted",
          scope: ["contexts/tasks"],
          decision: "A decision.",
          rationale: ["A reason."],
          currentDomainRefs: ["contexts/tasks/domain/missing.md"],
          evidence: [],
          consequences: [],
          supersedes: [],
          confirmation: { status: "confirmed" },
          unsupported: true,
        },
        ".exdh/decisions/duplicate.json":
          '{"schemaVersion":2,"schemaVersion":2,"kind":"DecisionRecord","id":"duplicate"}\n',
        ".exdh/decisions/stale.json": {
          schemaVersion: 2,
          kind: "DecisionRecord",
          id: "stale",
          title: "Stale record",
          createdAt: "2026-07-14",
          authority: "historical",
          category: "boundary",
          status: "accepted",
          scope: [],
          decision: "A decision.",
          rationale: [],
          currentDomainRefs: ["contexts/tasks/domain/missing.md"],
          evidence: [],
          consequences: [],
          supersedes: [],
          confirmation: { status: "confirmed" },
        },
        ".exdh/decisions/unconfirmed.json": {
          schemaVersion: 2,
          kind: "DecisionRecord",
          id: "unconfirmed",
          title: "Unconfirmed record",
          createdAt: "2026-07-14",
          authority: "historical",
          category: "architecture",
          status: "deferred",
          scope: [],
          decision: "A candidate decision.",
          rationale: [],
          currentDomainRefs: [],
          evidence: [],
          consequences: [],
          supersedes: [],
          confirmation: { status: "required" },
        },
        ".exdh/decisions/cycle-a.json": {
          schemaVersion: 2,
          kind: "DecisionRecord",
          id: "cycle-a",
          title: "Cycle A",
          createdAt: "2026-07-14",
          authority: "historical",
          category: "architecture",
          status: "accepted",
          scope: [],
          decision: "Cycle A.",
          rationale: [],
          currentDomainRefs: [],
          evidence: [],
          consequences: [],
          supersedes: ["cycle-b"],
          confirmation: { status: "confirmed" },
        },
        ".exdh/decisions/cycle-b.json": {
          schemaVersion: 2,
          kind: "DecisionRecord",
          id: "cycle-b",
          title: "Cycle B",
          createdAt: "2026-07-14",
          authority: "historical",
          category: "architecture",
          status: "accepted",
          scope: [],
          decision: "Cycle B.",
          rationale: [],
          currentDomainRefs: [],
          evidence: [],
          consequences: [],
          supersedes: ["cycle-a"],
          confirmation: { status: "confirmed" },
        },
      });

      const loaded = await loadDecisionRecords(root);
      expect(loaded.problems.some((problem) => problem.path.endsWith(".unsupported"))).toBe(true);
      expect(
        loaded.problems.some((problem) => problem.message.includes("duplicate object key")),
      ).toBe(true);
      expect(
        loaded.problems.some((problem) =>
          problem.message.includes("referenced Domain file does not exist"),
        ),
      ).toBe(true);
      expect(
        loaded.problems.some((problem) =>
          problem.message.includes("requires confirmed human review"),
        ),
      ).toBe(true);
      expect(loaded.problems.some((problem) => problem.message.includes("supersession"))).toBe(
        true,
      );
      expect(loaded.inventory.records).toEqual([]);
      const diagnosed = await diagnoseRepository(root);
      expect(diagnosed.schemaVersion).toBe(2);
      expect(diagnosed.diagnostics.some((diagnostic) => diagnostic.code === "RECORD-001")).toBe(
        true,
      );
      expect(diagnosed.decisionRecords.records).toEqual([]);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  test("renders registered rules without depending on removed docs", () => {
    const output = formatDoctorRule(doctorRule("DOC-006"));
    expect(output).toContain("contexts/<context>/domain/model.md");
    expect(output).not.toContain("docs/");
  });
});
