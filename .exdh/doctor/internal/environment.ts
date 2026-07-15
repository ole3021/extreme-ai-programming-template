import { doctorRule } from "./rules.ts";
import type { DoctorEnvironmentProblem, DoctorReport } from "./types.ts";

export const DOCTOR_TOOLCHAIN_MODULE = "typescript/unstable/ast";

export type DoctorModuleLoader = (specifier: string) => Promise<unknown>;

const loadModule: DoctorModuleLoader = (specifier) => import(specifier);

export function unavailableDoctorToolchain(): DoctorEnvironmentProblem {
  return {
    path: "node_modules/typescript",
    message:
      "the required Doctor toolchain module typescript/unstable/ast is unavailable; restore the locked root dependencies before running Doctor",
  };
}

export async function checkDoctorEnvironment(
  loader: DoctorModuleLoader = loadModule,
): Promise<DoctorEnvironmentProblem | undefined> {
  try {
    await loader(DOCTOR_TOOLCHAIN_MODULE);
    return undefined;
  } catch {
    return unavailableDoctorToolchain();
  }
}

export function isDoctorToolchainLoadError(error: unknown): boolean {
  const message = String(error).toLowerCase();
  return (
    message.includes(DOCTOR_TOOLCHAIN_MODULE) ||
    (message.includes("typescript") &&
      ["cannot find", "could not resolve", "module not found"].some((fragment) =>
        message.includes(fragment),
      ))
  );
}

export function environmentDoctorReport(problem: DoctorEnvironmentProblem): DoctorReport {
  const rule = doctorRule("ENV-001");
  return {
    schemaVersion: 2,
    command: "doctor",
    ok: false,
    summary: {
      errors: 1,
      warnings: 0,
      plannedChecks: 0,
    },
    diagnostics: [
      {
        ...rule,
        severity: "error",
        path: problem.path,
        message: problem.message,
      },
    ],
    checks: [],
    projectMap: { components: [] },
    decisionRecords: { path: ".exdh/decisions", records: [] },
  };
}
