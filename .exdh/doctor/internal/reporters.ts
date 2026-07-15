import type {
  DoctorDecisionRecords,
  DoctorDiagnostic,
  DoctorProjectMap,
  DoctorReport,
  DoctorRule,
  ProjectComponent,
} from "./types.ts";

function diagnosticText(diagnostic: DoctorDiagnostic): string {
  const lines = [
    `${diagnostic.code} ${diagnostic.severity.toUpperCase()} ${diagnostic.path}`,
    `  problem: ${diagnostic.message}`,
    `  rule: ${diagnostic.explanation}`,
    `  repair: ${diagnostic.repair}`,
    `  references: ${diagnostic.documentation.join(", ")}`,
    `  ai-fixable: ${diagnostic.aiFixable ? "yes" : "review required"}`,
  ];
  return lines.join("\n");
}

export function formatDoctorText(report: DoctorReport): string {
  const lines = report.diagnostics.map(diagnosticText);
  lines.push(
    `Doctor summary: ${report.summary.errors} error(s), ${report.summary.warnings} warning(s), ${report.summary.plannedChecks} planned component check(s).`,
  );
  return lines.join("\n\n");
}

export function formatDoctorJson(report: DoctorReport): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}

function componentText(component: ProjectComponent): string {
  const packageName = component.package.name ?? component.package.status;
  const exports_ =
    component.package.exports.length > 0
      ? component.package.exports
          .map((entry) => `${entry.subpath} -> ${entry.targets.join(" | ") || "unavailable"}`)
          .join(", ")
      : "none";
  const checks = component.checkSources.length > 0 ? component.checkSources.join(", ") : "none";
  const lines = [
    `${component.kind.toUpperCase()} ${component.path}`,
    `  package: ${packageName} (${component.package.path})`,
    `  exports: ${exports_}`,
    `  checks: ${checks}`,
  ];
  if (component.package.dependencies.length > 0) {
    lines.push(
      `  dependencies: ${component.package.dependencies
        .map((dependency) => `${dependency.name}@${dependency.version} [${dependency.field}]`)
        .join(", ")}`,
    );
  } else {
    lines.push("  dependencies: none");
  }
  if (component.kind === "context") {
    lines.push(`  domain-model: ${component.domainModel ?? "missing"}`);
  }
  return lines.join("\n");
}

export function formatProjectMap(projectMap: DoctorProjectMap): string {
  if (projectMap.components.length === 0) {
    return "Project map\n\nNo product components discovered.\n";
  }
  const lines = [
    "Project map",
    "",
    ...projectMap.components.flatMap((component) => [componentText(component), ""]),
  ];
  const counts = new Map<string, number>();
  for (const component of projectMap.components) {
    counts.set(component.kind, (counts.get(component.kind) ?? 0) + 1);
  }
  lines.push(
    "",
    `Project map summary: ${projectMap.components.length} component(s); ${[...counts.entries()]
      .map(([kind, count]) => `${kind}=${count}`)
      .join(", ")}.`,
  );
  return `${lines.join("\n")}\n`;
}

export function formatDecisionRecords(inventory: DoctorDecisionRecords): string {
  const lines = [`Decision records (${inventory.path})`, ""];
  if (inventory.records.length === 0) {
    lines.push("No decision records found.");
    return `${lines.join("\n")}\n`;
  }
  for (const record of inventory.records) {
    lines.push(
      `${record.status.toUpperCase()} ${record.id} [${record.category}] ${record.title}`,
      `  created: ${record.createdAt}`,
      `  authority: ${record.authority}`,
      `  scope: ${record.scope.join(", ")}`,
      `  decision: ${record.decision}`,
      `  rationale: ${record.rationale.join(" | ")}`,
      `  domain-refs: ${record.currentDomainRefs.join(", ") || "none"}`,
      `  evidence: ${
        record.evidence
          .map(
            (evidence) =>
              `${evidence.status}:${evidence.kind}:${evidence.ref} (${evidence.detail})`,
          )
          .join(" | ") || "none"
      }`,
      `  consequences: ${record.consequences.join(" | ") || "none"}`,
      `  supersedes: ${record.supersedes.join(", ") || "none"}`,
      `  confirmation: ${record.confirmation.status}${
        record.confirmation.evidence === undefined ? "" : ` (${record.confirmation.evidence})`
      }`,
      "",
    );
  }
  lines.push(`Decision record summary: ${inventory.records.length} validated record(s).`);
  return `${lines.join("\n")}\n`;
}

export function formatDoctorRule(rule: DoctorRule): string {
  return [
    `${rule.code} ${rule.title}`,
    `  rule: ${rule.explanation}`,
    `  repair: ${rule.repair}`,
    `  references: ${rule.documentation.join(", ")}`,
    `  ai-fixable: ${rule.aiFixable ? "yes" : "review required"}`,
    "",
  ].join("\n");
}
