import { describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { diagnoseRepository } from "./doctor/diagnose.ts";
import { formatDoctorJson, formatDoctorText } from "./doctor/reporters.ts";
import { doctorRule, registeredDoctorRuleCodes } from "./doctor/rules.ts";
import type { DoctorReport } from "./doctor/types.ts";

const report: DoctorReport = {
  schemaVersion: 1,
  command: "doctor",
  ok: false,
  summary: { errors: 1, warnings: 0, plannedChecks: 0 },
  diagnostics: [
    {
      code: "DOC-003",
      severity: "error",
      path: "docs/apps/runtime.md",
      message: "missing check source link",
      title: "Component document does not expose all active check sources",
      explanation: "explanation",
      repair: "repair guidance",
      documentation: ["docs/component-checks.md"],
      aiFixable: true,
    },
  ],
  checks: [],
};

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
        "docs/technology.md#bun-workspace-and-public-surfaces",
      );
      expect(workspace?.aiFixable).toBe(true);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  test("registers repair metadata for every current rule family", () => {
    expect(registeredDoctorRuleCodes()).toContain("CORE-001");
    expect(registeredDoctorRuleCodes()).toContain("MAP-001");
    expect(registeredDoctorRuleCodes()).toContain("DOC-003");
    expect(registeredDoctorRuleCodes()).toContain("WORKSPACE-001");
    expect(registeredDoctorRuleCodes()).toContain("WORKSPACE-005");
    expect(registeredDoctorRuleCodes()).toContain("GATE-003");
    expect(doctorRule("UNKNOWN-999").aiFixable).toBe(false);
  });

  test("emits stable AI-readable JSON", () => {
    const parsed = JSON.parse(formatDoctorJson(report)) as DoctorReport;
    expect(parsed).toEqual(report);
    expect(parsed.diagnostics[0]?.repair).toBe("repair guidance");
    expect(parsed.diagnostics[0]?.documentation).toEqual(["docs/component-checks.md"]);
  });

  test("emits repair and rule context in text output", () => {
    const output = formatDoctorText(report);
    expect(output).toContain("DOC-003 ERROR docs/apps/runtime.md");
    expect(output).toContain("rule: explanation");
    expect(output).toContain("repair: repair guidance");
    expect(output).toContain("ai-fixable: yes");
  });
});
