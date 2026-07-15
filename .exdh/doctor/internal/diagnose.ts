import { relative, resolve, sep } from "node:path";
import { checkRepository, type Violation } from "./check-structure.ts";
import { loadComponentChecks, type PlannedCheck, planComponentChecks } from "./component-checks.ts";
import { loadDecisionRecords } from "./decision-records.ts";
import { buildProjectMap } from "./project-map.ts";
import { doctorRule } from "./rules.ts";
import type {
  DoctorCheckPlanEntry,
  DoctorDiagnostic,
  DoctorReport,
  DoctorSeverity,
} from "./types.ts";
import { checkWorkspaceRules } from "./workspace.ts";

function displayPath(repositoryRoot: string, path: string): string {
  const displayed = relative(resolve(repositoryRoot), path);
  return displayed.length === 0 ? "." : displayed.split(sep).join("/");
}

function diagnostic(
  code: string,
  severity: DoctorSeverity,
  path: string,
  message: string,
): DoctorDiagnostic {
  const rule = doctorRule(code);
  return {
    code,
    severity,
    path,
    message,
    title: rule.title,
    explanation: rule.explanation,
    repair: rule.repair,
    documentation: rule.documentation,
    aiFixable: rule.aiFixable,
  };
}

function fromViolation(violation: Violation): DoctorDiagnostic {
  return diagnostic(violation.rule, "error", violation.path, violation.message);
}

function planEntry(repositoryRoot: string, planned: PlannedCheck): DoctorCheckPlanEntry {
  return {
    id: planned.qualifiedId,
    status: planned.status,
    cwd: displayPath(repositoryRoot, planned.cwd),
    argv: [...planned.check.argv],
    ...(planned.reason === undefined ? {} : { reason: planned.reason }),
  };
}

function planDiagnostic(planned: PlannedCheck): DoctorDiagnostic | undefined {
  if (planned.status === "blocked") {
    return diagnostic(
      "GATE-002",
      "error",
      planned.component.relativeRoot,
      `${planned.qualifiedId}: ${planned.reason ?? "preflight blocked"}`,
    );
  }
  if (planned.status === "skip") {
    return diagnostic(
      "GATE-003",
      "warning",
      planned.component.relativeRoot,
      `${planned.qualifiedId}: ${planned.reason ?? "not applicable"}`,
    );
  }
  return undefined;
}

export async function diagnoseRepository(repositoryRoot: string): Promise<DoctorReport> {
  const absoluteRoot = resolve(repositoryRoot);
  const [repositoryViolations, workspaceViolations, projectMap, decisionRecordResult] =
    await Promise.all([
      checkRepository(absoluteRoot),
      checkWorkspaceRules(absoluteRoot),
      buildProjectMap(absoluteRoot),
      loadDecisionRecords(absoluteRoot),
    ]);
  const violations = [...repositoryViolations, ...workspaceViolations];
  const diagnostics = violations.map(fromViolation);
  diagnostics.push(
    ...decisionRecordResult.problems.map((problem) =>
      diagnostic("RECORD-001", "error", problem.path, problem.message),
    ),
  );
  let plan: PlannedCheck[] = [];

  if (!violations.some((violation) => violation.rule === "GATE-001")) {
    const loaded = await loadComponentChecks(absoluteRoot);
    if (loaded.problems.length === 0) {
      plan = await planComponentChecks(absoluteRoot, loaded.components);
      for (const planned of plan) {
        const issue = planDiagnostic(planned);
        if (issue !== undefined) {
          diagnostics.push(issue);
        }
      }
    }
  }

  diagnostics.sort(
    (left, right) =>
      left.code.localeCompare(right.code) ||
      left.path.localeCompare(right.path) ||
      left.message.localeCompare(right.message),
  );
  const errors = diagnostics.filter((item) => item.severity === "error").length;
  const warnings = diagnostics.length - errors;

  return {
    schemaVersion: 2,
    command: "doctor",
    ok: errors === 0,
    summary: {
      errors,
      warnings,
      plannedChecks: plan.length,
    },
    diagnostics,
    checks: plan.map((planned) => planEntry(absoluteRoot, planned)),
    projectMap,
    decisionRecords: decisionRecordResult.inventory,
  };
}
