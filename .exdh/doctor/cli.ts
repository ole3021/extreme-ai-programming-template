import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  checkDoctorEnvironment,
  environmentDoctorReport,
  isDoctorToolchainLoadError,
  unavailableDoctorToolchain,
} from "./internal/environment.ts";
import {
  formatDecisionRecords,
  formatDoctorJson,
  formatDoctorRule,
  formatDoctorText,
  formatProjectMap,
} from "./internal/reporters.ts";
import { doctorRule, registeredDoctorRuleCodes } from "./internal/rules.ts";
import type { DoctorReport } from "./internal/types.ts";

const defaultRepositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

function usage(): string {
  return [
    "Usage: bun doctor [--list | --dry-run | --json | --map | --records]",
    "       bun doctor --explain <RULE_CODE>",
    "",
    "  --list     List the normalized component checks.",
    "  --dry-run  Diagnose and preflight without executing component checks.",
    "  --json     Emit a read-only AI-oriented diagnostic report as JSON.",
    "  --map      Render the dynamically discovered project map.",
    "  --records  Validate and render .exdh/decisions/*.json.",
    "  --explain  Explain one registered Doctor rule code.",
  ].join("\n");
}

function validArguments(arguments_: string[]): boolean {
  return (
    arguments_.length === 0 ||
    (arguments_.length === 1 &&
      ["--dry-run", "--help", "--json", "--list", "--map", "--records"].includes(
        arguments_[0] ?? "",
      )) ||
    (arguments_.length === 2 && arguments_[0] === "--explain")
  );
}

async function diagnoseWithEnvironment(repositoryRoot: string): Promise<DoctorReport> {
  const environmentProblem = await checkDoctorEnvironment();
  if (environmentProblem !== undefined) {
    return environmentDoctorReport(environmentProblem);
  }

  try {
    const { diagnoseRepository } = await import("./internal/diagnose.ts");
    return await diagnoseRepository(repositoryRoot);
  } catch (error) {
    if (isDoctorToolchainLoadError(error)) {
      return environmentDoctorReport(unavailableDoctorToolchain());
    }
    throw error;
  }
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
  if (arguments_[0] === "--explain") {
    const code = arguments_[1] ?? "";
    if (!registeredDoctorRuleCodes().includes(code)) {
      console.error(`Unknown Doctor rule code: ${code}`);
      return 1;
    }
    process.stdout.write(formatDoctorRule(doctorRule(code)));
    return 0;
  }

  const report = await diagnoseWithEnvironment(repositoryRoot);
  if (arguments_[0] === "--json") {
    process.stdout.write(formatDoctorJson(report));
    return report.ok ? 0 : 1;
  }
  if (arguments_[0] === "--map") {
    process.stdout.write(formatProjectMap(report.projectMap));
    if (!report.ok) {
      console.error(formatDoctorText(report));
      return 1;
    }
    return 0;
  }
  if (arguments_[0] === "--records") {
    process.stdout.write(formatDecisionRecords(report.decisionRecords));
    if (!report.ok) {
      console.error(formatDoctorText(report));
      return 1;
    }
    return 0;
  }
  if (!report.ok) {
    console.error(formatDoctorText(report));
    return 1;
  }

  let exitCode: number;
  try {
    const { runChecks } = await import("./internal/check.ts");
    exitCode = await runChecks(repositoryRoot, arguments_);
  } catch (error) {
    if (!isDoctorToolchainLoadError(error)) {
      throw error;
    }
    console.error(formatDoctorText(environmentDoctorReport(unavailableDoctorToolchain())));
    return 1;
  }
  if (exitCode !== 0 || arguments_.length > 0) {
    return exitCode;
  }

  const finalReport = await diagnoseWithEnvironment(repositoryRoot);
  if (!finalReport.ok) {
    console.error(formatDoctorText(finalReport));
    return 1;
  }
  return 0;
}

if (import.meta.main) {
  const exitCode = await runDoctor(defaultRepositoryRoot, process.argv.slice(2));
  process.exitCode = exitCode;
}
