import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { checkRepository, formatViolations } from "./check-structure.ts";
import {
  comparePortableText,
  displayArgv,
  displayPath,
  loadComponentChecks,
  type PlannedCheck,
  planComponentChecks,
} from "./component-checks.ts";

type Mode = "run" | "list" | "dry-run";

const defaultRepositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function usage(): string {
  return [
    "Usage: bun run tools/check.ts [--list | --dry-run]",
    "",
    "  --list     Validate and list registered component checks.",
    "  --dry-run  Preflight every component check without executing it.",
  ].join("\n");
}

function parseMode(arguments_: string[]): { mode?: Mode; exitCode?: number } {
  if (arguments_.length === 0) {
    return { mode: "run" };
  }
  if (arguments_.length === 1 && arguments_[0] === "--list") {
    return { mode: "list" };
  }
  if (arguments_.length === 1 && arguments_[0] === "--dry-run") {
    return { mode: "dry-run" };
  }
  if (arguments_.length === 1 && arguments_[0] === "--help") {
    console.log(usage());
    return { exitCode: 0 };
  }

  console.error(usage());
  return { exitCode: 2 };
}

function requirements(check: PlannedCheck["check"]): string {
  const values: string[] = [];
  if (check.requires?.platforms !== undefined) {
    values.push(`platforms=${check.requires.platforms.join(",")}`);
  }
  if (check.requires?.env !== undefined) {
    values.push(`env=${check.requires.env.join(",")}`);
  }
  return values.length === 0 ? "none" : values.join(" ");
}

function printRegistered(
  repositoryRoot: string,
  loaded: Awaited<ReturnType<typeof loadComponentChecks>>["components"],
): void {
  const registered = loaded
    .flatMap((component) =>
      component.manifest.checks.map((check) => ({
        component,
        check,
        qualifiedId: `${component.component.relativeRoot}:${check.id}`,
      })),
    )
    .sort((left, right) => comparePortableText(left.qualifiedId, right.qualifiedId));

  for (const { component, check, qualifiedId } of registered) {
    const cwd = resolve(component.component.root, check.cwd);
    console.log(
      [
        "REGISTERED",
        qualifiedId,
        `cwd=${displayPath(repositoryRoot, cwd)}`,
        `argv=${displayArgv(check.argv)}`,
        `requires=${requirements(check)}`,
      ].join(" "),
    );
  }
  if (registered.length === 0) {
    console.log("No component checks registered.");
  }
}

function printPlan(repositoryRoot: string, plan: PlannedCheck[]): void {
  if (plan.length === 0) {
    console.log("No component checks registered.");
    return;
  }

  for (const planned of plan) {
    const status = planned.status.toUpperCase();
    const details = [
      status,
      planned.qualifiedId,
      `cwd=${displayPath(repositoryRoot, planned.cwd)}`,
      `argv=${displayArgv(planned.check.argv)}`,
    ];
    if (planned.reason !== undefined) {
      details.push(`reason=${JSON.stringify(planned.reason)}`);
    }
    console.log(details.join(" "));
  }
}

async function runRepositoryChecks(repositoryRoot: string): Promise<number> {
  const checks = [
    { id: "typecheck", argv: [process.execPath, "run", "typecheck"] },
    { id: "lint", argv: [process.execPath, "run", "lint"] },
    { id: "tests", argv: [process.execPath, "test", "tools"] },
  ];

  for (const check of checks) {
    console.log(`ROOT RUN ${check.id}`);
    try {
      const child = Bun.spawn(check.argv, {
        cwd: repositoryRoot,
        env: process.env,
        stdin: "inherit",
        stdout: "inherit",
        stderr: "inherit",
      });
      const exitCode = await child.exited;
      if (exitCode !== 0) {
        console.error(`ROOT FAILED ${check.id} exitCode=${exitCode}`);
        return exitCode > 0 ? exitCode : 1;
      }
    } catch (error) {
      console.error(
        `ROOT FAILED ${check.id}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return 1;
    }
  }

  return 0;
}

function planSnapshot(plan: PlannedCheck[]): string {
  // The frozen plan protects configuration sourced from package.json and
  // checks.json. Gate scripts, executables, and their transitive inputs are
  // deliberately outside this configuration fingerprint.
  return JSON.stringify(
    plan.map((planned) => ({
      qualifiedId: planned.qualifiedId,
      component: planned.component.relativeRoot,
      check: planned.check,
      cwd: planned.cwd,
      executable: planned.executable,
      status: planned.status,
      reason: planned.reason,
      sourceFingerprint: planned.sourceFingerprint,
    })),
  );
}

async function runNativeChecks(
  repositoryRoot: string,
  initialPlan: PlannedCheck[],
): Promise<number> {
  const initialSnapshot = planSnapshot(initialPlan);

  for (const initiallyPlanned of initialPlan) {
    const reloaded = await loadComponentChecks(repositoryRoot);
    if (reloaded.problems.length > 0) {
      for (const problem of reloaded.problems) {
        console.error(`GATE-001 ${problem.path}: ${problem.message}`);
      }
      console.error(
        `BLOCKED ${initiallyPlanned.qualifiedId} reason="component gate manifests changed after initial preflight"`,
      );
      return 1;
    }

    const refreshed = await planComponentChecks(repositoryRoot, reloaded.components);
    if (planSnapshot(refreshed) !== initialSnapshot) {
      console.error(
        `BLOCKED ${initiallyPlanned.qualifiedId} reason="component gate plan changed after initial preflight"`,
      );
      return 1;
    }

    const planned = refreshed.find(
      (candidate) => candidate.qualifiedId === initiallyPlanned.qualifiedId,
    );
    if (planned === undefined) {
      console.error(
        `BLOCKED ${initiallyPlanned.qualifiedId} reason="gate disappeared during preflight"`,
      );
      return 1;
    }

    if (planned.status === "skip") {
      console.log(`SKIP ${planned.qualifiedId} reason=${JSON.stringify(planned.reason)}`);
      continue;
    }
    if (planned.status === "blocked") {
      console.error(`BLOCKED ${planned.qualifiedId} reason=${JSON.stringify(planned.reason)}`);
      return 1;
    }

    const executionArgv = [
      planned.executable ?? planned.check.argv[0] ?? "",
      ...planned.check.argv.slice(1),
    ];
    console.log(`RUN ${planned.qualifiedId} argv=${displayArgv(planned.check.argv)}`);
    try {
      const child = Bun.spawn(executionArgv, {
        cwd: planned.cwd,
        env: process.env,
        stdin: "inherit",
        stdout: "inherit",
        stderr: "inherit",
      });
      const exitCode = await child.exited;
      if (exitCode !== 0) {
        console.error(`FAILED ${planned.qualifiedId} exitCode=${exitCode}`);
        return exitCode > 0 ? exitCode : 1;
      }

      const postExecutionLoad = await loadComponentChecks(repositoryRoot);
      if (postExecutionLoad.problems.length > 0) {
        for (const problem of postExecutionLoad.problems) {
          console.error(`GATE-001 ${problem.path}: ${problem.message}`);
        }
        console.error(
          `BLOCKED ${planned.qualifiedId} reason="component gate configuration became invalid during execution"`,
        );
        return 1;
      }
      const postExecutionPlan = await planComponentChecks(
        repositoryRoot,
        postExecutionLoad.components,
      );
      if (planSnapshot(postExecutionPlan) !== initialSnapshot) {
        console.error(
          `BLOCKED ${planned.qualifiedId} reason="component gate configuration plan changed during execution"`,
        );
        return 1;
      }
    } catch (error) {
      console.error(
        `FAILED ${planned.qualifiedId}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return 1;
    }
  }
  return 0;
}

export async function runChecks(repositoryRoot: string, arguments_: string[]): Promise<number> {
  const absoluteRepositoryRoot = resolve(repositoryRoot);
  const parsed = parseMode(arguments_);
  if (parsed.exitCode !== undefined) {
    return parsed.exitCode;
  }
  const mode = parsed.mode ?? "run";

  const violations = await checkRepository(absoluteRepositoryRoot);
  if (violations.length > 0) {
    console.error(formatViolations(violations));
    return 1;
  }
  console.log("Structure and documentation checks passed.");

  const loaded = await loadComponentChecks(absoluteRepositoryRoot);
  if (loaded.problems.length > 0) {
    for (const problem of loaded.problems) {
      console.error(`GATE-001 ${problem.path}: ${problem.message}`);
    }
    return 1;
  }

  if (mode === "list") {
    printRegistered(absoluteRepositoryRoot, loaded.components);
    return 0;
  }

  const plan = await planComponentChecks(absoluteRepositoryRoot, loaded.components);
  if (mode === "dry-run") {
    printPlan(absoluteRepositoryRoot, plan);
    return plan.some((check) => check.status === "blocked") ? 1 : 0;
  }

  const blocked = plan.filter((check) => check.status === "blocked");
  if (blocked.length > 0) {
    printPlan(absoluteRepositoryRoot, plan);
    console.error("Preflight failed; no repository tests or component checks were executed.");
    return 1;
  }

  const repositoryExitCode = await runRepositoryChecks(absoluteRepositoryRoot);
  if (repositoryExitCode !== 0) {
    return repositoryExitCode;
  }

  const reloaded = await loadComponentChecks(absoluteRepositoryRoot);
  if (reloaded.problems.length > 0) {
    for (const problem of reloaded.problems) {
      console.error(`GATE-001 ${problem.path}: ${problem.message}`);
    }
    return 1;
  }
  const executionPlan = await planComponentChecks(absoluteRepositoryRoot, reloaded.components);
  const executionBlocked = executionPlan.filter((check) => check.status === "blocked");
  if (executionBlocked.length > 0) {
    printPlan(absoluteRepositoryRoot, executionPlan);
    console.error("Post-test preflight failed; no component checks were executed.");
    return 1;
  }

  const nativeExitCode = await runNativeChecks(absoluteRepositoryRoot, executionPlan);
  if (nativeExitCode === 0 && executionPlan.some((check) => check.status === "skip")) {
    console.warn(
      "PARTIAL verification: one or more platform-specific component gates were not applicable on this host.",
    );
  }
  return nativeExitCode;
}

if (import.meta.main) {
  const exitCode = await runChecks(defaultRepositoryRoot, process.argv.slice(2));
  if (exitCode !== 0) {
    process.exit(exitCode);
  }
}
