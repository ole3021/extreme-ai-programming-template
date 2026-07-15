import type { Stats } from "node:fs";
import { lstat, mkdtemp, readdir, readFile, realpath, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, extname, isAbsolute, relative, resolve, sep } from "node:path";
import { COMPONENT_AREAS, type ComponentArea, loadComponentChecks } from "./component-checks.ts";
import { type DomainLanguage, loadExdhConfig } from "./exdh-config.ts";
import { parseJsonWithUniqueKeys } from "./strict-json.ts";

export interface Violation {
  rule: string;
  path: string;
  message: string;
}

interface RequiredPath {
  path: string;
  kind: "file" | "directory";
}

interface RegisteredRootEntry {
  path: string;
  kind: "file" | "directory";
  purpose: string;
}

const REQUIRED_PATHS: RequiredPath[] = [
  { path: ".gitignore", kind: "file" },
  { path: "AGENTS.md", kind: "file" },
  { path: "README.md", kind: "file" },
  { path: "package.json", kind: "file" },
  { path: ".agents", kind: "directory" },
  { path: ".agents/skills", kind: "directory" },
  { path: ".agents/skills/exdh-core", kind: "directory" },
  { path: ".agents/skills/exdh-core/SKILL.md", kind: "file" },
  { path: ".agents/skills/exdh-core/agents", kind: "directory" },
  { path: ".agents/skills/exdh-core/agents/openai.yaml", kind: "file" },
  { path: ".agents/skills/exdh-feature", kind: "directory" },
  { path: ".agents/skills/exdh-feature/SKILL.md", kind: "file" },
  { path: ".agents/skills/exdh-feature/agents", kind: "directory" },
  { path: ".agents/skills/exdh-feature/agents/openai.yaml", kind: "file" },
  { path: ".agents/skills/exdh-doctor", kind: "directory" },
  { path: ".agents/skills/exdh-doctor/SKILL.md", kind: "file" },
  { path: ".agents/skills/exdh-doctor/agents", kind: "directory" },
  { path: ".agents/skills/exdh-doctor/agents/openai.yaml", kind: "file" },
  { path: ".agents/skills/exdh-evolve", kind: "directory" },
  { path: ".agents/skills/exdh-evolve/SKILL.md", kind: "file" },
  { path: ".agents/skills/exdh-evolve/agents", kind: "directory" },
  { path: ".agents/skills/exdh-evolve/agents/openai.yaml", kind: "file" },
  { path: ".exdh", kind: "directory" },
  { path: ".exdh/doctor", kind: "directory" },
  { path: ".exdh/doctor/cli.ts", kind: "file" },
];

const OPTIONAL_STANDARD_ROOT_ENTRY_KINDS = new Map<string, "file" | "git">([
  [".git", "git"],
  ["README_ZH_CN.md", "file"],
  ["biome.json", "file"],
]);

const PORTABLE_COMPONENT_NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const WINDOWS_RESERVED_COMPONENT_NAME = /^(?:aux|con|nul|prn|com[1-9]|lpt[1-9])$/i;
const FORBIDDEN_TECHNICAL_PACKAGE_NAMES = new Set(["common", "helpers", "shared", "utils"]);
const STANDARD_ROOT_ENTRIES = new Set([
  ".git",
  ".agents",
  ".exdh",
  ".gitignore",
  "AGENTS.md",
  "ExDH.json",
  "README.md",
  "README_ZH_CN.md",
  "package.json",
  "bun.lock",
  "biome.json",
  "apps",
  "contexts",
  "contracts",
  "packages",
]);
const NORMALIZED_STANDARD_ROOT_ENTRIES = new Set(
  [...STANDARD_ROOT_ENTRIES].map((entry) => entry.toLowerCase()),
);
const ROOT_OWNERSHIP_PATH = ".exdh/root-ownership.json";
const ROOT_MANIFEST_KEYS = new Set(["entries", "schemaVersion"]);
const ROOT_ENTRY_KEYS = new Set(["kind", "path", "purpose"]);
const DISTRIBUTION_MANIFEST_KEYS = new Set([
  "artifactId",
  "compatibilityCheckIds",
  "externalConsumers",
  "schemaVersion",
]);
const EXTERNAL_CONSUMER_KEYS = new Set(["evidence", "id"]);
const CONSUMER_EVIDENCE_KEYS = new Set(["kind", "ref"]);
const UNSAFE_PURPOSE_CHARACTER = /[\u061c\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069]/;
const SKIPPED_DIRECTORY_NAMES = new Set([".git", "node_modules"]);
const ALLOWED_COMPONENT_ROOT_FILES = new Set([".DS_Store"]);
const INLINE_MARKDOWN_LINK =
  /(!?)\[[^\]\n]*]\(\s*(<[^>\n]*>|(?:\\.|[^()\s]|\([^()\n]*\))+)(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*\)/g;
const REFERENCE_DEFINITION = /^[ \t]{0,3}\[([^\]\n]+)]:[ \t]*(<[^>\n]+>|\S+)(?:[ \t]+.*)?$/gm;
const REFERENCE_LINK = /(!?)\[([^\]\n]+)]\[([^\]\n]*)]/g;
const SHORTCUT_REFERENCE = /(?<!!)\[([^\]\n]+)](?![[(:])/g;

function containsControlCharacter(value: string): boolean {
  for (const character of value) {
    const code = character.charCodeAt(0);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

interface ParsedMarkdownLinks {
  destinations: string[];
  ordinaryDestinations: string[];
  undefinedReferences: string[];
}

interface DistributionManifestResult {
  externalConsumerCount: number;
  present: boolean;
}

type ConsumerEvidenceValidation = { valid: true } | { error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function existingKind(
  absolutePath: string,
): Promise<"file" | "directory" | "other" | "missing"> {
  try {
    const entry = await stat(absolutePath);
    if (entry.isFile()) {
      return "file";
    }
    if (entry.isDirectory()) {
      return "directory";
    }
    return "other";
  } catch (error) {
    const errorCode =
      typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
    if (error instanceof Error && (errorCode === "ENOENT" || errorCode === "ENOTDIR")) {
      return "missing";
    }
    throw error;
  }
}

async function isSymbolicLink(path: string): Promise<boolean> {
  try {
    return (await lstat(path)).isSymbolicLink();
  } catch (error) {
    const errorCode =
      typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
    if (errorCode === "ENOENT" || errorCode === "ENOTDIR") {
      return false;
    }
    throw error;
  }
}

async function directChildDirectories(absoluteRoot: string): Promise<string[]> {
  const entries = await readdir(absoluteRoot, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

async function markdownFiles(
  absoluteRoot: string,
  ignoredTopLevelDirectories: Set<string> = new Set(),
): Promise<string[]> {
  const gitMetadataKind = await existingKind(resolve(absoluteRoot, ".git"));
  if (gitMetadataKind === "directory" || gitMetadataKind === "file") {
    const listed = Bun.spawn(
      ["git", "ls-files", "--cached", "--others", "--exclude-standard", "-z"],
      {
        cwd: absoluteRoot,
        env: sanitizedGitEnvironment(),
        stdin: "ignore",
        stdout: "pipe",
        stderr: "ignore",
      },
    );
    const [exitCode, output] = await Promise.all([
      listed.exited,
      new Response(listed.stdout).text(),
    ]);
    if (exitCode === 0) {
      const visibleMarkdown: string[] = [];
      for (const path of output.split("\0").filter(Boolean).sort()) {
        if (!path.endsWith(".md")) {
          continue;
        }
        const absolutePath = resolve(absoluteRoot, path);
        if (
          (await existingKind(absolutePath)) === "file" &&
          !(await isSymbolicLink(absolutePath))
        ) {
          visibleMarkdown.push(absolutePath);
        }
      }
      return visibleMarkdown;
    }
  }

  const discovered: string[] = [];

  async function visit(directory: string): Promise<void> {
    const entries = await readdir(directory, { withFileTypes: true });
    entries.sort((left, right) => left.name.localeCompare(right.name));

    for (const entry of entries) {
      if (
        entry.isDirectory() &&
        (SKIPPED_DIRECTORY_NAMES.has(entry.name) ||
          (directory === absoluteRoot && ignoredTopLevelDirectories.has(entry.name)))
      ) {
        continue;
      }

      const entryPath = resolve(directory, entry.name);
      if (entry.isDirectory()) {
        await visit(entryPath);
      } else if (entry.isFile() && extname(entry.name) === ".md") {
        discovered.push(entryPath);
      }
    }
  }

  await visit(absoluteRoot);
  return discovered;
}

function localLinkDestination(rawDestination: string): string | undefined {
  const trimmed = rawDestination.trim();
  if (trimmed.length === 0 || trimmed.startsWith("#")) {
    return undefined;
  }

  const withoutOptionalTitle = trimmed.startsWith("<")
    ? trimmed.slice(1, trimmed.indexOf(">"))
    : (trimmed.match(/^\S+/)?.[0] ?? trimmed);

  if (isNonPortableAbsolutePath(withoutOptionalTitle)) {
    return withoutOptionalTitle;
  }

  if (/^[a-z][a-z0-9+.-]*:/i.test(withoutOptionalTitle)) {
    return undefined;
  }

  return withoutOptionalTitle.split(/[?#]/, 1)[0];
}

function isNonPortableAbsolutePath(path: string): boolean {
  return (
    isAbsolute(path) ||
    /^[a-z]:[\\/]/i.test(path) ||
    path.startsWith("\\\\") ||
    path.startsWith("//")
  );
}

function normalizeReferenceLabel(label: string): string {
  return label.trim().replace(/\s+/g, " ").toLowerCase();
}

function removeMarkdownCode(content: string): string {
  let fenceCharacter: string | undefined;
  let fenceLength = 0;

  return content
    .split("\n")
    .map((line) => {
      const fence = line.match(/^[ \t]{0,3}(`{3,}|~{3,})/);
      if (fence !== null) {
        const marker = fence[1] ?? "";
        const character = marker[0];
        if (fenceCharacter === undefined) {
          fenceCharacter = character;
          fenceLength = marker.length;
          return "";
        }
        if (character === fenceCharacter && marker.length >= fenceLength) {
          fenceCharacter = undefined;
          fenceLength = 0;
        }
        return "";
      }

      if (fenceCharacter !== undefined) {
        return "";
      }

      return line.replace(/(`+)(.*?)\1/g, (code) => " ".repeat(code.length));
    })
    .join("\n");
}

function parseMarkdownLinks(content: string): ParsedMarkdownLinks {
  const withoutCode = removeMarkdownCode(content);
  const references = new Map<string, string>();
  const destinations: string[] = [];
  const ordinaryDestinations: string[] = [];
  const undefinedReferences: string[] = [];

  REFERENCE_DEFINITION.lastIndex = 0;
  for (const match of withoutCode.matchAll(REFERENCE_DEFINITION)) {
    const label = match[1];
    const destination = match[2];
    if (label !== undefined && destination !== undefined) {
      references.set(normalizeReferenceLabel(label), destination);
    }
  }

  INLINE_MARKDOWN_LINK.lastIndex = 0;
  for (const match of withoutCode.matchAll(INLINE_MARKDOWN_LINK)) {
    const marker = match[1];
    const destination = match[2];
    if (destination !== undefined) {
      destinations.push(destination);
      if (marker !== "!") {
        ordinaryDestinations.push(destination);
      }
    }
  }

  const usedReferenceLabels = new Set<string>();
  const ordinaryReferenceLabels = new Set<string>();
  REFERENCE_LINK.lastIndex = 0;
  for (const match of withoutCode.matchAll(REFERENCE_LINK)) {
    const marker = match[1];
    const text = match[2];
    const explicitLabel = match[3];
    if (text === undefined || explicitLabel === undefined) {
      continue;
    }
    const label = normalizeReferenceLabel(explicitLabel || text);
    usedReferenceLabels.add(label);
    if (marker !== "!") {
      ordinaryReferenceLabels.add(label);
    }
  }

  REFERENCE_LINK.lastIndex = 0;
  const withoutExplicitReferences = withoutCode.replace(REFERENCE_LINK, (reference) =>
    " ".repeat(reference.length),
  );
  SHORTCUT_REFERENCE.lastIndex = 0;
  for (const match of withoutExplicitReferences.matchAll(SHORTCUT_REFERENCE)) {
    const label = match[1];
    if (label !== undefined) {
      const normalized = normalizeReferenceLabel(label);
      if (references.has(normalized)) {
        usedReferenceLabels.add(normalized);
        ordinaryReferenceLabels.add(normalized);
      }
    }
  }

  for (const label of usedReferenceLabels) {
    const destination = references.get(label);
    if (destination === undefined) {
      undefinedReferences.push(label);
    } else {
      destinations.push(destination);
    }
  }

  for (const label of ordinaryReferenceLabels) {
    const destination = references.get(label);
    if (destination !== undefined) {
      ordinaryDestinations.push(destination);
    }
  }

  return {
    destinations: [...new Set(destinations)],
    ordinaryDestinations: [...new Set(ordinaryDestinations)],
    undefinedReferences: [...new Set(undefinedReferences)].sort(),
  };
}

function localLinkDestinations(content: string): string[] {
  return parseMarkdownLinks(content)
    .ordinaryDestinations.map(localLinkDestination)
    .filter((destination): destination is string => destination !== undefined);
}

function isPortableComponentName(name: string): boolean {
  return PORTABLE_COMPONENT_NAME.test(name) && !WINDOWS_RESERVED_COMPONENT_NAME.test(name);
}

function isWindowsReservedRootName(name: string): boolean {
  const stem = name.split(".", 1)[0] ?? "";
  return WINDOWS_RESERVED_COMPONENT_NAME.test(stem);
}

function sectionBody(content: string, heading: string): string | undefined {
  const lines = removeMarkdownCode(content).split("\n");
  const headings = lines.map((line) => {
    const match = line.match(/^ {0,3}(#{1,6})(?:[ \t]+|$)(.*)$/);
    if (match === null) {
      return undefined;
    }
    const marker = match[1] ?? "";
    const rawText = match[2] ?? "";
    return {
      level: marker.length,
      text: rawText.replace(/[ \t]+#+[ \t]*$/, "").trim(),
    };
  });
  const start = headings.findIndex(
    (candidate) => candidate?.level === 2 && candidate.text === heading,
  );
  if (start < 0) {
    return undefined;
  }

  const nextSection = headings.findIndex(
    (candidate, index) => index > start && candidate !== undefined && candidate.level <= 2,
  );
  return lines.slice(start + 1, nextSection < 0 ? undefined : nextSection).join("\n");
}

function isPathInside(parent: string, candidate: string): boolean {
  const pathFromParent = relative(parent, candidate);
  return (
    pathFromParent === "" ||
    (!pathFromParent.startsWith(`..${sep}`) &&
      pathFromParent !== ".." &&
      !isAbsolute(pathFromParent))
  );
}

function repositoryRelativePath(root: string, absolutePath: string): string {
  return relative(root, absolutePath).split(sep).join("/");
}

function sortedViolations(violations: Violation[]): Violation[] {
  return violations.sort(
    (left, right) =>
      left.rule.localeCompare(right.rule) ||
      left.path.localeCompare(right.path) ||
      left.message.localeCompare(right.message),
  );
}

function hasUnsafeSymbolicLink(violations: Violation[]): boolean {
  return violations.some((violation) => violation.rule === "CORE-005");
}

async function checkRequiredPaths(root: string, violations: Violation[]): Promise<void> {
  for (const required of REQUIRED_PATHS) {
    if (await isSymbolicLink(resolve(root, required.path))) {
      violations.push({
        rule: "CORE-005",
        path: required.path,
        message: "governance entrypoints must not be symbolic links",
      });
      continue;
    }
    const kind = await existingKind(resolve(root, required.path));
    if (kind !== required.kind) {
      violations.push({
        rule: "CORE-001",
        path: required.path,
        message: `expected ${required.kind}, found ${kind}`,
      });
    }
  }
}

async function checkOptionalStandardRootEntries(
  root: string,
  violations: Violation[],
): Promise<void> {
  for (const [path, expectedKind] of OPTIONAL_STANDARD_ROOT_ENTRY_KINDS) {
    const absolutePath = resolve(root, path);
    if (await isSymbolicLink(absolutePath)) {
      violations.push({
        rule: "CORE-005",
        path,
        message: "standard root entries must not be symbolic links",
      });
      continue;
    }
    const kind = await existingKind(absolutePath);
    if (kind === "missing") {
      continue;
    }
    if (expectedKind === "git") {
      if (kind !== "file" && kind !== "directory") {
        violations.push({
          rule: "CORE-001",
          path,
          message: `expected file or directory, found ${kind}`,
        });
      }
    } else if (kind !== expectedKind) {
      violations.push({
        rule: "CORE-001",
        path,
        message: `expected ${expectedKind}, found ${kind}`,
      });
    }
  }
}

function rootManifestViolation(violations: Violation[], path: string, message: string): void {
  violations.push({ rule: "CORE-006", path, message });
}

async function loadRootOwnershipEntries(
  root: string,
  ignoredRootEntries: ReadonlySet<string>,
  violations: Violation[],
): Promise<{ entries: Map<string, RegisteredRootEntry>; valid: boolean }> {
  const manifestPath = resolve(root, ROOT_OWNERSHIP_PATH);
  try {
    const entry = await lstat(manifestPath);
    if (entry.isSymbolicLink()) {
      violations.push({
        rule: "CORE-005",
        path: ROOT_OWNERSHIP_PATH,
        message: "root ownership configuration must not be a symbolic link",
      });
      return { entries: new Map(), valid: false };
    }
    if (!entry.isFile()) {
      rootManifestViolation(violations, ROOT_OWNERSHIP_PATH, "expected a regular file");
      return { entries: new Map(), valid: false };
    }
  } catch (error) {
    const errorCode =
      typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
    if (errorCode === "ENOENT" || errorCode === "ENOTDIR") {
      return { entries: new Map(), valid: true };
    }
    throw error;
  }

  let value: unknown;
  try {
    value = parseJsonWithUniqueKeys(await readFile(manifestPath, "utf8"));
  } catch (error) {
    rootManifestViolation(
      violations,
      ROOT_OWNERSHIP_PATH,
      `invalid JSON: ${error instanceof Error ? error.message : String(error)}`,
    );
    return { entries: new Map(), valid: false };
  }

  if (!isRecord(value)) {
    rootManifestViolation(violations, ROOT_OWNERSHIP_PATH, "expected a JSON object");
    return { entries: new Map(), valid: false };
  }

  let valid = true;
  for (const key of Object.keys(value).sort()) {
    if (!ROOT_MANIFEST_KEYS.has(key)) {
      valid = false;
      rootManifestViolation(violations, `${ROOT_OWNERSHIP_PATH}.${key}`, "unknown property");
    }
  }
  if (value.schemaVersion !== 1) {
    valid = false;
    rootManifestViolation(
      violations,
      `${ROOT_OWNERSHIP_PATH}.schemaVersion`,
      "expected schemaVersion 1",
    );
  }
  if (!Array.isArray(value.entries) || value.entries.length === 0) {
    rootManifestViolation(
      violations,
      `${ROOT_OWNERSHIP_PATH}.entries`,
      "expected a non-empty array; omit the file when there are no custom root entries",
    );
    return { entries: new Map(), valid: false };
  }

  const entries = new Map<string, RegisteredRootEntry>();
  const normalizedPaths = new Set<string>();
  const normalizedIgnoredRootEntries = new Set(
    [...ignoredRootEntries].map((entry) => entry.toLowerCase()),
  );
  for (const [index, rawEntry] of value.entries.entries()) {
    const location = `${ROOT_OWNERSHIP_PATH}.entries[${index}]`;
    if (!isRecord(rawEntry)) {
      valid = false;
      rootManifestViolation(violations, location, "expected an object");
      continue;
    }
    for (const key of Object.keys(rawEntry).sort()) {
      if (!ROOT_ENTRY_KEYS.has(key)) {
        valid = false;
        rootManifestViolation(violations, `${location}.${key}`, "unknown property");
      }
    }

    const path = typeof rawEntry.path === "string" ? rawEntry.path : "";
    const pathIsPortable =
      path.length > 0 &&
      !containsControlCharacter(path) &&
      !path.includes("/") &&
      !path.includes("\\") &&
      /^[A-Za-z0-9._-]+$/.test(path) &&
      path !== "." &&
      path !== ".." &&
      !path.endsWith(".") &&
      !isWindowsReservedRootName(path);
    let pathIsValid = pathIsPortable;
    if (!pathIsPortable) {
      valid = false;
      rootManifestViolation(
        violations,
        `${location}.path`,
        "expected one non-reserved root-level name",
      );
    } else if (NORMALIZED_STANDARD_ROOT_ENTRIES.has(path.toLowerCase())) {
      valid = false;
      pathIsValid = false;
      rootManifestViolation(
        violations,
        `${location}.path`,
        "standard root entries are built in and must not be declared",
      );
    } else if (normalizedIgnoredRootEntries.has(path.toLowerCase())) {
      valid = false;
      pathIsValid = false;
      rootManifestViolation(
        violations,
        `${location}.path`,
        "Git-ignored local root entries must not be declared",
      );
    }

    const kind = rawEntry.kind;
    if (kind !== "file" && kind !== "directory") {
      valid = false;
      rootManifestViolation(violations, `${location}.kind`, "expected 'file' or 'directory'");
    }

    const purpose = rawEntry.purpose;
    if (
      typeof purpose !== "string" ||
      purpose.trim().length === 0 ||
      containsControlCharacter(purpose) ||
      UNSAFE_PURPOSE_CHARACTER.test(purpose)
    ) {
      valid = false;
      rootManifestViolation(
        violations,
        `${location}.purpose`,
        "expected a non-empty single-line purpose",
      );
    }

    if (
      pathIsValid &&
      (kind === "file" || kind === "directory") &&
      typeof purpose === "string" &&
      purpose.trim().length > 0 &&
      !containsControlCharacter(purpose) &&
      !UNSAFE_PURPOSE_CHARACTER.test(purpose)
    ) {
      const normalizedPath = path.toLowerCase();
      if (normalizedPaths.has(normalizedPath)) {
        valid = false;
        rootManifestViolation(
          violations,
          `${location}.path`,
          `duplicate or case-colliding root entry: ${path}`,
        );
      } else {
        normalizedPaths.add(normalizedPath);
        entries.set(path, { path, kind, purpose });
      }
    }
  }

  for (const entry of entries.values()) {
    const absolutePath = resolve(root, entry.path);
    let entryStat: Stats;
    try {
      entryStat = await lstat(absolutePath);
    } catch (error) {
      const errorCode =
        typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
      if (errorCode === "ENOENT" || errorCode === "ENOTDIR") {
        valid = false;
        rootManifestViolation(violations, entry.path, "registered root entry is missing");
        continue;
      }
      throw error;
    }
    if (entryStat.isSymbolicLink()) {
      valid = false;
      violations.push({
        rule: "CORE-005",
        path: entry.path,
        message: "registered root entries must not be symbolic links",
      });
      continue;
    }
    const actualKind = entryStat.isFile()
      ? "file"
      : entryStat.isDirectory()
        ? "directory"
        : "other";
    if (actualKind !== entry.kind) {
      valid = false;
      rootManifestViolation(
        violations,
        entry.path,
        `registered as ${entry.kind}, found ${actualKind}`,
      );
    }
  }

  return { entries, valid };
}

async function ignoredRootEntriesWithoutMetadata(root: string): Promise<Set<string>> {
  const temporaryGitDirectory = await mkdtemp(resolve(tmpdir(), "exdh-doctor-git-"));
  const gitEnvironment = {
    ...sanitizedGitEnvironment(),
    GIT_CONFIG_GLOBAL: resolve(temporaryGitDirectory, "global-config"),
    GIT_CONFIG_NOSYSTEM: "1",
  };
  try {
    const initialize = Bun.spawn(["git", "init", "--bare", "--quiet", temporaryGitDirectory], {
      cwd: root,
      env: gitEnvironment,
      stdin: "ignore",
      stdout: "ignore",
      stderr: "ignore",
    });
    if ((await initialize.exited) !== 0) {
      return new Set();
    }

    const entries = await readdir(root, { withFileTypes: true });
    const check = Bun.spawn(
      [
        "git",
        `--git-dir=${temporaryGitDirectory}`,
        `--work-tree=${root}`,
        "-c",
        "core.bare=false",
        "check-ignore",
        "--no-index",
        "--stdin",
        "-z",
      ],
      {
        cwd: root,
        env: gitEnvironment,
        stdin: "pipe",
        stdout: "pipe",
        stderr: "ignore",
      },
    );
    check.stdin.write(`${entries.map((entry) => entry.name).join("\0")}\0`);
    check.stdin.end();
    const [exitCode, output] = await Promise.all([check.exited, new Response(check.stdout).text()]);
    if (exitCode !== 0 && exitCode !== 1) {
      return new Set();
    }
    return new Set(output.split("\0").filter(Boolean));
  } catch {
    // Without Git, ignored ownership cannot be proven. Keep the result
    // conservative so an undeclared root entry is never silently accepted.
    return new Set();
  } finally {
    await rm(temporaryGitDirectory, { recursive: true, force: true });
  }
}

export function sanitizedGitEnvironment(
  environment: Record<string, string | undefined> = process.env,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(environment).filter(
      (entry): entry is [string, string] =>
        entry[1] !== undefined && !entry[0].toUpperCase().startsWith("GIT_"),
    ),
  );
}

async function gitIgnoredRootEntries(root: string): Promise<Set<string>> {
  const ignored = await ignoredRootEntriesWithoutMetadata(root);
  try {
    await lstat(resolve(root, ".git"));
  } catch (error) {
    const errorCode =
      typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
    if (errorCode === "ENOENT" || errorCode === "ENOTDIR") {
      return ignored;
    }
    throw error;
  }

  let hasGitMetadata = false;
  const gitEnvironment = sanitizedGitEnvironment();
  try {
    const probe = Bun.spawn(["git", "rev-parse", "--is-inside-work-tree"], {
      cwd: root,
      env: gitEnvironment,
      stdin: "ignore",
      stdout: "ignore",
      stderr: "ignore",
    });
    hasGitMetadata = (await probe.exited) === 0;
  } catch {
    hasGitMetadata = false;
  }

  if (!hasGitMetadata) {
    return ignored;
  }

  try {
    const tracked = Bun.spawn(["git", "ls-files", "--cached", "-z"], {
      cwd: root,
      env: gitEnvironment,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "ignore",
    });
    const [trackedExitCode, trackedPaths] = await Promise.all([
      tracked.exited,
      new Response(tracked.stdout).text(),
    ]);
    if (trackedExitCode !== 0) {
      return new Set();
    }
    const trackedRootEntries = new Set(
      trackedPaths
        .split("\0")
        .filter(Boolean)
        .map((path) => path.split("/", 1)[0] ?? path),
    );
    for (const path of trackedRootEntries) {
      ignored.delete(path);
    }
  } catch {
    return new Set();
  }
  return ignored;
}

async function checkRootOwnership(root: string, violations: Violation[]): Promise<Set<string>> {
  const ignoredEntries = await gitIgnoredRootEntries(root);
  const registered = await loadRootOwnershipEntries(root, ignoredEntries, violations);
  if (!registered.valid) {
    return ignoredEntries;
  }

  const entries = await readdir(root, { withFileTypes: true });
  for (const entry of entries) {
    if (
      STANDARD_ROOT_ENTRIES.has(entry.name) ||
      registered.entries.has(entry.name) ||
      ignoredEntries.has(entry.name)
    ) {
      continue;
    }

    violations.push({
      rule: "CORE-002",
      path: entry.name,
      message:
        "non-standard root entry must be declared in .exdh/root-ownership.json or ignored by Git",
    });
  }
  return ignoredEntries;
}

async function checkComponentArea(
  root: string,
  area: ComponentArea,
  violations: Violation[],
): Promise<void> {
  const componentRoot = resolve(root, area.componentRoot);
  const componentRootKind = await existingKind(componentRoot);
  const componentRootIsLink = await isSymbolicLink(componentRoot);

  if (componentRootIsLink) {
    violations.push({
      rule: "CORE-005",
      path: area.componentRoot,
      message: "component area roots must not be symbolic links",
    });
    return;
  }

  if (componentRootKind === "missing") {
    return;
  }

  if (componentRootKind !== "directory") {
    violations.push({
      rule: "CORE-004",
      path: area.componentRoot,
      message: `optional ${area.label} area must be a directory when present`,
    });
    return;
  }

  const components = await directChildDirectories(componentRoot);
  if (components.length === 0) {
    violations.push({
      rule: "CORE-004",
      path: area.componentRoot,
      message: `optional ${area.label} area must contain a component or remain absent`,
    });
  }

  const rootEntries = await readdir(componentRoot, { withFileTypes: true });
  for (const entry of rootEntries) {
    if (entry.isDirectory() || (entry.isFile() && ALLOWED_COMPONENT_ROOT_FILES.has(entry.name))) {
      continue;
    }

    violations.push({
      rule: "CORE-003",
      path: `${area.componentRoot}/${entry.name}`,
      message: entry.isSymbolicLink()
        ? "component navigation roots must not contain symbolic links"
        : "component area roots may contain only component directories",
    });
  }

  for (const component of components) {
    if (!isPortableComponentName(component)) {
      violations.push({
        rule: "NAME-001",
        path: `${area.componentRoot}/${component}`,
        message: `${area.label} names must use portable kebab-case`,
      });
    } else if (
      area.componentRoot === "packages" &&
      FORBIDDEN_TECHNICAL_PACKAGE_NAMES.has(component)
    ) {
      violations.push({
        rule: "NAME-002",
        path: `${area.componentRoot}/${component}`,
        message: "reserved generic technical-package bucket name is forbidden",
      });
    }
  }
}

async function checkExdhRoot(root: string, violations: Violation[]): Promise<void> {
  const exdhRoot = resolve(root, ".exdh");
  const kind = await existingKind(exdhRoot);
  if (kind === "missing") {
    return;
  }
  if ((await isSymbolicLink(exdhRoot)) || kind !== "directory") {
    violations.push({
      rule: (await isSymbolicLink(exdhRoot)) ? "CORE-005" : "CORE-004",
      path: ".exdh",
      message: ".exdh must be an ordinary directory when present",
    });
    return;
  }

  for (const entry of await readdir(exdhRoot, { withFileTypes: true })) {
    if (
      ((entry.name === "decisions" || entry.name === "doctor") && entry.isDirectory()) ||
      (entry.name === "root-ownership.json" && entry.isFile())
    ) {
      continue;
    }
    violations.push({
      rule: entry.isSymbolicLink() ? "CORE-005" : "CORE-003",
      path: `.exdh/${entry.name}`,
      message:
        ".exdh may contain only doctor/, optional decisions/, and optional root-ownership.json",
    });
  }
}

function distributionViolation(
  violations: Violation[],
  rule: "DIST-001" | "DIST-002",
  path: string,
  message: string,
): void {
  violations.push({ rule, path, message });
}

function isSafeSingleLineText(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value === value.trim() &&
    !containsControlCharacter(value) &&
    !UNSAFE_PURPOSE_CHARACTER.test(value)
  );
}

function normalizedHttpsUrl(value: unknown): string | undefined {
  if (
    typeof value !== "string" ||
    value !== value.trim() ||
    containsControlCharacter(value) ||
    UNSAFE_PURPOSE_CHARACTER.test(value) ||
    !/^https:\/\//i.test(value)
  ) {
    return undefined;
  }

  try {
    const parsed = new URL(value);
    if (
      parsed.protocol !== "https:" ||
      parsed.hostname.length === 0 ||
      parsed.username.length > 0 ||
      parsed.password.length > 0
    ) {
      return undefined;
    }
    return parsed.href;
  } catch {
    return undefined;
  }
}

const REPOSITORY_EVIDENCE_REF_EXPECTATION =
  "repository evidence ref must be a safe URL relative to distribution.json";

async function validateRepositoryEvidenceRef(
  value: unknown,
  root: string,
  realRoot: string,
  manifestAbsolutePath: string,
): Promise<ConsumerEvidenceValidation> {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value !== value.trim() ||
    containsControlCharacter(value) ||
    UNSAFE_PURPOSE_CHARACTER.test(value) ||
    value.includes("\\")
  ) {
    return { error: REPOSITORY_EVIDENCE_REF_EXPECTATION };
  }

  const fragmentMarker = value.indexOf("#");
  const rawPath = fragmentMarker < 0 ? value : value.slice(0, fragmentMarker);
  const rawFragment = fragmentMarker < 0 ? undefined : value.slice(fragmentMarker + 1);
  if (
    rawPath.length === 0 ||
    rawPath.includes("?") ||
    (rawFragment !== undefined && rawFragment.length === 0) ||
    isNonPortableAbsolutePath(rawPath) ||
    /^[a-z][a-z0-9+.-]*:/i.test(rawPath)
  ) {
    return { error: REPOSITORY_EVIDENCE_REF_EXPECTATION };
  }

  let decodedPath: string;
  let decodedFragment: string | undefined;
  try {
    decodedPath = decodeURIComponent(rawPath);
    decodedFragment = rawFragment === undefined ? undefined : decodeURIComponent(rawFragment);
  } catch {
    return { error: REPOSITORY_EVIDENCE_REF_EXPECTATION };
  }
  if (
    decodedPath.length === 0 ||
    decodedPath.includes("\\") ||
    decodedPath.includes("?") ||
    containsControlCharacter(decodedPath) ||
    UNSAFE_PURPOSE_CHARACTER.test(decodedPath) ||
    isNonPortableAbsolutePath(decodedPath) ||
    /^[a-z][a-z0-9+.-]*:/i.test(decodedPath) ||
    (decodedFragment !== undefined &&
      (decodedFragment.length === 0 ||
        decodedFragment.includes("\\") ||
        containsControlCharacter(decodedFragment) ||
        UNSAFE_PURPOSE_CHARACTER.test(decodedFragment)))
  ) {
    return { error: REPOSITORY_EVIDENCE_REF_EXPECTATION };
  }

  const target = resolve(dirname(manifestAbsolutePath), decodedPath);
  if (!isPathInside(root, target)) {
    return {
      error: "repository-relative evidence URL must resolve inside the repository",
    };
  }

  let targetEntry: Stats;
  try {
    targetEntry = await lstat(target);
  } catch (error) {
    const errorCode =
      typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
    return {
      error:
        errorCode === "ENOENT" || errorCode === "ENOTDIR"
          ? "repository-relative evidence URL must target an existing regular non-symlink file"
          : `cannot inspect repository-relative evidence URL target: ${
              error instanceof Error ? error.message : String(error)
            }`,
    };
  }
  if (targetEntry.isSymbolicLink() || !targetEntry.isFile()) {
    return {
      error: "repository-relative evidence URL must target an existing regular non-symlink file",
    };
  }

  let realTarget: string;
  try {
    realTarget = await realpath(target);
  } catch (error) {
    return {
      error: `cannot resolve repository-relative evidence URL target: ${
        error instanceof Error ? error.message : String(error)
      }`,
    };
  }
  if (!isPathInside(realRoot, realTarget)) {
    return {
      error: "repository-relative evidence URL must resolve to a file inside the repository",
    };
  }

  return { valid: true };
}

async function checkTechnicalPackageDistribution(
  root: string,
  componentRelativeRoot: string,
  validCheckIds: ReadonlySet<string> | undefined,
  violations: Violation[],
): Promise<DistributionManifestResult> {
  const manifestPath = `${componentRelativeRoot}/distribution.json`;
  const manifestAbsolutePath = resolve(root, manifestPath);
  let manifestEntry: Stats;
  try {
    manifestEntry = await lstat(manifestAbsolutePath);
  } catch (error) {
    const errorCode =
      typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
    if (errorCode === "ENOENT" || errorCode === "ENOTDIR") {
      return { externalConsumerCount: 0, present: false };
    }
    distributionViolation(
      violations,
      "DIST-001",
      manifestPath,
      `cannot inspect distribution manifest: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
    return { externalConsumerCount: 0, present: true };
  }

  if (manifestEntry.isSymbolicLink() || !manifestEntry.isFile()) {
    distributionViolation(
      violations,
      "DIST-001",
      manifestPath,
      "distribution manifest must be a regular file and not a symbolic link",
    );
    return { externalConsumerCount: 0, present: true };
  }

  let value: unknown;
  try {
    value = parseJsonWithUniqueKeys(await readFile(manifestAbsolutePath, "utf8"));
  } catch (error) {
    distributionViolation(
      violations,
      "DIST-001",
      manifestPath,
      `invalid JSON: ${error instanceof Error ? error.message : String(error)}`,
    );
    return { externalConsumerCount: 0, present: true };
  }

  if (!isRecord(value)) {
    distributionViolation(violations, "DIST-001", manifestPath, "expected a JSON object");
    return { externalConsumerCount: 0, present: true };
  }

  for (const key of Object.keys(value).sort()) {
    if (!DISTRIBUTION_MANIFEST_KEYS.has(key)) {
      distributionViolation(violations, "DIST-001", `${manifestPath}.${key}`, "unknown property");
    }
  }

  if (value.schemaVersion !== 1) {
    distributionViolation(
      violations,
      "DIST-001",
      `${manifestPath}.schemaVersion`,
      "expected schemaVersion 1",
    );
  }
  if (!isSafeSingleLineText(value.artifactId)) {
    distributionViolation(
      violations,
      "DIST-001",
      `${manifestPath}.artifactId`,
      "expected trimmed non-empty single-line safe text",
    );
  }

  let externalConsumerCount = 0;
  if (!Array.isArray(value.externalConsumers) || value.externalConsumers.length === 0) {
    distributionViolation(
      violations,
      "DIST-001",
      `${manifestPath}.externalConsumers`,
      "expected a non-empty array",
    );
  } else {
    const consumerIds = new Set<string>();
    const realRepositoryRoot = await realpath(root);
    for (const [index, rawConsumer] of value.externalConsumers.entries()) {
      const location = `${manifestPath}.externalConsumers[${index}]`;
      if (!isRecord(rawConsumer)) {
        distributionViolation(violations, "DIST-001", location, "expected an object");
        continue;
      }

      let consumerValid = true;
      for (const key of Object.keys(rawConsumer).sort()) {
        if (!EXTERNAL_CONSUMER_KEYS.has(key)) {
          consumerValid = false;
          distributionViolation(violations, "DIST-001", `${location}.${key}`, "unknown property");
        }
      }

      const id = rawConsumer.id;
      if (typeof id !== "string" || !PORTABLE_COMPONENT_NAME.test(id)) {
        consumerValid = false;
        distributionViolation(
          violations,
          "DIST-002",
          `${location}.id`,
          "expected portable kebab-case",
        );
      } else if (consumerIds.has(id)) {
        consumerValid = false;
        distributionViolation(
          violations,
          "DIST-002",
          `${location}.id`,
          `duplicate external consumer id: ${id}`,
        );
      } else {
        consumerIds.add(id);
      }

      const evidence = rawConsumer.evidence;
      if (!isRecord(evidence)) {
        consumerValid = false;
        distributionViolation(violations, "DIST-001", `${location}.evidence`, "expected an object");
      } else {
        for (const key of Object.keys(evidence).sort()) {
          if (!CONSUMER_EVIDENCE_KEYS.has(key)) {
            consumerValid = false;
            distributionViolation(
              violations,
              "DIST-001",
              `${location}.evidence.${key}`,
              "unknown property",
            );
          }
        }

        if (evidence.kind === "https") {
          if (normalizedHttpsUrl(evidence.ref) === undefined) {
            consumerValid = false;
            distributionViolation(
              violations,
              "DIST-002",
              `${location}.evidence.ref`,
              "https evidence ref must be a trimmed safe absolute HTTPS URL without credentials",
            );
          }
        } else if (evidence.kind === "repository") {
          const validation = await validateRepositoryEvidenceRef(
            evidence.ref,
            root,
            realRepositoryRoot,
            manifestAbsolutePath,
          );
          if ("error" in validation) {
            consumerValid = false;
            distributionViolation(
              violations,
              "DIST-002",
              `${location}.evidence.ref`,
              validation.error,
            );
          }
        } else {
          consumerValid = false;
          distributionViolation(
            violations,
            "DIST-002",
            `${location}.evidence.kind`,
            "expected 'https' or 'repository'",
          );
        }
      }

      if (consumerValid) {
        externalConsumerCount += 1;
      }
    }
  }

  if (!Array.isArray(value.compatibilityCheckIds) || value.compatibilityCheckIds.length === 0) {
    distributionViolation(
      violations,
      "DIST-001",
      `${manifestPath}.compatibilityCheckIds`,
      "expected a non-empty array",
    );
  } else {
    const checkIds = new Set<string>();
    for (const [index, candidate] of value.compatibilityCheckIds.entries()) {
      const location = `${manifestPath}.compatibilityCheckIds[${index}]`;
      if (typeof candidate !== "string" || !PORTABLE_COMPONENT_NAME.test(candidate)) {
        distributionViolation(violations, "DIST-002", location, "expected portable kebab-case");
        continue;
      }
      if (checkIds.has(candidate)) {
        distributionViolation(
          violations,
          "DIST-002",
          location,
          "compatibility check ids must be unique",
        );
        continue;
      }
      checkIds.add(candidate);
      if (validCheckIds?.has(candidate) !== true) {
        distributionViolation(
          violations,
          "DIST-002",
          location,
          `must reference a valid normalized check id from ${componentRelativeRoot}`,
        );
      }
    }
  }

  return { externalConsumerCount, present: true };
}

const DEPENDENCY_FIELDS = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
] as const;

async function packageName(packageRoot: string): Promise<string | undefined> {
  try {
    const value = parseJsonWithUniqueKeys(
      await readFile(resolve(packageRoot, "package.json"), "utf8"),
    );
    return isRecord(value) && typeof value.name === "string" ? value.name : undefined;
  } catch {
    return undefined;
  }
}

async function currentAppConsumerCount(root: string, providerName: string): Promise<number> {
  const appsRoot = resolve(root, "apps");
  if ((await existingKind(appsRoot)) !== "directory") {
    return 0;
  }

  let count = 0;
  for (const app of await directChildDirectories(appsRoot)) {
    try {
      const value = parseJsonWithUniqueKeys(
        await readFile(resolve(appsRoot, app, "package.json"), "utf8"),
      );
      if (
        isRecord(value) &&
        DEPENDENCY_FIELDS.some((field) => {
          const dependencies = value[field];
          return isRecord(dependencies) && dependencies[providerName] === "workspace:*";
        })
      ) {
        count += 1;
      }
    } catch {
      // Workspace validation owns malformed or missing package manifests.
    }
  }
  return count;
}

async function checkTechnicalPackages(
  root: string,
  violations: Violation[],
  componentCheckIds: ReadonlyMap<string, ReadonlySet<string>>,
): Promise<void> {
  const packagesRoot = resolve(root, "packages");
  if ((await existingKind(packagesRoot)) !== "directory") {
    return;
  }

  for (const component of await directChildDirectories(packagesRoot)) {
    const componentRelativeRoot = `packages/${component}`;
    const providerName = await packageName(resolve(packagesRoot, component));
    const distribution = await checkTechnicalPackageDistribution(
      root,
      componentRelativeRoot,
      componentCheckIds.get(componentRelativeRoot),
      violations,
    );
    const internalConsumerCount =
      providerName === undefined ? 0 : await currentAppConsumerCount(root, providerName);
    if (internalConsumerCount + distribution.externalConsumerCount < 2) {
      violations.push({
        rule: "DOC-004",
        path: componentRelativeRoot,
        message:
          "technical package requires at least two independent current consumers derived from app workspace dependencies and valid external consumer ids",
      });
    }
  }
}

interface DomainSection {
  heading: string;
}

const DOMAIN_SECTIONS: Record<DomainLanguage, readonly DomainSection[]> = {
  en: [
    { heading: "Goal and boundaries" },
    { heading: "Language" },
    { heading: "Business rules" },
    { heading: "Scenarios" },
    { heading: "Implementation map" },
  ],
  "zh-CN": [
    { heading: "业务目标与边界" },
    { heading: "业务语言" },
    { heading: "业务规则" },
    { heading: "业务场景" },
    { heading: "实现映射" },
  ],
};

interface DomainMarkdownInventory {
  markdownFiles: string[];
  symbolicLinks: string[];
}

async function domainMarkdownInventory(domainRoot: string): Promise<DomainMarkdownInventory> {
  const markdownFiles: string[] = [];
  const symbolicLinks: string[] = [];

  async function visit(directory: string): Promise<void> {
    const entries = await readdir(directory, { withFileTypes: true });
    entries.sort((left, right) => left.name.localeCompare(right.name));
    for (const entry of entries) {
      const entryPath = resolve(directory, entry.name);
      if (entry.isSymbolicLink()) {
        symbolicLinks.push(entryPath);
      } else if (entry.isDirectory()) {
        await visit(entryPath);
      } else if (entry.isFile() && extname(entry.name).toLowerCase() === ".md") {
        markdownFiles.push(entryPath);
      }
    }
  }

  await visit(domainRoot);
  return { markdownFiles, symbolicLinks };
}

function decodedLocalDestinations(content: string): string[] {
  return localLinkDestinations(content).flatMap((destination) => {
    if (isNonPortableAbsolutePath(destination)) {
      return [];
    }
    try {
      return [decodeURIComponent(destination)];
    } catch {
      return [];
    }
  });
}

async function checkContextDomainModels(
  root: string,
  language: DomainLanguage,
  violations: Violation[],
): Promise<void> {
  const contextsRoot = resolve(root, "contexts");
  if ((await existingKind(contextsRoot)) !== "directory") {
    return;
  }

  for (const context of await directChildDirectories(contextsRoot)) {
    const contextRoot = resolve(contextsRoot, context);
    const domainRoot = resolve(contextRoot, "domain");
    const modelPath = resolve(domainRoot, "model.md");
    const modelRelativePath = `contexts/${context}/domain/model.md`;

    if ((await existingKind(domainRoot)) !== "directory" || (await isSymbolicLink(domainRoot))) {
      violations.push({
        rule: "DOC-006",
        path: modelRelativePath,
        message:
          "context must contain an ordinary domain/ directory with model.md as its entrypoint",
      });
      continue;
    }

    const inventory = await domainMarkdownInventory(domainRoot);
    for (const symbolicLink of inventory.symbolicLinks) {
      violations.push({
        rule: "DOC-006",
        path: repositoryRelativePath(root, symbolicLink),
        message: "Domain Model content must not use symbolic links",
      });
    }

    for (const legacyName of ["README.md", "goal.md"]) {
      const legacyPath = resolve(domainRoot, legacyName);
      if ((await existingKind(legacyPath)) !== "missing" || (await isSymbolicLink(legacyPath))) {
        violations.push({
          rule: "DOC-006",
          path: repositoryRelativePath(root, legacyPath),
          message: `legacy domain entrypoint ${legacyName} is forbidden; consolidate current business truth into model.md`,
        });
      }
    }

    if ((await existingKind(modelPath)) !== "file" || (await isSymbolicLink(modelPath))) {
      violations.push({
        rule: "DOC-006",
        path: modelRelativePath,
        message: "context must contain an ordinary domain/model.md as its Domain Model entrypoint",
      });
      continue;
    }

    const modelContent = await readFile(modelPath, "utf8");
    const sections = DOMAIN_SECTIONS[language];
    const sectionBodies = new Map<string, string>();
    for (const section of sections) {
      const body = sectionBody(modelContent, section.heading);
      if (body === undefined || body.trim().length === 0) {
        violations.push({
          rule: "DOC-006",
          path: modelRelativePath,
          message: `Domain Model for ${language} must contain a non-empty '## ${section.heading}' section`,
        });
      } else {
        sectionBodies.set(section.heading, body);
      }
    }
    const otherLanguage: DomainLanguage = language === "en" ? "zh-CN" : "en";
    for (const section of DOMAIN_SECTIONS[otherLanguage]) {
      if (sectionBody(modelContent, section.heading) !== undefined) {
        violations.push({
          rule: "DOC-006",
          path: modelRelativePath,
          message: `Domain Model configured for ${language} must not contain the ${otherLanguage} heading '## ${section.heading}'`,
        });
      }
    }

    const implementationHeading = sections[4]?.heading ?? "Implementation map";
    const realDomainRoot = await realpath(domainRoot);
    const directlyLinkedFragments = new Map<string, Set<string>>();
    for (const section of sections) {
      const body = sectionBodies.get(section.heading);
      if (body === undefined) {
        continue;
      }
      for (const destination of decodedLocalDestinations(body)) {
        const target = resolve(domainRoot, destination);
        if (extname(target).toLowerCase() !== ".md") {
          continue;
        }
        if (!isPathInside(domainRoot, target)) {
          if (section.heading !== implementationHeading) {
            violations.push({
              rule: "DOC-006",
              path: modelRelativePath,
              message: `Domain Model fragment links must stay inside domain/: ${destination}`,
            });
          }
          continue;
        }
        if (target === modelPath) {
          violations.push({
            rule: "DOC-006",
            path: modelRelativePath,
            message: "model.md cannot link to itself as a Domain Model fragment",
          });
          continue;
        }
        if ((await existingKind(target)) !== "file" || (await isSymbolicLink(target))) {
          violations.push({
            rule: "DOC-006",
            path: modelRelativePath,
            message: `Domain Model fragment link must target an existing ordinary Markdown file inside domain/: ${destination}`,
          });
          continue;
        }
        const realTarget = await realpath(target);
        if (!isPathInside(realDomainRoot, realTarget)) {
          violations.push({
            rule: "DOC-006",
            path: modelRelativePath,
            message: `Domain Model fragment link escapes domain/: ${destination}`,
          });
          continue;
        }
        const linkedBy = directlyLinkedFragments.get(target) ?? new Set<string>();
        linkedBy.add(section.heading);
        directlyLinkedFragments.set(target, linkedBy);
      }
    }

    for (const fragmentPath of inventory.markdownFiles) {
      if (
        fragmentPath === modelPath ||
        fragmentPath === resolve(domainRoot, "README.md") ||
        fragmentPath === resolve(domainRoot, "goal.md")
      ) {
        continue;
      }
      const linkedBy = directlyLinkedFragments.get(fragmentPath) ?? new Set<string>();
      if (linkedBy.size === 0) {
        violations.push({
          rule: "DOC-006",
          path: repositoryRelativePath(root, fragmentPath),
          message:
            "Domain Model fragment must be linked directly from exactly one required section in model.md",
        });
      } else if (linkedBy.size > 1) {
        violations.push({
          rule: "DOC-006",
          path: repositoryRelativePath(root, fragmentPath),
          message: `Domain Model fragment is linked from multiple sections in model.md: ${[...linkedBy].sort().join(", ")}`,
        });
      }

      const fragmentContent = await readFile(fragmentPath, "utf8");
      for (const destination of decodedLocalDestinations(fragmentContent)) {
        const target = resolve(dirname(fragmentPath), destination);
        if (isPathInside(domainRoot, target) && extname(target).toLowerCase() === ".md") {
          violations.push({
            rule: "DOC-006",
            path: repositoryRelativePath(root, fragmentPath),
            message:
              "Domain Model fragments must not link to other Markdown inside domain/; model.md is the only navigation entrypoint",
          });
        }
      }
    }

    const implementationMap = sectionBodies.get(implementationHeading);
    const implementationSources: Array<{ path: string; base: string; content: string }> = [];
    if (implementationMap !== undefined) {
      implementationSources.push({
        path: modelRelativePath,
        base: domainRoot,
        content: implementationMap,
      });
    }
    for (const [fragmentPath, linkedBy] of directlyLinkedFragments) {
      if (linkedBy.has(implementationHeading)) {
        implementationSources.push({
          path: repositoryRelativePath(root, fragmentPath),
          base: dirname(fragmentPath),
          content: await readFile(fragmentPath, "utf8"),
        });
      }
    }

    let validImplementationLinks = 0;
    for (const source of implementationSources) {
      for (const destination of localLinkDestinations(source.content)) {
        let decodedDestination: string | undefined;
        if (!isNonPortableAbsolutePath(destination)) {
          try {
            decodedDestination = decodeURIComponent(destination);
          } catch {
            decodedDestination = undefined;
          }
        }
        const target =
          decodedDestination === undefined ? undefined : resolve(source.base, decodedDestination);
        if (
          target !== undefined &&
          isPathInside(domainRoot, target) &&
          extname(target).toLowerCase() === ".md"
        ) {
          // A direct model-to-fragment link is navigation, not implementation evidence.
          continue;
        }

        let valid = false;
        if (target !== undefined) {
          try {
            if ((await existingKind(target)) !== "missing") {
              const [realContextRoot, realTarget] = await Promise.all([
                realpath(contextRoot),
                realpath(target),
              ]);
              valid =
                isPathInside(realContextRoot, realTarget) &&
                !isPathInside(realDomainRoot, realTarget);
            }
          } catch {
            valid = false;
          }
        }
        if (valid) {
          validImplementationLinks += 1;
        } else {
          violations.push({
            rule: "DOC-006",
            path: source.path,
            message: `Implementation map link must target an existing path inside contexts/${context}/ and outside domain/: ${destination}`,
          });
        }
      }
    }
    if (validImplementationLinks === 0) {
      violations.push({
        rule: "DOC-006",
        path: modelRelativePath,
        message: `the '## ${implementationHeading}' section must contain at least one ordinary link to existing implementation inside its context and outside domain/`,
      });
    }
  }
}

async function checkMarkdownLinks(
  root: string,
  violations: Violation[],
  ignoredRootEntries: Set<string>,
): Promise<void> {
  const realRoot = await realpath(root);
  for (const markdownPath of await markdownFiles(root, ignoredRootEntries)) {
    const content = await readFile(markdownPath, "utf8");
    const sourcePath = repositoryRelativePath(root, markdownPath);
    const parsedLinks = parseMarkdownLinks(content);

    for (const reference of parsedLinks.undefinedReferences) {
      violations.push({
        rule: "DOC-001",
        path: sourcePath,
        message: `undefined Markdown reference: ${reference}`,
      });
    }

    for (const rawDestination of parsedLinks.destinations) {
      const destination = localLinkDestination(rawDestination);
      if (destination === undefined) {
        continue;
      }
      if (destination.length === 0) {
        continue;
      }

      if (isNonPortableAbsolutePath(destination)) {
        violations.push({
          rule: "DOC-001",
          path: sourcePath,
          message: `non-portable absolute link: ${destination}`,
        });
        continue;
      }

      let decodedDestination: string;
      try {
        decodedDestination = decodeURIComponent(destination);
      } catch {
        violations.push({
          rule: "DOC-001",
          path: sourcePath,
          message: `invalid encoded link: ${destination}`,
        });
        continue;
      }

      const target = resolve(dirname(markdownPath), decodedDestination);
      const targetRelative = relative(root, target);
      if (targetRelative === ".." || targetRelative.startsWith(`..${sep}`)) {
        violations.push({
          rule: "DOC-001",
          path: sourcePath,
          message: `link escapes repository: ${destination}`,
        });
        continue;
      }

      if ((await existingKind(target)) === "missing") {
        violations.push({
          rule: "DOC-001",
          path: sourcePath,
          message: `missing link target: ${destination}`,
        });
        continue;
      }

      try {
        const realTarget = await realpath(target);
        if (!isPathInside(realRoot, realTarget)) {
          violations.push({
            rule: "DOC-001",
            path: sourcePath,
            message: `link resolves outside repository: ${destination}`,
          });
        }
      } catch {
        violations.push({
          rule: "DOC-001",
          path: sourcePath,
          message: `inaccessible link target: ${destination}`,
        });
      }
    }
  }
}

export async function checkRepository(root: string): Promise<Violation[]> {
  const absoluteRoot = resolve(root);
  const violations: Violation[] = [];

  const exdhConfig = await loadExdhConfig(absoluteRoot);
  for (const problem of exdhConfig.problems) {
    violations.push({ rule: "CORE-007", path: problem.path, message: problem.message });
  }

  await checkRequiredPaths(absoluteRoot, violations);
  await checkOptionalStandardRootEntries(absoluteRoot, violations);
  if (hasUnsafeSymbolicLink(violations)) {
    return sortedViolations(violations);
  }

  const ignoredRootEntries = await checkRootOwnership(absoluteRoot, violations);
  await checkExdhRoot(absoluteRoot, violations);
  if (hasUnsafeSymbolicLink(violations)) {
    return sortedViolations(violations);
  }

  for (const map of COMPONENT_AREAS) {
    await checkComponentArea(absoluteRoot, map, violations);
  }
  if (hasUnsafeSymbolicLink(violations)) {
    return sortedViolations(violations);
  }

  const componentChecks = await loadComponentChecks(absoluteRoot);
  for (const problem of componentChecks.problems) {
    violations.push({
      rule: "GATE-001",
      path: problem.path,
      message: problem.message,
    });
  }
  const componentCheckIds = new Map<string, ReadonlySet<string>>(
    componentChecks.components.map(
      (loaded) =>
        [
          loaded.component.relativeRoot,
          new Set(loaded.manifest.checks.map((check) => check.id)),
        ] as const,
    ),
  );
  await checkTechnicalPackages(absoluteRoot, violations, componentCheckIds);
  if (exdhConfig.config !== undefined) {
    await checkContextDomainModels(absoluteRoot, exdhConfig.config.domain.language, violations);
  }
  await checkMarkdownLinks(absoluteRoot, violations, ignoredRootEntries);

  return sortedViolations(violations);
}

export function formatViolations(violations: Violation[]): string {
  return violations
    .map((violation) => `${violation.rule} ${violation.path}: ${violation.message}`)
    .join("\n");
}
