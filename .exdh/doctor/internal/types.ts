import type { PlannedCheck } from "./component-checks.ts";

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

export interface DoctorEnvironmentProblem {
  path: string;
  message: string;
}

export interface DoctorCheckPlanEntry {
  id: string;
  status: PlannedCheck["status"];
  cwd: string;
  argv: string[];
  reason?: string;
}

export type ProjectComponentKind = "app" | "context" | "contract" | "technical-package";

export interface ProjectDependency {
  field: "dependencies" | "devDependencies" | "optionalDependencies" | "peerDependencies";
  name: string;
  version: string;
}

export interface ProjectExport {
  subpath: string;
  targets: string[];
}

export interface ProjectPackageManifest {
  path: string;
  status: "absent" | "invalid" | "valid";
  name?: string;
  exports: ProjectExport[];
  dependencies: ProjectDependency[];
  checkScript?: string;
}

export interface ProjectComponent {
  kind: ProjectComponentKind;
  name: string;
  path: string;
  package: ProjectPackageManifest;
  checkSources: string[];
  domainModel?: string;
}

export interface DoctorProjectMap {
  components: ProjectComponent[];
}

export type DecisionCategory = "architecture" | "boundary" | "compatibility" | "migration";
export type DecisionStatus = "accepted" | "deferred" | "rejected";
export type EvidenceStatus = "pass" | "fail" | "blocked" | "skip" | "not-run";

export interface EvidenceRef {
  kind: "command" | "path" | "runtime" | "review";
  ref: string;
  status: EvidenceStatus;
  detail: string;
}

export interface Confirmation {
  status: "required" | "confirmed";
  evidence?: string;
}

export interface DecisionRecord {
  schemaVersion: 2;
  kind: "DecisionRecord";
  id: string;
  title: string;
  createdAt: string;
  authority: "historical";
  category: DecisionCategory;
  status: DecisionStatus;
  scope: string[];
  decision: string;
  rationale: string[];
  currentDomainRefs: string[];
  evidence: EvidenceRef[];
  consequences: string[];
  supersedes: string[];
  confirmation: Confirmation;
}

export interface DoctorDecisionRecords {
  path: ".exdh/decisions";
  records: DecisionRecord[];
}

export interface DoctorReport {
  schemaVersion: 2;
  command: "doctor";
  ok: boolean;
  summary: {
    errors: number;
    warnings: number;
    plannedChecks: number;
  };
  diagnostics: DoctorDiagnostic[];
  checks: DoctorCheckPlanEntry[];
  projectMap: DoctorProjectMap;
  decisionRecords: DoctorDecisionRecords;
}
