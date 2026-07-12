import type { Stats } from "node:fs";
import { lstat, readdir, readFile, realpath, stat } from "node:fs/promises";
import { dirname, extname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { COMPONENT_AREAS, type ComponentArea, loadComponentChecks } from "./component-checks.ts";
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
  { path: "root-entries.json", kind: "file" },
  { path: "apps", kind: "directory" },
  { path: "apps/README.md", kind: "file" },
  { path: "contexts", kind: "directory" },
  { path: "contexts/README.md", kind: "file" },
  { path: "docs", kind: "directory" },
  { path: "docs/apps", kind: "directory" },
  { path: "docs/apps/README.md", kind: "file" },
  { path: "docs/contexts", kind: "directory" },
  { path: "docs/contexts/README.md", kind: "file" },
  { path: "docs/decisions", kind: "directory" },
  { path: "docs/decisions/README.md", kind: "file" },
  { path: "docs/index.md", kind: "file" },
  { path: "docs/architecture.md", kind: "file" },
  { path: "docs/adaptation.md", kind: "file" },
  { path: "docs/component-checks.md", kind: "file" },
  { path: "docs/doctor.md", kind: "file" },
  { path: "docs/evolution.md", kind: "file" },
  { path: "docs/glossary.md", kind: "file" },
  { path: "docs/root-entries.md", kind: "file" },
  { path: "docs/technology.md", kind: "file" },
  { path: "tools", kind: "directory" },
  { path: "tools/README.md", kind: "file" },
  { path: "tools/doctor", kind: "directory" },
  { path: "tools/doctor.ts", kind: "file" },
];

const PORTABLE_COMPONENT_NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const WINDOWS_RESERVED_COMPONENT_NAME = /^(?:aux|con|nul|prn|com[1-9]|lpt[1-9])$/i;
const FORBIDDEN_TECHNICAL_PACKAGE_NAMES = new Set(["common", "helpers", "shared", "utils"]);
const FORBIDDEN_REGISTERED_ROOT_NAMES = new Set(["services", "shared", "src", "test", "tests"]);
const GOVERNED_ROOT_DIRECTORIES = new Set([
  "apps",
  "contexts",
  "docs",
  "tools",
  ...COMPONENT_AREAS.map((area) => area.componentRoot),
]);
const AUTOMATIC_ROOT_ENTRIES = new Set([".git", "root-entries.json", ...GOVERNED_ROOT_DIRECTORIES]);
const NORMALIZED_AUTOMATIC_ROOT_ENTRIES = new Set(
  [...AUTOMATIC_ROOT_ENTRIES].map((entry) => entry.toLowerCase()),
);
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
const ALLOWED_NAVIGATION_ROOT_FILES = new Set([".DS_Store", "README.md"]);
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

async function documentationNames(absoluteRoot: string): Promise<string[]> {
  const entries = await readdir(absoluteRoot, { withFileTypes: true });
  return entries
    .filter(
      (entry) => entry.isFile() && extname(entry.name) === ".md" && entry.name !== "README.md",
    )
    .map((entry) => entry.name.slice(0, -".md".length))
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

async function checkDocumentationSymlinks(root: string, violations: Violation[]): Promise<void> {
  const documentationRoot = resolve(root, "docs");
  if (
    (await existingKind(documentationRoot)) !== "directory" ||
    (await isSymbolicLink(documentationRoot))
  ) {
    return;
  }

  async function visit(directory: string): Promise<void> {
    const entries = await readdir(directory, { withFileTypes: true });
    for (const entry of entries) {
      const entryPath = resolve(directory, entry.name);
      if (entry.isSymbolicLink()) {
        violations.push({
          rule: "CORE-005",
          path: repositoryRelativePath(root, entryPath),
          message: "documentation must not contain symbolic links",
        });
      } else if (entry.isDirectory()) {
        await visit(entryPath);
      }
    }
  }

  await visit(documentationRoot);
}

function rootManifestViolation(violations: Violation[], path: string, message: string): void {
  violations.push({ rule: "CORE-006", path, message });
}

async function loadRegisteredRootEntries(
  root: string,
  violations: Violation[],
): Promise<{ entries: Map<string, RegisteredRootEntry>; valid: boolean }> {
  const manifestPath = resolve(root, "root-entries.json");
  let value: unknown;
  try {
    value = parseJsonWithUniqueKeys(await readFile(manifestPath, "utf8"));
  } catch (error) {
    const errorCode =
      typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
    if (errorCode === "ENOENT" || errorCode === "ENOTDIR") {
      return { entries: new Map(), valid: false };
    }
    rootManifestViolation(
      violations,
      "root-entries.json",
      `invalid JSON: ${error instanceof Error ? error.message : String(error)}`,
    );
    return { entries: new Map(), valid: false };
  }

  if (!isRecord(value)) {
    rootManifestViolation(violations, "root-entries.json", "expected a JSON object");
    return { entries: new Map(), valid: false };
  }

  let valid = true;
  for (const key of Object.keys(value).sort()) {
    if (!ROOT_MANIFEST_KEYS.has(key)) {
      valid = false;
      rootManifestViolation(violations, `root-entries.json.${key}`, "unknown property");
    }
  }
  if (value.schemaVersion !== 1) {
    valid = false;
    rootManifestViolation(
      violations,
      "root-entries.json.schemaVersion",
      "expected schemaVersion 1",
    );
  }
  if (!Array.isArray(value.entries) || value.entries.length === 0) {
    rootManifestViolation(violations, "root-entries.json.entries", "expected a non-empty array");
    return { entries: new Map(), valid: false };
  }

  const entries = new Map<string, RegisteredRootEntry>();
  const normalizedPaths = new Set<string>();
  for (const [index, rawEntry] of value.entries.entries()) {
    const location = `root-entries.json.entries[${index}]`;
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

    const path = rawEntry.path;
    const pathIsValid =
      typeof path === "string" &&
      path.length > 0 &&
      !containsControlCharacter(path) &&
      !path.includes("/") &&
      !path.includes("\\") &&
      /^[A-Za-z0-9._-]+$/.test(path) &&
      path !== "." &&
      path !== ".." &&
      !path.endsWith(".") &&
      !isWindowsReservedRootName(path) &&
      !FORBIDDEN_REGISTERED_ROOT_NAMES.has(path.toLowerCase()) &&
      !NORMALIZED_AUTOMATIC_ROOT_ENTRIES.has(path.toLowerCase());
    if (!pathIsValid) {
      valid = false;
      rootManifestViolation(
        violations,
        `${location}.path`,
        "expected one non-reserved root-level name",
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

async function literalIgnoredRootEntries(root: string): Promise<Set<string>> {
  let content: string;
  try {
    content = await readFile(resolve(root, ".gitignore"), "utf8");
  } catch (error) {
    const errorCode =
      typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
    if (errorCode === "ENOENT" || errorCode === "ENOTDIR") {
      return new Set();
    }
    throw error;
  }

  const ignored = new Set<string>();
  for (const rawLine of content.split("\n")) {
    let pattern = rawLine.endsWith("\r") ? rawLine.slice(0, -1) : rawLine;
    if (pattern.length === 0 || pattern.startsWith("#")) {
      continue;
    }
    const negated = pattern.startsWith("!");
    if (negated) {
      pattern = pattern.slice(1);
    }
    if (pattern.startsWith("/")) {
      pattern = pattern.slice(1);
    }
    if (pattern.endsWith("/")) {
      pattern = pattern.slice(0, -1);
    }
    if (pattern.length > 0 && !pattern.includes("/") && /^[A-Za-z0-9._-]+$/.test(pattern)) {
      if (negated) {
        ignored.delete(pattern);
      } else {
        ignored.add(pattern);
      }
    } else if (negated) {
      return new Set();
    }
  }
  return ignored;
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
  const entries = await readdir(root, { withFileTypes: true });
  try {
    await lstat(resolve(root, ".git"));
  } catch (error) {
    const errorCode =
      typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
    if (errorCode === "ENOENT" || errorCode === "ENOTDIR") {
      return literalIgnoredRootEntries(root);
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
    return new Set();
  }

  const ignored = new Set<string>();
  for (const entry of entries) {
    try {
      const check = Bun.spawn(["git", "check-ignore", "--quiet", "--", entry.name], {
        cwd: root,
        env: gitEnvironment,
        stdin: "ignore",
        stdout: "ignore",
        stderr: "ignore",
      });
      if ((await check.exited) === 0) {
        const tracked = Bun.spawn(["git", "ls-files", "--", `:(literal)${entry.name}`], {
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
        if (trackedExitCode === 0 && trackedPaths.trim().length === 0) {
          ignored.add(entry.name);
        }
      }
    } catch {
      // A missing Git executable cannot occur after a successful probe.
    }
  }
  return ignored;
}

async function checkRootOwnership(root: string, violations: Violation[]): Promise<Set<string>> {
  const registered = await loadRegisteredRootEntries(root, violations);
  const ignoredEntries = await gitIgnoredRootEntries(root);
  if (!registered.valid) {
    return ignoredEntries;
  }

  const entries = await readdir(root, { withFileTypes: true });
  for (const entry of entries) {
    if (
      AUTOMATIC_ROOT_ENTRIES.has(entry.name) ||
      registered.entries.has(entry.name) ||
      ignoredEntries.has(entry.name)
    ) {
      continue;
    }

    violations.push({
      rule: "CORE-002",
      path: entry.name,
      message:
        "root entry must be registered in root-entries.json, owned by a governed area, or ignored by Git",
    });
  }
  return ignoredEntries;
}

async function checkComponentMap(
  root: string,
  map: ComponentArea,
  violations: Violation[],
): Promise<void> {
  const componentRoot = resolve(root, map.componentRoot);
  const documentationRoot = resolve(root, map.documentationRoot);
  const componentRootKind = await existingKind(componentRoot);
  const documentationRootKind = await existingKind(documentationRoot);
  const componentRootIsLink = await isSymbolicLink(componentRoot);
  const documentationRootIsLink = await isSymbolicLink(documentationRoot);

  if (componentRootIsLink || documentationRootIsLink) {
    if (componentRootIsLink) {
      violations.push({
        rule: "CORE-005",
        path: map.componentRoot,
        message: "component area roots must not be symbolic links",
      });
    }
    if (documentationRootIsLink) {
      violations.push({
        rule: "CORE-005",
        path: map.documentationRoot,
        message: "component documentation roots must not be symbolic links",
      });
    }
    return;
  }

  if (
    map.optional === true &&
    componentRootKind === "missing" &&
    documentationRootKind === "missing"
  ) {
    return;
  }

  if (componentRootKind !== "directory" || documentationRootKind !== "directory") {
    if (map.optional === true) {
      if (componentRootKind !== "directory") {
        violations.push({
          rule: "CORE-004",
          path: map.componentRoot,
          message: `optional ${map.label} area requires a directory when its documentation area exists`,
        });
      }
      if (documentationRootKind !== "directory") {
        violations.push({
          rule: "CORE-004",
          path: map.documentationRoot,
          message: `optional ${map.label} area requires a documentation directory`,
        });
      }
    }
    return;
  }

  if (map.optional === true) {
    for (const readmePath of [
      `${map.componentRoot}/README.md`,
      `${map.documentationRoot}/README.md`,
    ]) {
      if ((await existingKind(resolve(root, readmePath))) !== "file") {
        violations.push({
          rule: "CORE-004",
          path: readmePath,
          message: `optional ${map.label} area requires a navigation README`,
        });
      }
    }
  }

  const components = await directChildDirectories(componentRoot);
  const documents = await documentationNames(documentationRoot);
  const componentSet = new Set(components);
  const documentSet = new Set(documents);

  if (map.optional === true && components.length === 0) {
    violations.push({
      rule: "CORE-004",
      path: map.componentRoot,
      message: `optional ${map.label} area must contain a component or remain absent`,
    });
  }

  const rootEntries = await readdir(componentRoot, { withFileTypes: true });
  for (const entry of rootEntries) {
    if (entry.isDirectory() || (entry.isFile() && ALLOWED_NAVIGATION_ROOT_FILES.has(entry.name))) {
      continue;
    }

    violations.push({
      rule: "CORE-003",
      path: `${map.componentRoot}/${entry.name}`,
      message: entry.isSymbolicLink()
        ? "component navigation roots must not contain symbolic links"
        : "component navigation roots may contain only README.md and component directories",
    });
  }

  for (const component of components) {
    if (!isPortableComponentName(component)) {
      violations.push({
        rule: "NAME-001",
        path: `${map.componentRoot}/${component}`,
        message: `${map.label} names must use portable kebab-case`,
      });
    } else if (
      map.componentRoot === "packages" &&
      FORBIDDEN_TECHNICAL_PACKAGE_NAMES.has(component)
    ) {
      violations.push({
        rule: "NAME-002",
        path: `${map.componentRoot}/${component}`,
        message: "reserved generic technical-package bucket name is forbidden",
      });
    }
    if (!documentSet.has(component)) {
      violations.push({
        rule: map.rule,
        path: `${map.componentRoot}/${component}`,
        message: `missing ${map.documentationRoot}/${component}.md`,
      });
    }
  }

  for (const document of documents) {
    if (!isPortableComponentName(document)) {
      violations.push({
        rule: "NAME-001",
        path: `${map.documentationRoot}/${document}.md`,
        message: `${map.label} document names must use portable kebab-case`,
      });
    } else if (
      map.componentRoot === "packages" &&
      FORBIDDEN_TECHNICAL_PACKAGE_NAMES.has(document)
    ) {
      violations.push({
        rule: "NAME-002",
        path: `${map.documentationRoot}/${document}.md`,
        message: "reserved generic technical-package document name is forbidden",
      });
    }
    if (!componentSet.has(document)) {
      violations.push({
        rule: map.rule,
        path: `${map.documentationRoot}/${document}.md`,
        message: `orphaned document without ${map.componentRoot}/${document}/`,
      });
    }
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

function checkTechnicalPackageDistributionDocumentation(
  documentPath: string,
  documentRelativePath: string,
  documentContent: string,
  manifestAbsolutePath: string,
  violations: Violation[],
): void {
  const consumers = sectionBody(documentContent, "Consumers");
  if (consumers === undefined || consumers.trim().length === 0) {
    violations.push({
      rule: "DOC-005",
      path: documentRelativePath,
      message:
        "externally distributed technical package document must contain a non-empty '## Consumers' section",
    });
  }

  const distribution = sectionBody(documentContent, "Distribution");
  const linksToManifest =
    distribution !== undefined &&
    distribution.trim().length > 0 &&
    localLinkDestinations(distribution).some((destination) => {
      if (isNonPortableAbsolutePath(destination)) {
        return false;
      }
      try {
        return (
          resolve(dirname(documentPath), decodeURIComponent(destination)) === manifestAbsolutePath
        );
      } catch {
        return false;
      }
    });
  if (!linksToManifest) {
    violations.push({
      rule: "DOC-005",
      path: documentRelativePath,
      message:
        "externally distributed technical package document must contain a non-empty '## Distribution' section with an ordinary link to its distribution.json",
    });
  }

  const compatibility = sectionBody(documentContent, "Compatibility");
  if (compatibility === undefined || compatibility.trim().length === 0) {
    violations.push({
      rule: "DOC-005",
      path: documentRelativePath,
      message:
        "externally distributed technical package document must contain a non-empty '## Compatibility' section",
    });
  }
}

async function checkProjectMap(
  root: string,
  violations: Violation[],
  componentCheckIds: ReadonlyMap<string, ReadonlySet<string>>,
  componentCheckSources: ReadonlyMap<string, readonly string[]>,
): Promise<void> {
  const indexPath = resolve(root, "docs/index.md");
  if ((await existingKind(indexPath)) !== "file") {
    return;
  }

  const indexContent = await readFile(indexPath, "utf8");
  const appDocumentTargets = new Set<string>();
  const appRoot = resolve(root, "apps");
  const appDocumentationRoot = resolve(root, "docs/apps");
  if (
    (await existingKind(appRoot)) === "directory" &&
    (await existingKind(appDocumentationRoot)) === "directory"
  ) {
    for (const app of await directChildDirectories(appRoot)) {
      const appDocument = resolve(appDocumentationRoot, `${app}.md`);
      if ((await existingKind(appDocument)) === "file") {
        appDocumentTargets.add(appDocument);
      }
    }
  }

  for (const map of COMPONENT_AREAS) {
    const componentRoot = resolve(root, map.componentRoot);
    const documentationRoot = resolve(root, map.documentationRoot);
    if (
      (await existingKind(componentRoot)) !== "directory" ||
      (await existingKind(documentationRoot)) !== "directory"
    ) {
      continue;
    }

    const components = await directChildDirectories(componentRoot);
    const indexSection = sectionBody(indexContent, map.indexSection);
    const mappedTargets = new Set(
      (indexSection === undefined ? [] : localLinkDestinations(indexSection))
        .filter((destination) => !isNonPortableAbsolutePath(destination))
        .map((destination) => {
          try {
            return resolve(dirname(indexPath), decodeURIComponent(destination));
          } catch {
            return "";
          }
        })
        .filter((destination) => destination.length > 0),
    );
    if (
      components.length > 0 &&
      indexSection !== undefined &&
      /^\s*none(?:[.\s]|$)/im.test(indexSection)
    ) {
      violations.push({
        rule: "MAP-006",
        path: "docs/index.md",
        message: `the '${map.indexSection}' section declares no components while ${map.componentRoot}/ is active`,
      });
    }

    for (const component of components) {
      const documentPath = resolve(documentationRoot, `${component}.md`);
      const componentRelativeRoot = `${map.componentRoot}/${component}`;
      const componentPath = resolve(componentRoot, component);
      const distributionManifest =
        map.componentRoot === "packages"
          ? await checkTechnicalPackageDistribution(
              root,
              componentRelativeRoot,
              componentCheckIds.get(componentRelativeRoot),
              violations,
            )
          : undefined;
      if (!mappedTargets.has(documentPath)) {
        violations.push({
          rule: "MAP-003",
          path: "docs/index.md",
          message: `missing project-map link to ${map.documentationRoot}/${component}.md`,
        });
      }

      if ((await existingKind(documentPath)) === "file") {
        const documentContent = await readFile(documentPath, "utf8");
        if (map.componentRoot === "packages") {
          const consumers = sectionBody(documentContent, "Consumers");
          const linkedAppDocuments = new Set<string>();
          for (const destination of consumers === undefined
            ? []
            : localLinkDestinations(consumers)) {
            if (isNonPortableAbsolutePath(destination)) {
              continue;
            }
            try {
              const target = resolve(dirname(documentPath), decodeURIComponent(destination));
              if (appDocumentTargets.has(target)) {
                linkedAppDocuments.add(target);
              }
            } catch {
              // General Markdown validation reports malformed destinations.
            }
          }
          const currentConsumerCount =
            linkedAppDocuments.size + (distributionManifest?.externalConsumerCount ?? 0);
          if (currentConsumerCount < 2) {
            violations.push({
              rule: "DOC-004",
              path: `${map.documentationRoot}/${component}.md`,
              message:
                "technical package must declare at least two independent current consumers across existing app-document links in '## Consumers' and valid external consumer ids in distribution.json",
            });
          }
          if (distributionManifest?.present === true) {
            checkTechnicalPackageDistributionDocumentation(
              documentPath,
              `${map.documentationRoot}/${component}.md`,
              documentContent,
              resolve(componentPath, "distribution.json"),
              violations,
            );
          }
        }

        const codeMap = sectionBody(documentContent, "Code map");
        if (codeMap === undefined) {
          violations.push({
            rule: "DOC-002",
            path: `${map.documentationRoot}/${component}.md`,
            message: "component document must contain a '## Code map' section",
          });
          continue;
        }

        const realComponentPath = await realpath(componentPath);
        let hasComponentLink = false;
        for (const destination of localLinkDestinations(codeMap)) {
          if (isNonPortableAbsolutePath(destination)) {
            continue;
          }
          let decodedDestination: string;
          try {
            decodedDestination = decodeURIComponent(destination);
          } catch {
            continue;
          }
          const target = resolve(dirname(documentPath), decodedDestination);
          if ((await existingKind(target)) === "missing") {
            continue;
          }
          try {
            const realTarget = await realpath(target);
            if (isPathInside(realComponentPath, realTarget)) {
              hasComponentLink = true;
              break;
            }
          } catch {
            // The general link check reports an inaccessible target.
          }
        }

        if (!hasComponentLink) {
          violations.push({
            rule: "DOC-002",
            path: `${map.documentationRoot}/${component}.md`,
            message: `Code map must link to an existing path inside ${map.componentRoot}/${component}/`,
          });
        }

        const checks = sectionBody(documentContent, "Checks");
        const checksManifestPath = resolve(componentPath, "checks.json");
        const packageManifestPath = resolve(componentPath, "package.json");
        const usesExplicitChecks = (await existingKind(checksManifestPath)) !== "missing";
        const activeCheckSourcePaths = componentCheckSources
          .get(componentRelativeRoot)
          ?.map((source) => resolve(root, source)) ?? [
          usesExplicitChecks ? checksManifestPath : packageManifestPath,
        ];
        const linkedCheckSources = new Set(
          (checks === undefined ? [] : localLinkDestinations(checks)).flatMap((destination) => {
            if (isNonPortableAbsolutePath(destination)) {
              return [];
            }
            try {
              return [resolve(dirname(documentPath), decodeURIComponent(destination))];
            } catch {
              return [];
            }
          }),
        );
        const missingCheckSources = activeCheckSourcePaths.filter(
          (source) => !linkedCheckSources.has(source),
        );
        if (missingCheckSources.length > 0) {
          const missingRelativeSources = missingCheckSources.map((source) =>
            repositoryRelativePath(root, source),
          );
          violations.push({
            rule: "DOC-003",
            path: `${map.documentationRoot}/${component}.md`,
            message:
              activeCheckSourcePaths.length > 1
                ? `component document must link every active check source from the '## Checks' section; missing: ${missingRelativeSources.join(", ")}`
                : usesExplicitChecks
                  ? "component document must link to its checks.json from the '## Checks' section"
                  : "component document must link to its package.json default check source from the '## Checks' section",
          });
        }
      }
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

  await checkRequiredPaths(absoluteRoot, violations);
  if (hasUnsafeSymbolicLink(violations)) {
    return sortedViolations(violations);
  }

  const ignoredRootEntries = await checkRootOwnership(absoluteRoot, violations);
  await checkDocumentationSymlinks(absoluteRoot, violations);
  if (hasUnsafeSymbolicLink(violations)) {
    return sortedViolations(violations);
  }

  for (const map of COMPONENT_AREAS) {
    await checkComponentMap(absoluteRoot, map, violations);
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
  const componentCheckSources = new Map<string, readonly string[]>(
    componentChecks.components.map(
      (loaded) => [loaded.component.relativeRoot, loaded.sourcePaths] as const,
    ),
  );

  await checkProjectMap(absoluteRoot, violations, componentCheckIds, componentCheckSources);
  await checkMarkdownLinks(absoluteRoot, violations, ignoredRootEntries);

  return sortedViolations(violations);
}

export function formatViolations(violations: Violation[]): string {
  return violations
    .map((violation) => `${violation.rule} ${violation.path}: ${violation.message}`)
    .join("\n");
}

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

if (import.meta.main) {
  const violations = await checkRepository(repositoryRoot);
  if (violations.length > 0) {
    console.error(formatViolations(violations));
    process.exit(1);
  }

  console.log("Structure and documentation checks passed.");
}
