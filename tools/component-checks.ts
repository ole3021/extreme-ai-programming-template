import { createHash } from "node:crypto";
import { access, constants, lstat, readdir, readFile, realpath, stat } from "node:fs/promises";
import { delimiter, isAbsolute, relative, resolve, sep } from "node:path";
import { parseJsonWithUniqueKeys } from "./strict-json.ts";

export interface ComponentArea {
  componentRoot: string;
  documentationRoot: string;
  indexSection: string;
  label: string;
  optional?: boolean;
  rule: string;
}

export const COMPONENT_AREAS: ComponentArea[] = [
  {
    componentRoot: "apps",
    documentationRoot: "docs/apps",
    indexSection: "Applications",
    label: "app",
    rule: "MAP-001",
  },
  {
    componentRoot: "contexts",
    documentationRoot: "docs/contexts",
    indexSection: "Bounded contexts",
    label: "context",
    rule: "MAP-002",
  },
  {
    componentRoot: "contracts",
    documentationRoot: "docs/contracts",
    indexSection: "Boundary contracts",
    label: "contract",
    optional: true,
    rule: "MAP-004",
  },
  {
    componentRoot: "packages",
    documentationRoot: "docs/packages",
    indexSection: "Technical packages",
    label: "technical package",
    optional: true,
    rule: "MAP-005",
  },
];

export interface CheckRequirements {
  platforms?: string[];
  env?: string[];
}

export interface NativeCheck {
  id: string;
  argv: string[];
  cwd: string;
  requires?: CheckRequirements;
  onMissingTool: "fail";
}

export interface ComponentCheckManifest {
  schemaVersion: 1;
  checks: NativeCheck[];
}

export interface ComponentDescriptor {
  area: ComponentArea;
  name: string;
  relativeRoot: string;
  root: string;
}

export interface LoadedComponentChecks {
  component: ComponentDescriptor;
  manifest: ComponentCheckManifest;
  sourcePath: string;
  sourcePaths: string[];
  sourceFingerprint: string;
}

export interface ManifestProblem {
  path: string;
  message: string;
}

export interface LoadResult {
  components: LoadedComponentChecks[];
  problems: ManifestProblem[];
}

export type PlanStatus = "run" | "skip" | "blocked";

export interface PlannedCheck {
  qualifiedId: string;
  component: ComponentDescriptor;
  check: NativeCheck;
  cwd: string;
  executable?: string;
  status: PlanStatus;
  reason?: string;
  sourceFingerprint: string;
}

const PORTABLE_ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const ENVIRONMENT_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
const SUPPORTED_PLATFORMS = new Set([
  "aix",
  "android",
  "darwin",
  "freebsd",
  "linux",
  "openbsd",
  "sunos",
  "win32",
]);
const MANIFEST_KEYS = new Set(["checks", "schemaVersion"]);
const CHECK_KEYS = new Set(["argv", "cwd", "id", "onMissingTool", "requires"]);
const REQUIREMENT_KEYS = new Set(["env", "platforms"]);
const DEFAULT_BUN_CHECK: NativeCheck = {
  id: "check",
  argv: ["bun", "run", "check"],
  cwd: ".",
  onMissingTool: "fail",
};

export function comparePortableText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasControlCharacter(value: string): boolean {
  for (const character of value) {
    const codePoint = character.codePointAt(0);
    if (codePoint !== undefined && (codePoint <= 0x1f || codePoint === 0x7f)) {
      return true;
    }
  }
  return false;
}

function sourceFingerprint(sources: Array<{ path: string; content: string }>): string {
  // This freezes gate configuration only. Native gate implementations,
  // transitive source files, fixtures, and generated artifacts remain the
  // owning component's responsibility.
  const hash = createHash("sha256");
  for (const source of sources.sort((left, right) => comparePortableText(left.path, right.path))) {
    hash.update(source.path);
    hash.update("\0");
    hash.update(source.content);
    hash.update("\0");
  }
  return hash.digest("hex");
}

function unknownKeys(value: Record<string, unknown>, allowed: Set<string>): string[] {
  return Object.keys(value)
    .filter((key) => !allowed.has(key))
    .sort();
}

function isInside(parent: string, candidate: string): boolean {
  const fromParent = relative(parent, candidate);
  return (
    fromParent === "" ||
    (fromParent !== ".." && !fromParent.startsWith(`..${sep}`) && !isAbsolute(fromParent))
  );
}

async function isDirectory(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory();
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
    if (code === "ENOENT" || code === "ENOTDIR") {
      return false;
    }
    throw error;
  }
}

async function discoverComponents(repositoryRoot: string): Promise<ComponentDescriptor[]> {
  const components: ComponentDescriptor[] = [];

  for (const area of COMPONENT_AREAS) {
    const areaRoot = resolve(repositoryRoot, area.componentRoot);
    if (!(await isDirectory(areaRoot))) {
      continue;
    }

    const entries = await readdir(areaRoot, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) {
        continue;
      }
      const relativeRoot = `${area.componentRoot}/${entry.name}`;
      components.push({
        area,
        name: entry.name,
        relativeRoot,
        root: resolve(repositoryRoot, relativeRoot),
      });
    }
  }

  return components.sort((left, right) =>
    comparePortableText(left.relativeRoot, right.relativeRoot),
  );
}

function validateStringArray(
  value: unknown,
  location: string,
  problems: ManifestProblem[],
  options: { environmentNames?: boolean; nonEmpty?: boolean } = {},
): string[] | undefined {
  if (!Array.isArray(value)) {
    problems.push({ path: location, message: "expected an array" });
    return undefined;
  }
  if (options.nonEmpty === true && value.length === 0) {
    problems.push({ path: location, message: "array must not be empty" });
    return undefined;
  }

  const strings: string[] = [];
  for (const [index, item] of value.entries()) {
    if (typeof item !== "string" || item.length === 0 || item.includes("\0")) {
      problems.push({
        path: `${location}[${index}]`,
        message: "expected a non-empty string without NUL characters",
      });
      continue;
    }
    if (options.environmentNames === true && !ENVIRONMENT_NAME.test(item)) {
      problems.push({
        path: `${location}[${index}]`,
        message: "invalid environment variable name",
      });
      continue;
    }
    strings.push(item);
  }

  if (new Set(strings).size !== strings.length) {
    problems.push({ path: location, message: "values must be unique" });
  }

  return strings;
}

function validateRequirements(
  value: unknown,
  location: string,
  problems: ManifestProblem[],
): CheckRequirements | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!isRecord(value)) {
    problems.push({ path: location, message: "expected an object" });
    return undefined;
  }

  for (const key of unknownKeys(value, REQUIREMENT_KEYS)) {
    problems.push({
      path: `${location}.${key}`,
      message: "unknown property",
    });
  }

  const requirements: CheckRequirements = {};
  if ("platforms" in value) {
    const platforms = validateStringArray(value.platforms, `${location}.platforms`, problems, {
      nonEmpty: true,
    });
    if (platforms !== undefined) {
      for (const [index, platform] of platforms.entries()) {
        if (!SUPPORTED_PLATFORMS.has(platform)) {
          problems.push({
            path: `${location}.platforms[${index}]`,
            message: "unknown process platform",
          });
        }
      }
      requirements.platforms = platforms;
    }
  }
  if ("env" in value) {
    const env = validateStringArray(value.env, `${location}.env`, problems, {
      environmentNames: true,
      nonEmpty: true,
    });
    if (env !== undefined) {
      requirements.env = env;
    }
  }
  if (!("platforms" in value) && !("env" in value)) {
    problems.push({
      path: location,
      message: "requires must declare platforms or env",
    });
  }

  return requirements;
}

function validateManifest(
  value: unknown,
  manifestPath: string,
  component: ComponentDescriptor,
  repositoryRoot: string,
): { manifest?: ComponentCheckManifest; problems: ManifestProblem[] } {
  const problems: ManifestProblem[] = [];
  if (!isRecord(value)) {
    return {
      problems: [{ path: manifestPath, message: "expected a JSON object" }],
    };
  }

  for (const key of unknownKeys(value, MANIFEST_KEYS)) {
    problems.push({
      path: `${manifestPath}.${key}`,
      message: "unknown property",
    });
  }

  if (value.schemaVersion !== 1) {
    problems.push({
      path: `${manifestPath}.schemaVersion`,
      message: "expected schemaVersion 1",
    });
  }

  if (!Array.isArray(value.checks) || value.checks.length === 0) {
    problems.push({
      path: `${manifestPath}.checks`,
      message: "expected a non-empty array",
    });
    return { problems };
  }

  const checks: NativeCheck[] = [];
  const ids = new Set<string>();
  for (const [index, rawCheck] of value.checks.entries()) {
    const location = `${manifestPath}.checks[${index}]`;
    if (!isRecord(rawCheck)) {
      problems.push({ path: location, message: "expected an object" });
      continue;
    }
    for (const key of unknownKeys(rawCheck, CHECK_KEYS)) {
      problems.push({
        path: `${location}.${key}`,
        message: "unknown property",
      });
    }

    const id = rawCheck.id;
    if (typeof id !== "string" || !PORTABLE_ID.test(id)) {
      problems.push({
        path: `${location}.id`,
        message: "expected portable kebab-case",
      });
    } else if (ids.has(id)) {
      problems.push({
        path: `${location}.id`,
        message: `duplicate check id: ${id}`,
      });
    } else {
      ids.add(id);
    }

    const argv = validateStringArray(rawCheck.argv, `${location}.argv`, problems, {
      nonEmpty: true,
    });

    const cwd = rawCheck.cwd;
    if (
      typeof cwd !== "string" ||
      cwd.length === 0 ||
      hasControlCharacter(cwd) ||
      isAbsolute(cwd) ||
      /^[a-z]:[\\/]/i.test(cwd) ||
      cwd.startsWith("//") ||
      cwd.startsWith("\\\\") ||
      cwd.includes("\\")
    ) {
      problems.push({
        path: `${location}.cwd`,
        message: "expected a portable relative path without control characters",
      });
    } else {
      const resolvedCwd = resolve(component.root, cwd);
      if (!isInside(repositoryRoot, resolvedCwd)) {
        problems.push({
          path: `${location}.cwd`,
          message: "cwd escapes the repository",
        });
      }
    }

    if (rawCheck.onMissingTool !== "fail") {
      problems.push({
        path: `${location}.onMissingTool`,
        message: "v1 requires onMissingTool to be 'fail'",
      });
    }

    const requires = validateRequirements(rawCheck.requires, `${location}.requires`, problems);

    if (
      typeof id === "string" &&
      PORTABLE_ID.test(id) &&
      argv !== undefined &&
      typeof cwd === "string" &&
      cwd.length > 0 &&
      !hasControlCharacter(cwd) &&
      !isAbsolute(cwd) &&
      !/^[a-z]:[\\/]/i.test(cwd) &&
      !cwd.startsWith("//") &&
      !cwd.startsWith("\\\\") &&
      !cwd.includes("\\") &&
      rawCheck.onMissingTool === "fail"
    ) {
      checks.push({
        id,
        argv,
        cwd,
        ...(requires === undefined ? {} : { requires }),
        onMissingTool: "fail",
      });
    }
  }

  if (problems.length > 0) {
    return { problems };
  }

  return {
    manifest: { schemaVersion: 1, checks },
    problems,
  };
}

export async function loadComponentChecks(repositoryRoot: string): Promise<LoadResult> {
  const absoluteRoot = resolve(repositoryRoot);
  const components: LoadedComponentChecks[] = [];
  const problems: ManifestProblem[] = [];

  for (const component of await discoverComponents(absoluteRoot)) {
    const manifestAbsolutePath = resolve(component.root, "checks.json");
    const manifestPath = `${component.relativeRoot}/checks.json`;
    const packageAbsolutePath = resolve(component.root, "package.json");
    const packagePath = `${component.relativeRoot}/package.json`;
    const sources: Array<{ path: string; content: string }> = [];
    let defaultCheck: NativeCheck | undefined;
    let explicitManifest: ComponentCheckManifest | undefined;
    let manifestPresent = false;

    try {
      const packageEntry = await lstat(packageAbsolutePath);
      if (!packageEntry.isFile() || packageEntry.isSymbolicLink()) {
        problems.push({
          path: packagePath,
          message: "component package manifest must be a regular file",
        });
      } else {
        const content = await readFile(packageAbsolutePath, "utf8");
        sources.push({ path: packagePath, content });
        let rawPackage: unknown;
        try {
          rawPackage = parseJsonWithUniqueKeys(content);
        } catch (error) {
          problems.push({
            path: packagePath,
            message: `invalid JSON: ${error instanceof Error ? error.message : String(error)}`,
          });
          rawPackage = undefined;
        }
        if (rawPackage !== undefined && !isRecord(rawPackage)) {
          problems.push({
            path: packagePath,
            message: "expected a JSON object",
          });
        } else if (isRecord(rawPackage) && "scripts" in rawPackage) {
          if (!isRecord(rawPackage.scripts)) {
            problems.push({
              path: `${packagePath}.scripts`,
              message: "expected an object",
            });
          } else if ("check" in rawPackage.scripts) {
            const checkScript = rawPackage.scripts.check;
            if (
              typeof checkScript !== "string" ||
              checkScript.trim().length === 0 ||
              checkScript.includes("\0")
            ) {
              problems.push({
                path: `${packagePath}.scripts.check`,
                message: "expected a non-empty string without NUL characters",
              });
            } else {
              defaultCheck = DEFAULT_BUN_CHECK;
            }
          }
        }
      }
    } catch (error) {
      const code =
        typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
      if (code !== "ENOENT") {
        problems.push({
          path: packagePath,
          message: `cannot read component package manifest: ${
            error instanceof Error ? error.message : String(error)
          }`,
        });
      }
    }

    try {
      const manifestEntry = await lstat(manifestAbsolutePath);
      manifestPresent = true;
      if (!manifestEntry.isFile() || manifestEntry.isSymbolicLink()) {
        problems.push({
          path: manifestPath,
          message: "component check manifest must be a regular file",
        });
      } else {
        const content = await readFile(manifestAbsolutePath, "utf8");
        sources.push({ path: manifestPath, content });
        let rawManifest: unknown;
        try {
          rawManifest = parseJsonWithUniqueKeys(content);
        } catch (error) {
          problems.push({
            path: manifestPath,
            message: `invalid JSON: ${error instanceof Error ? error.message : String(error)}`,
          });
          rawManifest = undefined;
        }
        if (rawManifest !== undefined) {
          const validation = validateManifest(rawManifest, manifestPath, component, absoluteRoot);
          problems.push(...validation.problems);
          explicitManifest = validation.manifest;
        }
      }
    } catch (error) {
      const code =
        typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
      if (code !== "ENOENT") {
        problems.push({
          path: manifestPath,
          message: `cannot read component check manifest: ${
            error instanceof Error ? error.message : String(error)
          }`,
        });
      }
    }

    const componentProblemCount = problems.filter(
      (problem) =>
        problem.path === component.relativeRoot ||
        problem.path.startsWith(`${component.relativeRoot}/`),
    ).length;
    if (componentProblemCount > 0) {
      continue;
    }

    if (!manifestPresent && defaultCheck === undefined) {
      problems.push({
        path: `${packagePath}.scripts.check`,
        message: "expected a non-empty 'check' script when checks.json is absent",
      });
      continue;
    }

    const explicitChecks = explicitManifest?.checks ?? [];
    const includesDefault =
      defaultCheck !== undefined && !explicitChecks.some((check) => check.id === defaultCheck.id);
    const checks: NativeCheck[] =
      includesDefault && defaultCheck !== undefined
        ? [defaultCheck, ...explicitChecks]
        : explicitChecks;
    if (checks.length > 0) {
      const activeSourcePaths = [
        ...(includesDefault ? [packagePath] : []),
        ...(explicitManifest === undefined ? [] : [manifestPath]),
      ];
      components.push({
        component,
        manifest: { schemaVersion: 1, checks },
        sourcePath: manifestPresent ? manifestPath : packagePath,
        sourcePaths: activeSourcePaths,
        sourceFingerprint: sourceFingerprint(sources),
      });
    }
  }

  return {
    components: components.sort((left, right) =>
      comparePortableText(left.component.relativeRoot, right.component.relativeRoot),
    ),
    problems: problems.sort(
      (left, right) =>
        comparePortableText(left.path, right.path) ||
        comparePortableText(left.message, right.message),
    ),
  };
}

async function findExecutable(
  executable: string,
  cwd: string,
  environment: Record<string, string | undefined>,
): Promise<string | undefined> {
  const candidates: string[] = [];
  if (isAbsolute(executable) || executable.includes("/") || executable.includes("\\")) {
    candidates.push(isAbsolute(executable) ? executable : resolve(cwd, executable));
  } else {
    const pathValue = environment.PATH ?? environment.Path ?? "";
    const extensions =
      process.platform === "win32"
        ? ["", ...(environment.PATHEXT ?? ".COM;.EXE;.BAT;.CMD").split(";").filter(Boolean)]
        : [""];
    for (const directory of pathValue.split(delimiter)) {
      for (const extension of extensions) {
        const searchRoot =
          directory.length === 0
            ? cwd
            : isAbsolute(directory)
              ? directory
              : resolve(cwd, directory);
        candidates.push(resolve(searchRoot, `${executable}${extension}`));
      }
    }
  }

  for (const candidate of candidates) {
    try {
      await access(candidate, constants.X_OK);
      if ((await stat(candidate)).isFile()) {
        return candidate;
      }
    } catch {
      // Try the next PATH candidate.
    }
  }
  return undefined;
}

export async function planComponentChecks(
  repositoryRoot: string,
  loaded: LoadedComponentChecks[],
  options: {
    platform?: string;
    environment?: Record<string, string | undefined>;
  } = {},
): Promise<PlannedCheck[]> {
  const absoluteRoot = resolve(repositoryRoot);
  const realRepositoryRoot = await realpath(absoluteRoot);
  const platform = options.platform ?? process.platform;
  const environment = options.environment ?? process.env;
  const planned: PlannedCheck[] = [];

  for (const loadedComponent of loaded) {
    for (const check of loadedComponent.manifest.checks) {
      const configuredCwd = resolve(loadedComponent.component.root, check.cwd);
      const qualifiedId = `${loadedComponent.component.relativeRoot}:${check.id}`;
      let cwd: string;
      try {
        cwd = await realpath(configuredCwd);
      } catch {
        planned.push({
          qualifiedId,
          component: loadedComponent.component,
          check,
          cwd: configuredCwd,
          status: "blocked",
          reason: "cwd is missing",
          sourceFingerprint: loadedComponent.sourceFingerprint,
        });
        continue;
      }
      if (!(await isDirectory(cwd)) || !isInside(realRepositoryRoot, cwd)) {
        planned.push({
          qualifiedId,
          component: loadedComponent.component,
          check,
          cwd,
          status: "blocked",
          reason: "cwd resolves outside the repository or is not a directory",
          sourceFingerprint: loadedComponent.sourceFingerprint,
        });
        continue;
      }

      const requiredPlatforms = check.requires?.platforms;
      if (requiredPlatforms !== undefined && !requiredPlatforms.includes(platform)) {
        planned.push({
          qualifiedId,
          component: loadedComponent.component,
          check,
          cwd,
          status: "skip",
          reason: `platform ${platform} is not in [${requiredPlatforms.join(", ")}]`,
          sourceFingerprint: loadedComponent.sourceFingerprint,
        });
        continue;
      }

      const missingEnvironment = (check.requires?.env ?? []).filter(
        (name) => environment[name] === undefined || environment[name] === "",
      );
      if (missingEnvironment.length > 0) {
        planned.push({
          qualifiedId,
          component: loadedComponent.component,
          check,
          cwd,
          status: "blocked",
          reason: `missing environment: ${missingEnvironment.join(", ")}`,
          sourceFingerprint: loadedComponent.sourceFingerprint,
        });
        continue;
      }

      const executable = check.argv[0];
      const resolvedExecutable =
        executable === undefined ? undefined : await findExecutable(executable, cwd, environment);
      if (resolvedExecutable === undefined) {
        planned.push({
          qualifiedId,
          component: loadedComponent.component,
          check,
          cwd,
          status: "blocked",
          reason: `missing executable: ${executable ?? "<empty>"}`,
          sourceFingerprint: loadedComponent.sourceFingerprint,
        });
        continue;
      }

      planned.push({
        qualifiedId,
        component: loadedComponent.component,
        check,
        cwd,
        executable: resolvedExecutable,
        status: "run",
        sourceFingerprint: loadedComponent.sourceFingerprint,
      });
    }
  }

  return planned.sort((left, right) => comparePortableText(left.qualifiedId, right.qualifiedId));
}

export function displayArgv(argv: string[]): string {
  return JSON.stringify(argv);
}

export function displayPath(repositoryRoot: string, path: string): string {
  const displayed = relative(resolve(repositoryRoot), path);
  return displayed.length === 0 ? "." : displayed.split(sep).join("/");
}
