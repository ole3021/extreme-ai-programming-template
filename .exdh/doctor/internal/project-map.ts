import { lstat, readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { comparePortableText } from "./component-checks.ts";
import { parseJsonWithUniqueKeys } from "./strict-json.ts";
import type {
  DoctorProjectMap,
  ProjectComponent,
  ProjectComponentKind,
  ProjectDependency,
  ProjectExport,
  ProjectPackageManifest,
} from "./types.ts";

interface ProjectArea {
  root: string;
  kind: ProjectComponentKind;
}

const PROJECT_AREAS: ProjectArea[] = [
  { root: "apps", kind: "app" },
  { root: "contexts", kind: "context" },
  { root: "contracts", kind: "contract" },
  { root: "packages", kind: "technical-package" },
];

const DEPENDENCY_FIELDS = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function entryKind(path: string): Promise<"directory" | "file" | "missing" | "other"> {
  try {
    const entry = await lstat(path);
    if (entry.isSymbolicLink()) {
      return "other";
    }
    if (entry.isDirectory()) {
      return "directory";
    }
    if (entry.isFile()) {
      return "file";
    }
    return "other";
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
    if (code === "ENOENT" || code === "ENOTDIR") {
      return "missing";
    }
    throw error;
  }
}

function exportTargets(value: unknown): string[] {
  if (typeof value === "string") {
    return [value];
  }
  if (Array.isArray(value)) {
    return [...new Set(value.flatMap(exportTargets))].sort(comparePortableText);
  }
  if (isRecord(value)) {
    return [...new Set(Object.values(value).flatMap(exportTargets))].sort(comparePortableText);
  }
  return [];
}

function packageExports(value: unknown): ProjectExport[] {
  if (value === undefined) {
    return [];
  }
  if (!isRecord(value)) {
    return [{ subpath: ".", targets: exportTargets(value) }];
  }
  const keys = Object.keys(value);
  if (keys.length === 0) {
    return [];
  }
  const subpaths = keys.filter((key) => key === "." || key.startsWith("./"));
  if (subpaths.length === 0) {
    return [{ subpath: ".", targets: exportTargets(value) }];
  }
  return subpaths
    .sort(comparePortableText)
    .map((subpath) => ({ subpath, targets: exportTargets(value[subpath]) }));
}

function dependencies(value: Record<string, unknown>): ProjectDependency[] {
  const result: ProjectDependency[] = [];
  for (const field of DEPENDENCY_FIELDS) {
    const declarations = value[field];
    if (!isRecord(declarations)) {
      continue;
    }
    for (const [name, version] of Object.entries(declarations)) {
      if (typeof version === "string") {
        result.push({ field, name, version });
      }
    }
  }
  return result.sort(
    (left, right) =>
      comparePortableText(left.name, right.name) || comparePortableText(left.field, right.field),
  );
}

async function packageManifest(
  repositoryRoot: string,
  componentPath: string,
): Promise<ProjectPackageManifest> {
  const path = `${componentPath}/package.json`;
  const absolutePath = resolve(repositoryRoot, path);
  const kind = await entryKind(absolutePath);
  if (kind === "missing") {
    return { path, status: "absent", exports: [], dependencies: [] };
  }
  if (kind !== "file") {
    return { path, status: "invalid", exports: [], dependencies: [] };
  }

  try {
    const value = parseJsonWithUniqueKeys(await readFile(absolutePath, "utf8"));
    if (!isRecord(value)) {
      return { path, status: "invalid", exports: [], dependencies: [] };
    }
    const scripts = isRecord(value.scripts) ? value.scripts : undefined;
    const checkScript = scripts?.check;
    return {
      path,
      status: "valid",
      ...(typeof value.name === "string" ? { name: value.name } : {}),
      exports: packageExports(value.exports),
      dependencies: dependencies(value),
      ...(typeof checkScript === "string" && checkScript.trim().length > 0 ? { checkScript } : {}),
    };
  } catch {
    return { path, status: "invalid", exports: [], dependencies: [] };
  }
}

async function component(
  repositoryRoot: string,
  area: ProjectArea,
  name: string,
): Promise<ProjectComponent> {
  const path = `${area.root}/${name}`;
  const package_ = await packageManifest(repositoryRoot, path);
  const checkSources: string[] = [];
  if (package_.checkScript !== undefined) {
    checkSources.push(`${package_.path}#scripts.check`);
  }
  const checksPath = `${path}/checks.json`;
  if ((await entryKind(resolve(repositoryRoot, checksPath))) === "file") {
    checkSources.push(checksPath);
  }
  const domainModelPath = `${path}/domain/model.md`;
  const domainModel =
    area.kind === "context" &&
    (await entryKind(resolve(repositoryRoot, domainModelPath))) === "file"
      ? domainModelPath
      : undefined;

  return {
    kind: area.kind,
    name,
    path,
    package: package_,
    checkSources,
    ...(domainModel === undefined ? {} : { domainModel }),
  };
}

export async function buildProjectMap(repositoryRoot: string): Promise<DoctorProjectMap> {
  const components: ProjectComponent[] = [];
  for (const area of PROJECT_AREAS) {
    const areaRoot = resolve(repositoryRoot, area.root);
    if ((await entryKind(areaRoot)) !== "directory") {
      continue;
    }
    const entries = await readdir(areaRoot, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        components.push(await component(repositoryRoot, area, entry.name));
      }
    }
  }
  components.sort((left, right) => comparePortableText(left.path, right.path));
  return { components };
}
