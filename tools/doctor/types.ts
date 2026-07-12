import type { PlannedCheck } from "../component-checks.ts";

export type DoctorSeverity = "error" | "warning";

export interface DoctorRule {
  code: string;
  title: string;
  explanation: string;
  repair: string;
  documentation: string[];
  aiFixable: boolean;
}

export interface DoctorDiagnostic {
  code: string;
  severity: DoctorSeverity;
  path: string;
  message: string;
  title: string;
  explanation: string;
  repair: string;
  documentation: string[];
  aiFixable: boolean;
}

export interface DoctorCheckPlanEntry {
  id: string;
  status: PlannedCheck["status"];
  cwd: string;
  argv: string[];
  reason?: string;
}

export interface DoctorReport {
  schemaVersion: 1;
  command: "doctor";
  ok: boolean;
  summary: {
    errors: number;
    warnings: number;
    plannedChecks: number;
  };
  diagnostics: DoctorDiagnostic[];
  checks: DoctorCheckPlanEntry[];
}
