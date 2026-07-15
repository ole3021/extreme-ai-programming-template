import type { Dirent } from "node:fs";
import { lstat, mkdtemp, readdir, readFile, realpath, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, extname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createScanner, LanguageVariant, SyntaxKind } from "typescript/unstable/ast";
import { sanitizedGitEnvironment, type Violation } from "./check-structure.ts";
import { COMPONENT_AREAS, type ComponentArea, comparePortableText } from "./component-checks.ts";
import { parseJsonWithUniqueKeys } from "./strict-json.ts";

const REQUIRED_WORKSPACES = ["apps/*", "contexts/*", "contracts/*", "packages/*"];
const ALTERNATE_ROOT_LOCKFILES = ["bun.lockb", "package-lock.json", "pnpm-lock.yaml", "yarn.lock"];
const COMPONENT_LOCKFILES = ["bun.lock", ...ALTERNATE_ROOT_LOCKFILES];
const PACKAGE_NAME = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/;
const DEPENDENCY_FIELDS = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
] as const;
const SOURCE_EXTENSIONS = new Set([".cjs", ".cts", ".js", ".jsx", ".mjs", ".mts", ".ts", ".tsx"]);
const SKIPPED_FALLBACK_DIRECTORIES = new Set([
  ".expo",
  ".git",
  ".next",
  ".nuxt",
  ".output",
  ".turbo",
  "build",
  "coverage",
  "dist",
  "node_modules",
]);

type DependencyField = (typeof DEPENDENCY_FIELDS)[number];
type WorkspaceRule =
  | "WORKSPACE-001"
  | "WORKSPACE-002"
  | "WORKSPACE-003"
  | "WORKSPACE-004"
  | "WORKSPACE-005";

interface DependencyDeclaration {
  field: DependencyField;
  version: string;
}

interface WorkspaceComponent {
  area: ComponentArea;
  name?: string;
  relativeRoot: string;
  root: string;
  dependencies: Map<string, DependencyDeclaration[]>;
  exportsDeclared: boolean;
  exportsValue?: unknown;
}

interface RootPackage {
  name?: string;
  root: string;
  dependencies: Map<string, DependencyDeclaration[]>;
}

interface ExportSurface {
  valid: boolean;
  root: boolean;
  subpaths: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isInside(parent: string, candidate: string): boolean {
  const fromParent = relative(parent, candidate);
  return (
    fromParent === "" ||
    (fromParent !== ".." && !fromParent.startsWith(`..${sep}`) && !isAbsolute(fromParent))
  );
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function entryExists(path: string): Promise<boolean> {
  try {
    await lstat(path);
    return true;
  } catch {
    return false;
  }
}

async function isDirectory(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
}

async function isRegularFile(path: string): Promise<boolean> {
  try {
    const entry = await lstat(path);
    return entry.isFile() && !entry.isSymbolicLink();
  } catch {
    return false;
  }
}

function workspaceViolation(
  violations: Violation[],
  rule: WorkspaceRule,
  path: string,
  message: string,
): void {
  violations.push({ rule, path, message });
}

function packageDependencies(
  packageValue: Record<string, unknown>,
  packagePath: string,
  invalidRule: "WORKSPACE-001" | "WORKSPACE-003",
  violations: Violation[],
): Map<string, DependencyDeclaration[]> {
  const dependencies = new Map<string, DependencyDeclaration[]>();
  for (const field of DEPENDENCY_FIELDS) {
    const value = packageValue[field];
    if (value === undefined) {
      continue;
    }
    if (!isRecord(value)) {
      workspaceViolation(
        violations,
        invalidRule,
        packagePath,
        `${field} must be an object of package names to non-empty version strings`,
      );
      continue;
    }
    for (const [name, version] of Object.entries(value)) {
      if (typeof version !== "string" || version.trim().length === 0) {
        workspaceViolation(
          violations,
          invalidRule,
          packagePath,
          `${field}.${name} must be a non-empty version string`,
        );
        continue;
      }
      const declarations = dependencies.get(name) ?? [];
      declarations.push({ field, version });
      dependencies.set(name, declarations);
    }
  }

  for (const [name, declarations] of dependencies) {
    const versions = new Set(declarations.map((declaration) => declaration.version));
    if (versions.size > 1) {
      workspaceViolation(
        violations,
        invalidRule,
        packagePath,
        `dependency ${name} has conflicting versions across fields: ${declarations
          .map((declaration) => `${declaration.field}=${declaration.version}`)
          .join(", ")}`,
      );
    }
  }
  return dependencies;
}

function validateWorkspaceMembership(
  value: Record<string, unknown>,
  violations: Violation[],
): void {
  if (value.private !== true) {
    workspaceViolation(
      violations,
      "WORKSPACE-001",
      "package.json",
      "root workspace package must be private",
    );
  }

  const workspaces = value.workspaces;
  if (!Array.isArray(workspaces)) {
    workspaceViolation(
      violations,
      "WORKSPACE-001",
      "package.json",
      "workspaces must be the default Bun workspace array",
    );
    return;
  }

  const strings = workspaces.filter((item): item is string => typeof item === "string");
  if (strings.length !== workspaces.length) {
    workspaceViolation(
      violations,
      "WORKSPACE-001",
      "package.json",
      "every workspace pattern must be a string",
    );
  }
  const workspaceSet = new Set(strings);
  if (workspaceSet.size !== strings.length) {
    workspaceViolation(
      violations,
      "WORKSPACE-001",
      "package.json",
      "workspace patterns must not be duplicated",
    );
  }
  const missing = REQUIRED_WORKSPACES.filter((workspace) => !workspaceSet.has(workspace));
  if (missing.length > 0) {
    workspaceViolation(
      violations,
      "WORKSPACE-001",
      "package.json",
      `missing default workspace patterns: ${missing.join(", ")}`,
    );
  }
  const unexpected = [...workspaceSet]
    .filter((workspace) => !REQUIRED_WORKSPACES.includes(workspace))
    .sort(comparePortableText);
  if (unexpected.length > 0) {
    workspaceViolation(
      violations,
      "WORKSPACE-001",
      "package.json",
      `unsupported workspace patterns bypass component ownership: ${unexpected.join(", ")}`,
    );
  }
}

async function loadRootPackage(
  root: string,
  violations: Violation[],
): Promise<RootPackage | undefined> {
  const packagePath = resolve(root, "package.json");
  if (!(await isRegularFile(packagePath))) {
    return undefined;
  }
  try {
    const value = parseJsonWithUniqueKeys(await readFile(packagePath, "utf8"));
    if (!isRecord(value)) {
      workspaceViolation(
        violations,
        "WORKSPACE-001",
        "package.json",
        "root package manifest must contain a JSON object",
      );
      return undefined;
    }
    validateWorkspaceMembership(value, violations);
    return {
      ...(typeof value.name === "string" ? { name: value.name } : {}),
      root,
      dependencies: packageDependencies(value, "package.json", "WORKSPACE-001", violations),
    };
  } catch (error) {
    workspaceViolation(
      violations,
      "WORKSPACE-001",
      "package.json",
      `root package manifest is not strict JSON: ${errorMessage(error)}`,
    );
    return undefined;
  }
}

async function discoverWorkspaceComponents(
  root: string,
  violations: Violation[],
): Promise<WorkspaceComponent[]> {
  const components: WorkspaceComponent[] = [];
  for (const area of COMPONENT_AREAS) {
    const areaRoot = resolve(root, area.componentRoot);
    if (!(await isDirectory(areaRoot))) {
      continue;
    }
    const entries = await readdir(areaRoot, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) {
        continue;
      }
      const relativeRoot = `${area.componentRoot}/${entry.name}`;
      const componentRoot = resolve(root, relativeRoot);
      const packagePath = resolve(componentRoot, "package.json");
      if (!(await isRegularFile(packagePath))) {
        continue;
      }
      try {
        const value = parseJsonWithUniqueKeys(await readFile(packagePath, "utf8"));
        if (!isRecord(value)) {
          continue;
        }
        components.push({
          area,
          relativeRoot,
          root: componentRoot,
          ...(typeof value.name === "string" ? { name: value.name } : {}),
          dependencies: packageDependencies(
            value,
            `${relativeRoot}/package.json`,
            "WORKSPACE-003",
            violations,
          ),
          exportsDeclared: Object.hasOwn(value, "exports"),
          ...(Object.hasOwn(value, "exports") ? { exportsValue: value.exports } : {}),
        });
      } catch {
        // The component-check loader owns malformed component package JSON.
      }
    }
  }
  return components.sort((left, right) =>
    comparePortableText(left.relativeRoot, right.relativeRoot),
  );
}

async function validateSingleLockfile(
  root: string,
  components: WorkspaceComponent[],
  violations: Violation[],
): Promise<void> {
  if (!(await isRegularFile(resolve(root, "bun.lock")))) {
    workspaceViolation(
      violations,
      "WORKSPACE-001",
      "bun.lock",
      "root Bun workspace requires one regular non-symbolic-link bun.lock",
    );
  }
  for (const lockfile of ALTERNATE_ROOT_LOCKFILES) {
    if (await entryExists(resolve(root, lockfile))) {
      workspaceViolation(
        violations,
        "WORKSPACE-001",
        lockfile,
        "the Bun workspace uses only the root bun.lock",
      );
    }
  }
  for (const component of components) {
    for (const relativePath of await componentLockfiles(root, component)) {
      workspaceViolation(
        violations,
        "WORKSPACE-001",
        relativePath,
        "workspace components must use the single root bun.lock",
      );
    }
  }
}

function inspectExportTarget(value: unknown): { available: boolean; valid: boolean } {
  if (value === null) {
    return { available: false, valid: true };
  }
  if (typeof value === "string") {
    const valid = value.startsWith("./") && value.length > 2;
    return { available: valid, valid };
  }
  if (Array.isArray(value)) {
    const targets = value.map(inspectExportTarget);
    return {
      available: targets.some((target) => target.available),
      valid: targets.every((target) => target.valid),
    };
  }
  if (!isRecord(value)) {
    return { available: false, valid: false };
  }
  const targets = Object.entries(value);
  if (targets.some(([condition]) => condition.startsWith("."))) {
    return { available: false, valid: false };
  }
  const inspected = targets.map(([, target]) => inspectExportTarget(target));
  return {
    available: inspected.some((target) => target.available),
    valid: inspected.every((target) => target.valid),
  };
}

function inspectExports(value: unknown): ExportSurface {
  if (typeof value === "string" || Array.isArray(value)) {
    const target = inspectExportTarget(value);
    return { valid: target.valid, root: target.available, subpaths: [] };
  }
  if (!isRecord(value)) {
    return { valid: false, root: false, subpaths: [] };
  }

  const entries = Object.entries(value);
  if (entries.length === 0) {
    return { valid: true, root: false, subpaths: [] };
  }
  const subpathEntries = entries.filter(([key]) => key === "." || key.startsWith("./"));
  if (subpathEntries.length === 0) {
    const target = inspectExportTarget(value);
    return { valid: target.valid, root: target.available, subpaths: [] };
  }
  if (subpathEntries.length !== entries.length) {
    return { valid: false, root: false, subpaths: [] };
  }

  let valid = true;
  let root = false;
  const subpaths: string[] = [];
  for (const [key, value] of subpathEntries) {
    if (key !== "." && (key.length <= 2 || (key.match(/\*/g)?.length ?? 0) > 1)) {
      valid = false;
      continue;
    }
    const target = inspectExportTarget(value);
    valid = valid && target.valid;
    if (!target.available) {
      continue;
    }
    if (key === ".") {
      root = true;
    } else {
      subpaths.push(key);
    }
  }
  return { valid, root, subpaths };
}

function exportTargets(value: unknown, targets: Set<string> = new Set()): Set<string> {
  if (typeof value === "string") {
    targets.add(value);
  } else if (Array.isArray(value)) {
    for (const item of value) {
      exportTargets(item, targets);
    }
  } else if (isRecord(value)) {
    for (const target of Object.values(value)) {
      exportTargets(target, targets);
    }
  }
  return targets;
}

async function nearestExistingPath(path: string): Promise<string | undefined> {
  let candidate = path;
  while (!(await entryExists(candidate))) {
    const parent = dirname(candidate);
    if (parent === candidate) {
      return undefined;
    }
    candidate = parent;
  }
  return candidate;
}

function wildcardPatternMatches(pattern: string, value: string): boolean {
  const memo = new Map<string, boolean>();
  function visit(patternIndex: number, valueIndex: number): boolean {
    const key = `${patternIndex}:${valueIndex}`;
    const known = memo.get(key);
    if (known !== undefined) {
      return known;
    }
    let result: boolean;
    if (patternIndex === pattern.length) {
      result = valueIndex === value.length;
    } else if (pattern[patternIndex] === "*") {
      result =
        visit(patternIndex + 1, valueIndex) ||
        (valueIndex < value.length && visit(patternIndex, valueIndex + 1));
    } else {
      result =
        valueIndex < value.length &&
        pattern[patternIndex] === value[valueIndex] &&
        visit(patternIndex + 1, valueIndex + 1);
    }
    memo.set(key, result);
    return result;
  }
  return visit(0, 0);
}

function wildcardPatternCanStartWith(pattern: string, prefix: string): boolean {
  const memo = new Map<string, boolean>();
  function visit(patternIndex: number, prefixIndex: number): boolean {
    if (prefixIndex === prefix.length) {
      return true;
    }
    if (patternIndex === pattern.length) {
      return false;
    }
    const key = `${patternIndex}:${prefixIndex}`;
    const known = memo.get(key);
    if (known !== undefined) {
      return known;
    }
    let result: boolean;
    if (pattern[patternIndex] === "*") {
      result = visit(patternIndex + 1, prefixIndex) || visit(patternIndex, prefixIndex + 1);
    } else {
      result =
        pattern[patternIndex] === prefix[prefixIndex] && visit(patternIndex + 1, prefixIndex + 1);
    }
    memo.set(key, result);
    return result;
  }
  return visit(0, 0);
}

function exportPatternTraversesPath(pattern: string, relativePath: string): boolean {
  return (
    wildcardPatternMatches(pattern, relativePath) ||
    wildcardPatternCanStartWith(pattern, `${relativePath}/`)
  );
}

async function exportPatternUsesEscapingLink(
  component: WorkspaceComponent,
  realComponentRoot: string,
  target: string,
  targetPrefix: string,
): Promise<boolean> {
  const prefixPath = resolve(component.root, targetPrefix);
  const scanRoot = await nearestExistingPath(
    targetPrefix.endsWith("/") ? prefixPath : dirname(prefixPath),
  );
  if (scanRoot === undefined || !isInside(component.root, scanRoot)) {
    return false;
  }
  try {
    if (!isInside(realComponentRoot, await realpath(scanRoot))) {
      return true;
    }
  } catch {
    return true;
  }
  const pattern = target.startsWith("./") ? target.slice(2) : target;

  async function visit(directory: string): Promise<boolean> {
    let entries: Dirent[];
    try {
      entries = await readdir(directory, { withFileTypes: true });
    } catch {
      return true;
    }
    entries.sort((left, right) => comparePortableText(left.name, right.name));
    for (const entry of entries) {
      const path = resolve(directory, entry.name);
      const relativePath = relative(component.root, path).split(sep).join("/");
      if (entry.isSymbolicLink()) {
        if (!exportPatternTraversesPath(pattern, relativePath)) {
          continue;
        }
        try {
          if (!isInside(realComponentRoot, await realpath(path))) {
            return true;
          }
        } catch {
          return true;
        }
      } else if (entry.isDirectory()) {
        if (
          entry.name !== ".git" &&
          entry.name !== "node_modules" &&
          wildcardPatternCanStartWith(pattern, `${relativePath}/`) &&
          (await visit(path))
        ) {
          return true;
        }
      }
    }
    return false;
  }

  return visit(scanRoot);
}

async function validateExportContainment(
  components: WorkspaceComponent[],
  violations: Violation[],
): Promise<void> {
  for (const component of components) {
    let realComponentRoot: string;
    try {
      realComponentRoot = await realpath(component.root);
    } catch {
      workspaceViolation(
        violations,
        "WORKSPACE-005",
        component.relativeRoot,
        "component root cannot be inspected safely for package export containment",
      );
      continue;
    }
    for (const target of [...exportTargets(component.exportsValue)].sort(comparePortableText)) {
      const wildcard = target.indexOf("*");
      const targetPrefix = wildcard < 0 ? target : target.slice(0, wildcard);
      const lexicalTarget = wildcard < 0 ? target : target.replaceAll("*", "doctor-wildcard");
      const absoluteTarget = resolve(component.root, lexicalTarget);
      const packagePath = `${component.relativeRoot}/package.json`;
      if (!isInside(component.root, absoluteTarget)) {
        workspaceViolation(
          violations,
          "WORKSPACE-005",
          packagePath,
          `package export target escapes component root: ${target}`,
        );
        continue;
      }
      const existing = await nearestExistingPath(resolve(component.root, targetPrefix));
      if (existing === undefined) {
        continue;
      }
      try {
        if (!isInside(realComponentRoot, await realpath(existing))) {
          workspaceViolation(
            violations,
            "WORKSPACE-005",
            packagePath,
            `package export target resolves through a link outside the component: ${target}`,
          );
        }
      } catch {
        workspaceViolation(
          violations,
          "WORKSPACE-005",
          packagePath,
          `package export target cannot be inspected safely: ${target}`,
        );
      }
      if (
        wildcard >= 0 &&
        (await exportPatternUsesEscapingLink(component, realComponentRoot, target, targetPrefix))
      ) {
        workspaceViolation(
          violations,
          "WORKSPACE-005",
          packagePath,
          `package export pattern traverses a link outside the component: ${target}`,
        );
      }
    }
  }
}

function validateComponentPackages(
  components: WorkspaceComponent[],
  rootPackageName: string | undefined,
  violations: Violation[],
): Map<string, WorkspaceComponent> {
  const byPackageName = new Map<string, WorkspaceComponent>();
  for (const component of components) {
    const packagePath = `${component.relativeRoot}/package.json`;
    if (component.name === undefined || !PACKAGE_NAME.test(component.name)) {
      workspaceViolation(
        violations,
        "WORKSPACE-002",
        packagePath,
        "workspace component requires a unique portable lowercase package name",
      );
    } else if (component.name === rootPackageName) {
      workspaceViolation(
        violations,
        "WORKSPACE-002",
        packagePath,
        `component package name collides with the root governance package: ${component.name}`,
      );
    } else if (byPackageName.has(component.name)) {
      workspaceViolation(
        violations,
        "WORKSPACE-002",
        packagePath,
        `duplicate workspace package name: ${component.name}`,
      );
    } else {
      byPackageName.set(component.name, component);
    }

    if (!component.exportsDeclared) {
      workspaceViolation(
        violations,
        "WORKSPACE-002",
        packagePath,
        "Bun/TypeScript workspace component must declare its supported public exports",
      );
    } else if (!inspectExports(component.exportsValue).valid) {
      workspaceViolation(
        violations,
        "WORKSPACE-002",
        packagePath,
        "exports must be an explicit valid package export surface; use an empty object for no public entrypoint",
      );
    }

    if (rootPackageName !== undefined && component.dependencies.has(rootPackageName)) {
      workspaceViolation(
        violations,
        "WORKSPACE-004",
        packagePath,
        `component must not depend on the root governance package: ${rootPackageName}`,
      );
    }
  }
  return byPackageName;
}

function forbiddenDependencyReason(
  consumer: WorkspaceComponent,
  provider: WorkspaceComponent,
): string | undefined {
  const consumerArea = consumer.area.componentRoot;
  const providerArea = provider.area.componentRoot;
  if (providerArea === "apps") {
    return "a component must not depend on an app delivery unit";
  }
  if (consumerArea === "contexts" && providerArea === "packages") {
    return "a context must not depend on a technical package";
  }
  if (consumerArea === "contracts" && providerArea === "packages") {
    return "a boundary contract must not depend on a technical package";
  }
  return undefined;
}

function aliasesPackageName(version: string, packageName: string | undefined): boolean {
  return (
    packageName !== undefined &&
    (version === `npm:${packageName}` || version.startsWith(`npm:${packageName}@`))
  );
}

async function localDependencyTarget(
  consumerRoot: string,
  version: string,
): Promise<string | undefined> {
  const protocol = ["file:", "link:", "portal:"].find((prefix) => version.startsWith(prefix));
  if (protocol === undefined) {
    return undefined;
  }
  let target: string;
  try {
    target =
      protocol === "file:" && version.startsWith("file://")
        ? fileURLToPath(version)
        : resolve(consumerRoot, version.slice(protocol.length));
  } catch {
    return undefined;
  }
  try {
    return await realpath(target);
  } catch {
    return target;
  }
}

async function dependencyAliasesLocation(
  consumerRoot: string,
  version: string,
  expectedRoot: string,
): Promise<boolean> {
  const target = await localDependencyTarget(consumerRoot, version);
  if (target === undefined) {
    return false;
  }
  try {
    return target === (await realpath(expectedRoot));
  } catch {
    return target === expectedRoot;
  }
}

async function aliasedWorkspaceProvider(
  consumerRoot: string,
  version: string,
  byPackageName: ReadonlyMap<string, WorkspaceComponent>,
): Promise<WorkspaceComponent | undefined> {
  for (const provider of byPackageName.values()) {
    if (provider.name === undefined) {
      continue;
    }
    if (
      aliasesPackageName(version, provider.name) ||
      (await dependencyAliasesLocation(consumerRoot, version, provider.root))
    ) {
      return provider;
    }
  }
  return undefined;
}

async function validateWorkspaceDependencies(
  rootPackage: RootPackage | undefined,
  components: WorkspaceComponent[],
  byPackageName: ReadonlyMap<string, WorkspaceComponent>,
  violations: Violation[],
): Promise<void> {
  if (rootPackage !== undefined) {
    for (const [dependency, declarations] of rootPackage.dependencies) {
      let provider = byPackageName.get(dependency);
      if (provider === undefined) {
        for (const declaration of declarations) {
          provider = await aliasedWorkspaceProvider(
            rootPackage.root,
            declaration.version,
            byPackageName,
          );
          if (provider !== undefined) {
            break;
          }
        }
      }
      if (provider !== undefined) {
        workspaceViolation(
          violations,
          "WORKSPACE-004",
          "package.json",
          `root governance package must not depend on a product component: ${provider.name ?? dependency}`,
        );
      }
    }
  }

  for (const consumer of components) {
    for (const [dependency, declarations] of consumer.dependencies) {
      const provider = byPackageName.get(dependency);
      if (provider === undefined) {
        for (const declaration of declarations) {
          if (
            rootPackage !== undefined &&
            (aliasesPackageName(declaration.version, rootPackage.name) ||
              (await dependencyAliasesLocation(
                consumer.root,
                declaration.version,
                rootPackage.root,
              )))
          ) {
            workspaceViolation(
              violations,
              "WORKSPACE-004",
              `${consumer.relativeRoot}/package.json`,
              `component must not depend on the root governance package through alias ${dependency}`,
            );
            continue;
          }
          if (declaration.version.startsWith("workspace:")) {
            workspaceViolation(
              violations,
              "WORKSPACE-003",
              `${consumer.relativeRoot}/package.json`,
              `${declaration.field}.${dependency} uses the workspace protocol but no component provides that package`,
            );
          }
          const aliased = await aliasedWorkspaceProvider(
            consumer.root,
            declaration.version,
            byPackageName,
          );
          if (aliased?.name !== undefined) {
            workspaceViolation(
              violations,
              "WORKSPACE-003",
              `${consumer.relativeRoot}/package.json`,
              `workspace package ${aliased.name} must be declared by its own name with workspace:* instead of alias ${dependency}`,
            );
          }
        }
        continue;
      }
      for (const declaration of declarations) {
        if (declaration.version !== "workspace:*") {
          workspaceViolation(
            violations,
            "WORKSPACE-003",
            `${consumer.relativeRoot}/package.json`,
            `${declaration.field}.${dependency} must use workspace:*`,
          );
        }
      }
      const forbidden = forbiddenDependencyReason(consumer, provider);
      if (forbidden !== undefined) {
        workspaceViolation(
          violations,
          "WORKSPACE-004",
          `${consumer.relativeRoot}/package.json`,
          `${forbidden}: ${dependency}`,
        );
      }
    }
  }
}

function validateTechnicalPackageCycles(
  components: WorkspaceComponent[],
  byPackageName: ReadonlyMap<string, WorkspaceComponent>,
  violations: Violation[],
): void {
  const packages = components.filter(
    (component): component is WorkspaceComponent & { name: string } =>
      component.area.componentRoot === "packages" && component.name !== undefined,
  );
  const packageNames = new Set(packages.map((component) => component.name));
  const graph = new Map(
    packages.map((component) => [
      component.name,
      [...component.dependencies.keys()]
        .filter((dependency) => packageNames.has(dependency) && byPackageName.has(dependency))
        .sort(comparePortableText),
    ]),
  );
  let index = 0;
  const indices = new Map<string, number>();
  const lowLinks = new Map<string, number>();
  const stack: string[] = [];
  const onStack = new Set<string>();

  function connect(name: string): void {
    indices.set(name, index);
    lowLinks.set(name, index);
    index += 1;
    stack.push(name);
    onStack.add(name);

    for (const dependency of graph.get(name) ?? []) {
      if (!indices.has(dependency)) {
        connect(dependency);
        lowLinks.set(name, Math.min(lowLinks.get(name) ?? 0, lowLinks.get(dependency) ?? 0));
      } else if (onStack.has(dependency)) {
        lowLinks.set(name, Math.min(lowLinks.get(name) ?? 0, indices.get(dependency) ?? 0));
      }
    }

    if (lowLinks.get(name) !== indices.get(name)) {
      return;
    }
    const group: string[] = [];
    while (stack.length > 0) {
      const member = stack.pop();
      if (member === undefined) {
        break;
      }
      onStack.delete(member);
      group.push(member);
      if (member === name) {
        break;
      }
    }
    group.sort(comparePortableText);
    const selfCycle =
      group.length === 1 && (graph.get(group[0] ?? "") ?? []).includes(group[0] ?? "");
    if (group.length > 1 || selfCycle) {
      const owner = byPackageName.get(group[0] ?? "");
      workspaceViolation(
        violations,
        "WORKSPACE-004",
        owner === undefined ? "packages" : `${owner.relativeRoot}/package.json`,
        `technical package dependency graph must be acyclic; cyclic group: ${group.join(", ")}`,
      );
    }
  }

  for (const name of [...graph.keys()].sort(comparePortableText)) {
    if (!indices.has(name)) {
      connect(name);
    }
  }
}

function matchesExport(pattern: string, subpath: string): boolean {
  const marker = pattern.indexOf("*");
  if (marker < 0) {
    return pattern === subpath;
  }
  return (
    subpath.startsWith(pattern.slice(0, marker)) && subpath.endsWith(pattern.slice(marker + 1))
  );
}

function isExported(provider: WorkspaceComponent, specifier: string): boolean {
  const packageName = provider.name;
  if (packageName === undefined) {
    return false;
  }
  const exported = inspectExports(provider.exportsValue);
  if (!exported.valid) {
    return false;
  }
  if (specifier === packageName) {
    return exported.root;
  }
  const subpath = `.${specifier.slice(packageName.length)}`;
  return exported.subpaths.some((pattern) => matchesExport(pattern, subpath));
}

function sourceLoader(path: string): "js" | "jsx" | "ts" | "tsx" {
  const extension = extname(path);
  if (extension === ".tsx") {
    return "tsx";
  }
  if (extension === ".jsx") {
    return "jsx";
  }
  if (extension === ".ts" || extension === ".mts" || extension === ".cts") {
    return "ts";
  }
  return "js";
}

function typeAwareModuleSpecifiers(content: string, path: string): string[] {
  const scanner = createScanner(
    true,
    sourceLoader(path).endsWith("x") ? LanguageVariant.JSX : LanguageVariant.Standard,
    content,
  );
  const specifiers = new Set<string>();
  let declaration: "export" | "import" | undefined;
  let firstDeclarationToken = false;
  let expectSpecifier = false;
  let requireStage = 0;
  let previousToken: SyntaxKind = SyntaxKind.Unknown;

  for (let token = scanner.scan(); token !== SyntaxKind.EndOfFile; token = scanner.scan()) {
    const precedingToken = previousToken;
    previousToken = token;
    if (token === SyntaxKind.ImportKeyword) {
      if (
        precedingToken === SyntaxKind.DotToken ||
        precedingToken === SyntaxKind.QuestionDotToken
      ) {
        declaration = undefined;
        firstDeclarationToken = false;
        expectSpecifier = false;
        requireStage = 0;
        continue;
      }
      declaration = "import";
      firstDeclarationToken = true;
      expectSpecifier = false;
      requireStage = 0;
      continue;
    }
    if (token === SyntaxKind.ExportKeyword) {
      declaration = "export";
      firstDeclarationToken = true;
      expectSpecifier = false;
      requireStage = 0;
      continue;
    }
    if (declaration === undefined) {
      continue;
    }
    if (token === SyntaxKind.SemicolonToken) {
      declaration = undefined;
      continue;
    }
    if (expectSpecifier) {
      if (token === SyntaxKind.StringLiteral) {
        specifiers.add(scanner.getTokenValue());
      }
      declaration = undefined;
      expectSpecifier = false;
      continue;
    }
    if (firstDeclarationToken) {
      firstDeclarationToken = false;
      if (declaration === "import" && token === SyntaxKind.StringLiteral) {
        specifiers.add(scanner.getTokenValue());
        declaration = undefined;
        continue;
      }
      if (declaration === "import" && token === SyntaxKind.DotToken) {
        declaration = undefined;
        continue;
      }
      if (declaration === "import" && token === SyntaxKind.OpenParenToken) {
        expectSpecifier = true;
        continue;
      }
      if (
        declaration === "export" &&
        token !== SyntaxKind.TypeKeyword &&
        token !== SyntaxKind.AsteriskToken &&
        token !== SyntaxKind.OpenBraceToken
      ) {
        declaration = undefined;
        continue;
      }
    }
    if (token === SyntaxKind.FromKeyword) {
      expectSpecifier = true;
      continue;
    }
    if (
      declaration === "import" &&
      token === SyntaxKind.Identifier &&
      scanner.getTokenValue() === "require"
    ) {
      requireStage = 1;
      continue;
    }
    if (requireStage === 1) {
      requireStage = token === SyntaxKind.OpenParenToken ? 2 : 0;
      continue;
    }
    if (requireStage === 2) {
      if (token === SyntaxKind.StringLiteral) {
        specifiers.add(scanner.getTokenValue());
      }
      declaration = undefined;
      requireStage = 0;
    }
  }
  return [...specifiers];
}

function moduleSpecifiers(content: string, path: string): string[] {
  const specifiers = new Set(typeAwareModuleSpecifiers(content, path));
  try {
    const transpiler = new Bun.Transpiler({ loader: sourceLoader(path) });
    for (const imported of transpiler.scanImports(content)) {
      specifiers.add(imported.path);
    }
  } catch {
    // A component-native type or syntax gate owns malformed source syntax.
  }
  return [...specifiers].sort(comparePortableText);
}

async function gitVisibleComponentPaths(
  root: string,
  component: WorkspaceComponent,
): Promise<string[] | undefined> {
  const hasGitMetadata = await entryExists(resolve(root, ".git"));
  let temporaryGitDirectory: string | undefined;
  try {
    let gitEnvironment = sanitizedGitEnvironment();
    let prefix = ["git"];
    if (!hasGitMetadata) {
      temporaryGitDirectory = await mkdtemp(resolve(tmpdir(), "exdh-doctor-git-"));
      gitEnvironment = {
        ...gitEnvironment,
        GIT_CONFIG_GLOBAL: resolve(temporaryGitDirectory, "global-config"),
        GIT_CONFIG_NOSYSTEM: "1",
      };
      const initialize = Bun.spawn(["git", "init", "--bare", "--quiet", temporaryGitDirectory], {
        cwd: root,
        env: gitEnvironment,
        stdin: "ignore",
        stdout: "ignore",
        stderr: "ignore",
      });
      if ((await initialize.exited) !== 0) {
        return undefined;
      }
      prefix = [
        "git",
        `--git-dir=${temporaryGitDirectory}`,
        `--work-tree=${root}`,
        "-c",
        "core.bare=false",
      ];
    }
    const listed = Bun.spawn(
      [
        ...prefix,
        "ls-files",
        ...(hasGitMetadata ? ["--cached"] : []),
        "--others",
        "--exclude-per-directory=.gitignore",
        "-z",
        "--",
        component.relativeRoot,
      ],
      {
        cwd: root,
        env: gitEnvironment,
        stdin: "ignore",
        stdout: "pipe",
        stderr: "ignore",
      },
    );
    const [exitCode, output] = await Promise.all([
      listed.exited,
      new Response(listed.stdout).text(),
    ]);
    if (exitCode !== 0) {
      return undefined;
    }
    return output.split("\0").filter(Boolean).sort(comparePortableText);
  } catch {
    return undefined;
  } finally {
    if (temporaryGitDirectory !== undefined) {
      await rm(temporaryGitDirectory, { recursive: true, force: true });
    }
  }
}

async function componentLockfiles(root: string, component: WorkspaceComponent): Promise<string[]> {
  const lockfiles = new Set<string>();
  const listed = await gitVisibleComponentPaths(root, component);
  if (listed !== undefined) {
    for (const relativePath of listed) {
      if (
        COMPONENT_LOCKFILES.includes(basename(relativePath)) &&
        (await entryExists(resolve(root, relativePath)))
      ) {
        lockfiles.add(relativePath);
      }
    }
    for (const lockfile of COMPONENT_LOCKFILES) {
      const relativePath = `${component.relativeRoot}/${lockfile}`;
      if (await entryExists(resolve(root, relativePath))) {
        lockfiles.add(relativePath);
      }
    }
    return [...lockfiles].sort(comparePortableText);
  }

  async function visit(directory: string): Promise<void> {
    const entries = await readdir(directory, { withFileTypes: true });
    entries.sort((left, right) => comparePortableText(left.name, right.name));
    for (const entry of entries) {
      if (entry.isDirectory() && SKIPPED_FALLBACK_DIRECTORIES.has(entry.name)) {
        continue;
      }
      const path = resolve(directory, entry.name);
      if (entry.isDirectory()) {
        await visit(path);
      } else if (COMPONENT_LOCKFILES.includes(entry.name)) {
        lockfiles.add(relative(root, path).split(sep).join("/"));
      }
    }
  }
  await visit(component.root);
  return [...lockfiles].sort(comparePortableText);
}

async function gitSourceFiles(
  root: string,
  component: WorkspaceComponent,
  violations: Violation[],
): Promise<string[] | undefined> {
  const listed = await gitVisibleComponentPaths(root, component);
  if (listed === undefined) {
    return undefined;
  }
  const files: string[] = [];
  for (const relativePath of listed) {
    if (!SOURCE_EXTENSIONS.has(extname(relativePath))) {
      continue;
    }
    const absolutePath = resolve(root, relativePath);
    if (!isInside(component.root, absolutePath)) {
      continue;
    }
    try {
      const entry = await lstat(absolutePath);
      if (entry.isSymbolicLink()) {
        workspaceViolation(
          violations,
          "WORKSPACE-005",
          relativePath,
          "source symbolic link prevents reliable component-boundary verification",
        );
      } else if (entry.isFile()) {
        files.push(absolutePath);
      }
    } catch {
      // Git may list a tracked file deleted from the current worktree.
    }
  }
  return files;
}

async function sourceFiles(
  root: string,
  component: WorkspaceComponent,
  violations: Violation[],
): Promise<string[]> {
  const listed = await gitSourceFiles(root, component, violations);
  if (listed !== undefined) {
    return listed;
  }

  const files: string[] = [];
  async function visit(directory: string): Promise<void> {
    const entries = await readdir(directory, { withFileTypes: true });
    entries.sort((left, right) => comparePortableText(left.name, right.name));
    for (const entry of entries) {
      if (entry.isDirectory() && SKIPPED_FALLBACK_DIRECTORIES.has(entry.name)) {
        continue;
      }
      const path = resolve(directory, entry.name);
      if (entry.isDirectory()) {
        await visit(path);
      } else if (entry.isSymbolicLink() && SOURCE_EXTENSIONS.has(extname(entry.name))) {
        workspaceViolation(
          violations,
          "WORKSPACE-005",
          relative(root, path).split(sep).join("/"),
          "source symbolic link prevents reliable component-boundary verification",
        );
      } else if (entry.isFile() && SOURCE_EXTENSIONS.has(extname(entry.name))) {
        files.push(path);
      }
    }
  }
  await visit(component.root);
  return files.sort(comparePortableText);
}

function packageProvider(
  specifier: string,
  byPackageName: ReadonlyMap<string, WorkspaceComponent>,
): WorkspaceComponent | undefined {
  const names = [...byPackageName.keys()].sort(
    (left, right) => right.length - left.length || comparePortableText(left, right),
  );
  const name = names.find(
    (candidate) => specifier === candidate || specifier.startsWith(`${candidate}/`),
  );
  return name === undefined ? undefined : byPackageName.get(name);
}

function isFilesystemAbsolute(specifier: string): boolean {
  return (
    specifier.startsWith("file:") ||
    isAbsolute(specifier) ||
    /^[A-Za-z]:[\\/]/.test(specifier) ||
    specifier.startsWith("\\\\")
  );
}

async function importResolvesOutsideComponent(
  file: string,
  specifier: string,
  componentRoot: string,
): Promise<boolean> {
  const withoutQuery = specifier.split(/[?#]/, 1)[0] ?? specifier;
  const target = resolve(dirname(file), withoutQuery);
  if (!isInside(componentRoot, target)) {
    return true;
  }
  let realComponentRoot = componentRoot;
  try {
    realComponentRoot = await realpath(componentRoot);
  } catch {
    return true;
  }
  const candidates = [
    target,
    ...[...SOURCE_EXTENSIONS].map((extension) => `${target}${extension}`),
    ...[...SOURCE_EXTENSIONS].map((extension) => resolve(target, `index${extension}`)),
  ];
  for (const candidate of candidates) {
    if (!(await entryExists(candidate))) {
      continue;
    }
    try {
      return !isInside(realComponentRoot, await realpath(candidate));
    } catch {
      return true;
    }
  }
  return false;
}

async function validateSourceImports(
  root: string,
  components: WorkspaceComponent[],
  byPackageName: ReadonlyMap<string, WorkspaceComponent>,
  rootPackageName: string | undefined,
  violations: Violation[],
): Promise<void> {
  for (const consumer of components) {
    for (const file of await sourceFiles(root, consumer, violations)) {
      const path = relative(root, file).split(sep).join("/");
      let content: string;
      try {
        content = await readFile(file, "utf8");
      } catch (error) {
        workspaceViolation(
          violations,
          "WORKSPACE-005",
          path,
          `source file cannot be inspected: ${errorMessage(error)}`,
        );
        continue;
      }
      for (const specifier of moduleSpecifiers(content, file)) {
        if (isFilesystemAbsolute(specifier)) {
          workspaceViolation(
            violations,
            "WORKSPACE-005",
            path,
            `absolute filesystem import is not a portable component surface: ${specifier}`,
          );
          continue;
        }
        if (specifier.startsWith(".")) {
          if (await importResolvesOutsideComponent(file, specifier, consumer.root)) {
            workspaceViolation(
              violations,
              "WORKSPACE-005",
              path,
              `relative import escapes component root: ${specifier}`,
            );
          }
          continue;
        }
        if (
          rootPackageName !== undefined &&
          (specifier === rootPackageName || specifier.startsWith(`${rootPackageName}/`))
        ) {
          workspaceViolation(
            violations,
            "WORKSPACE-004",
            path,
            `component source must not import the root governance package: ${specifier}`,
          );
          continue;
        }
        const provider = packageProvider(specifier, byPackageName);
        if (provider === undefined || provider.name === undefined) {
          continue;
        }
        if (provider !== consumer && !consumer.dependencies.has(provider.name)) {
          workspaceViolation(
            violations,
            "WORKSPACE-003",
            path,
            `imported workspace package is not declared as a dependency: ${provider.name}`,
          );
        }
        if (provider !== consumer) {
          const forbidden = forbiddenDependencyReason(consumer, provider);
          if (forbidden !== undefined) {
            workspaceViolation(violations, "WORKSPACE-004", path, `${forbidden}: ${provider.name}`);
          }
        }
        if (!isExported(provider, specifier)) {
          workspaceViolation(
            violations,
            "WORKSPACE-005",
            path,
            `import bypasses the provider's declared exports: ${specifier}`,
          );
        }
      }
    }
  }
}

export async function checkWorkspaceRules(root: string): Promise<Violation[]> {
  const absoluteRoot = resolve(root);
  const violations: Violation[] = [];
  const rootPackage = await loadRootPackage(absoluteRoot, violations);
  const components = await discoverWorkspaceComponents(absoluteRoot, violations);
  await validateSingleLockfile(absoluteRoot, components, violations);
  const byPackageName = validateComponentPackages(components, rootPackage?.name, violations);
  await validateExportContainment(components, violations);
  await validateWorkspaceDependencies(rootPackage, components, byPackageName, violations);
  validateTechnicalPackageCycles(components, byPackageName, violations);
  await validateSourceImports(
    absoluteRoot,
    components,
    byPackageName,
    rootPackage?.name,
    violations,
  );
  return violations.sort(
    (left, right) =>
      comparePortableText(left.rule, right.rule) ||
      comparePortableText(left.path, right.path) ||
      comparePortableText(left.message, right.message),
  );
}
