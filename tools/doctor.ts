import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runChecks } from "./check.ts";
import { diagnoseRepository } from "./doctor/diagnose.ts";
import { formatDoctorJson, formatDoctorText } from "./doctor/reporters.ts";

const defaultRepositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function usage(): string {
  return [
    "Usage: bun doctor [--list | --dry-run | --json]",
    "",
    "  --list     List the normalized component checks.",
    "  --dry-run  Diagnose and preflight without executing component checks.",
    "  --json     Emit a read-only AI-oriented diagnostic report as JSON.",
  ].join("\n");
}

function validArguments(arguments_: string[]): boolean {
  return (
    arguments_.length === 0 ||
    (arguments_.length === 1 &&
      ["--dry-run", "--help", "--json", "--list"].includes(arguments_[0] ?? ""))
  );
}

export async function runDoctor(repositoryRoot: string, arguments_: string[]): Promise<number> {
  if (!validArguments(arguments_)) {
    console.error(usage());
    return 2;
  }
  if (arguments_[0] === "--help") {
    console.log(usage());
    return 0;
  }

  const report = await diagnoseRepository(repositoryRoot);
  if (arguments_[0] === "--json") {
    process.stdout.write(formatDoctorJson(report));
    return report.ok ? 0 : 1;
  }
  if (!report.ok) {
    console.error(formatDoctorText(report));
    return 1;
  }

  const exitCode = await runChecks(repositoryRoot, arguments_);
  if (exitCode !== 0 || arguments_.length > 0) {
    return exitCode;
  }

  const finalReport = await diagnoseRepository(repositoryRoot);
  if (!finalReport.ok) {
    console.error(formatDoctorText(finalReport));
    return 1;
  }
  return 0;
}

if (import.meta.main) {
  const exitCode = await runDoctor(defaultRepositoryRoot, process.argv.slice(2));
  if (exitCode !== 0) {
    process.exit(exitCode);
  }
}
