import type { DoctorDiagnostic, DoctorReport } from "./types.ts";

function diagnosticText(diagnostic: DoctorDiagnostic): string {
  const lines = [
    `${diagnostic.code} ${diagnostic.severity.toUpperCase()} ${diagnostic.path}`,
    `  problem: ${diagnostic.message}`,
    `  rule: ${diagnostic.explanation}`,
    `  repair: ${diagnostic.repair}`,
    `  docs: ${diagnostic.documentation.join(", ")}`,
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
