import { lstat, readdir, readFile } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { comparePortableText } from "./component-checks.ts";
import { parseJsonWithUniqueKeys } from "./strict-json.ts";
import type { Confirmation, DecisionRecord, DoctorDecisionRecords, EvidenceRef } from "./types.ts";

export interface DecisionRecordProblem {
  path: string;
  message: string;
}

interface DecisionRecordLoadResult {
  inventory: DoctorDecisionRecords;
  problems: DecisionRecordProblem[];
}

const RECORD_ROOT = ".exdh/decisions" as const;
const RECORD_KEYS = new Set([
  "authority",
  "category",
  "confirmation",
  "consequences",
  "createdAt",
  "currentDomainRefs",
  "decision",
  "evidence",
  "id",
  "kind",
  "rationale",
  "schemaVersion",
  "scope",
  "status",
  "supersedes",
  "title",
]);
const PORTABLE_ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const DOMAIN_REF = /^contexts\/([a-z][a-z0-9]*(?:-[a-z0-9]+)*)\/domain\/(.+\.md)$/;
const EVIDENCE_KEYS = new Set(["detail", "kind", "ref", "status"]);
const CONFIRMATION_KEYS = new Set(["evidence", "status"]);
const DECISION_CATEGORIES = new Set(["architecture", "boundary", "compatibility", "migration"]);
const DECISION_STATUSES = new Set(["accepted", "deferred", "rejected"]);
const EVIDENCE_KINDS = new Set(["command", "path", "runtime", "review"]);
const EVIDENCE_STATUSES = new Set(["pass", "fail", "blocked", "skip", "not-run"]);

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

function stringField(
  value: unknown,
  path: string,
  problems: DecisionRecordProblem[],
): string | undefined {
  if (typeof value !== "string" || value.trim().length === 0 || value.trim() !== value) {
    problems.push({ path, message: "expected a non-empty trimmed string" });
    return undefined;
  }
  return value;
}

function stringArray(
  value: unknown,
  path: string,
  problems: DecisionRecordProblem[],
  nonEmpty: boolean,
): string[] | undefined {
  if (!Array.isArray(value)) {
    problems.push({ path, message: "expected an array" });
    return undefined;
  }
  if (nonEmpty && value.length === 0) {
    problems.push({ path, message: "array must not be empty" });
  }
  const strings: string[] = [];
  for (const [index, item] of value.entries()) {
    const parsed = stringField(item, `${path}[${index}]`, problems);
    if (parsed !== undefined) {
      strings.push(parsed);
    }
  }
  if (new Set(strings).size !== strings.length) {
    problems.push({ path, message: "values must be unique" });
  }
  return strings;
}

function evidenceArray(
  value: unknown,
  path: string,
  problems: DecisionRecordProblem[],
): EvidenceRef[] | undefined {
  if (!Array.isArray(value)) {
    problems.push({ path, message: "expected an array" });
    return undefined;
  }
  const evidence: EvidenceRef[] = [];
  for (const [index, item] of value.entries()) {
    const location = `${path}[${index}]`;
    const start = problems.length;
    if (!isRecord(item)) {
      problems.push({ path: location, message: "expected an object" });
      continue;
    }
    for (const key of Object.keys(item)
      .filter((key) => !EVIDENCE_KEYS.has(key))
      .sort()) {
      problems.push({ path: `${location}.${key}`, message: "unknown property" });
    }
    const kind = stringField(item.kind, `${location}.kind`, problems);
    if (kind !== undefined && !EVIDENCE_KINDS.has(kind)) {
      problems.push({
        path: `${location}.kind`,
        message: "expected command, path, runtime, or review",
      });
    }
    const ref = stringField(item.ref, `${location}.ref`, problems);
    const status = stringField(item.status, `${location}.status`, problems);
    if (status !== undefined && !EVIDENCE_STATUSES.has(status)) {
      problems.push({
        path: `${location}.status`,
        message: "expected pass, fail, blocked, skip, or not-run",
      });
    }
    const detail = stringField(item.detail, `${location}.detail`, problems);
    if (problems.length === start) {
      evidence.push({
        kind: kind as EvidenceRef["kind"],
        ref: ref as string,
        status: status as EvidenceRef["status"],
        detail: detail as string,
      });
    }
  }
  return evidence;
}

function confirmationValue(
  value: unknown,
  path: string,
  problems: DecisionRecordProblem[],
): Confirmation | undefined {
  const start = problems.length;
  if (!isRecord(value)) {
    problems.push({ path, message: "expected an object" });
    return undefined;
  }
  for (const key of Object.keys(value)
    .filter((key) => !CONFIRMATION_KEYS.has(key))
    .sort()) {
    problems.push({ path: `${path}.${key}`, message: "unknown property" });
  }
  const status = stringField(value.status, `${path}.status`, problems);
  if (status !== undefined && status !== "required" && status !== "confirmed") {
    problems.push({ path: `${path}.status`, message: "expected required or confirmed" });
  } else if (status === "required") {
    problems.push({
      path: `${path}.status`,
      message: "a persisted DecisionRecord requires confirmed human review",
    });
  }
  const evidence =
    value.evidence === undefined
      ? undefined
      : stringField(value.evidence, `${path}.evidence`, problems);
  if (problems.length !== start) {
    return undefined;
  }
  return {
    status: status as Confirmation["status"],
    ...(evidence === undefined ? {} : { evidence }),
  };
}

function validateRecord(
  value: unknown,
  path: string,
  filename: string,
  problems: DecisionRecordProblem[],
): DecisionRecord | undefined {
  const start = problems.length;
  if (!isRecord(value)) {
    problems.push({ path, message: "expected a JSON object" });
    return undefined;
  }
  for (const key of Object.keys(value)
    .filter((key) => !RECORD_KEYS.has(key))
    .sort()) {
    problems.push({ path: `${path}.${key}`, message: "unknown property" });
  }
  if (value.schemaVersion !== 2) {
    problems.push({ path: `${path}.schemaVersion`, message: "expected schemaVersion 2" });
  }
  if (value.kind !== "DecisionRecord") {
    problems.push({ path: `${path}.kind`, message: "expected DecisionRecord" });
  }

  const id = stringField(value.id, `${path}.id`, problems);
  if (id !== undefined && !PORTABLE_ID.test(id)) {
    problems.push({ path: `${path}.id`, message: "expected portable kebab-case" });
  }
  if (id !== undefined && filename !== `${id}.json`) {
    problems.push({ path, message: `record filename must be ${id}.json` });
  }
  const title = stringField(value.title, `${path}.title`, problems);
  const createdAt = stringField(value.createdAt, `${path}.createdAt`, problems);
  if (
    createdAt !== undefined &&
    (!/^\d{4}-\d{2}-\d{2}(?:T.*(?:Z|[+-]\d{2}:\d{2}))?$/.test(createdAt) ||
      Number.isNaN(Date.parse(createdAt)))
  ) {
    problems.push({ path: `${path}.createdAt`, message: "expected an ISO 8601 date or timestamp" });
  }
  const category = stringField(value.category, `${path}.category`, problems);
  if (category !== undefined && !DECISION_CATEGORIES.has(category)) {
    problems.push({
      path: `${path}.category`,
      message: "expected architecture, boundary, compatibility, or migration",
    });
  }
  const status = stringField(value.status, `${path}.status`, problems);
  if (status !== undefined && !DECISION_STATUSES.has(status)) {
    problems.push({ path: `${path}.status`, message: "expected accepted, deferred, or rejected" });
  }
  if (value.authority !== "historical") {
    problems.push({ path: `${path}.authority`, message: "expected historical" });
  }
  const scope = stringArray(value.scope, `${path}.scope`, problems, false);
  const decision = stringField(value.decision, `${path}.decision`, problems);
  const rationale = stringArray(value.rationale, `${path}.rationale`, problems, false);
  const currentDomainRefs = stringArray(
    value.currentDomainRefs,
    `${path}.currentDomainRefs`,
    problems,
    false,
  );
  const evidence = evidenceArray(value.evidence, `${path}.evidence`, problems);
  const consequences = stringArray(value.consequences, `${path}.consequences`, problems, false);
  const supersedes = stringArray(value.supersedes, `${path}.supersedes`, problems, false);
  for (const [index, superseded] of (supersedes ?? []).entries()) {
    if (!PORTABLE_ID.test(superseded)) {
      problems.push({
        path: `${path}.supersedes[${index}]`,
        message: "expected portable kebab-case decision id",
      });
    }
  }
  const confirmation = confirmationValue(value.confirmation, `${path}.confirmation`, problems);

  if (problems.length !== start) {
    return undefined;
  }
  return {
    schemaVersion: 2,
    kind: "DecisionRecord",
    id: id as string,
    title: title as string,
    createdAt: createdAt as string,
    authority: "historical",
    category: category as DecisionRecord["category"],
    status: status as DecisionRecord["status"],
    scope: scope as string[],
    decision: decision as string,
    rationale: rationale as string[],
    currentDomainRefs: currentDomainRefs as string[],
    evidence: evidence as EvidenceRef[],
    consequences: consequences as string[],
    supersedes: supersedes as string[],
    confirmation: confirmation as Confirmation,
  };
}

async function validateDomainRefs(
  repositoryRoot: string,
  record: DecisionRecord,
  path: string,
  problems: DecisionRecordProblem[],
): Promise<void> {
  for (const [index, reference] of record.currentDomainRefs.entries()) {
    const location = `${path}.currentDomainRefs[${index}]`;
    const match = DOMAIN_REF.exec(reference);
    if (
      match === null ||
      reference.includes("\\") ||
      reference.split("/").some((segment) => segment === "" || segment === "." || segment === "..")
    ) {
      problems.push({
        path: location,
        message: "expected a portable path inside contexts/<context>/domain ending in .md",
      });
      continue;
    }
    const absoluteReference = resolve(repositoryRoot, reference);
    const domainRoot = resolve(repositoryRoot, `contexts/${match[1]}/domain`);
    if (!isInside(domainRoot, absoluteReference)) {
      problems.push({ path: location, message: "reference escapes its owning Context Domain" });
      continue;
    }
    if ((await entryKind(absoluteReference)) !== "file") {
      problems.push({
        path: location,
        message: `referenced Domain file does not exist: ${reference}`,
      });
    }
  }
}

export async function loadDecisionRecords(
  repositoryRoot: string,
): Promise<DecisionRecordLoadResult> {
  const root = resolve(repositoryRoot, RECORD_ROOT);
  const kind = await entryKind(root);
  if (kind === "missing") {
    return { inventory: { path: RECORD_ROOT, records: [] }, problems: [] };
  }
  if (kind !== "directory") {
    return {
      inventory: { path: RECORD_ROOT, records: [] },
      problems: [
        { path: RECORD_ROOT, message: "decision record root must be an ordinary directory" },
      ],
    };
  }

  const problems: DecisionRecordProblem[] = [];
  const records: Array<{ record: DecisionRecord; path: string }> = [];
  const entries = (await readdir(root, { withFileTypes: true })).sort((left, right) =>
    comparePortableText(left.name, right.name),
  );
  for (const entry of entries) {
    const path = `${RECORD_ROOT}/${entry.name}`;
    if (!entry.isFile() || !entry.name.endsWith(".json")) {
      problems.push({ path, message: "decision record root accepts only ordinary .json files" });
      continue;
    }
    try {
      const value = parseJsonWithUniqueKeys(await readFile(resolve(root, entry.name), "utf8"));
      const record = validateRecord(value, path, entry.name, problems);
      if (record !== undefined) {
        records.push({ record, path });
      }
    } catch (error) {
      problems.push({
        path,
        message: `invalid JSON: ${error instanceof Error ? error.message : String(error)}`,
      });
    }
  }

  const byId = new Map<string, string>();
  for (const { record, path } of records) {
    const previous = byId.get(record.id);
    if (previous !== undefined) {
      problems.push({
        path: `${path}.id`,
        message: `duplicate decision id also used by ${previous}`,
      });
    } else {
      byId.set(record.id, path);
    }
    await validateDomainRefs(repositoryRoot, record, path, problems);
  }
  for (const { record, path } of records) {
    for (const [index, superseded] of record.supersedes.entries()) {
      const location = `${path}.supersedes[${index}]`;
      if (superseded === record.id) {
        problems.push({ path: location, message: "a decision cannot supersede itself" });
      } else if (!byId.has(superseded)) {
        problems.push({ path: location, message: `unknown superseded decision id: ${superseded}` });
      }
    }
  }
  const recordsById = new Map(records.map(({ record }) => [record.id, record]));
  const reaches = (targetId: string, currentId: string, visited: Set<string>): boolean => {
    if (targetId === currentId) {
      return true;
    }
    if (visited.has(currentId)) {
      return false;
    }
    visited.add(currentId);
    return (recordsById.get(currentId)?.supersedes ?? []).some((nextId) =>
      reaches(targetId, nextId, visited),
    );
  };
  for (const { record, path } of records) {
    if (record.supersedes.some((id) => reaches(record.id, id, new Set()))) {
      problems.push({
        path: `${path}.supersedes`,
        message: "decision supersession history must not contain a cycle",
      });
    }
  }
  const recordHasProblem = (path: string): boolean =>
    problems.some((problem) => problem.path === path || problem.path.startsWith(`${path}.`));
  const invalidIds = new Set(
    records.filter(({ path }) => recordHasProblem(path)).map(({ record }) => record.id),
  );
  let addedInvalidReference = true;
  while (addedInvalidReference) {
    addedInvalidReference = false;
    for (const { record, path } of records) {
      if (invalidIds.has(record.id)) {
        continue;
      }
      const invalidTarget = record.supersedes.find((id) => invalidIds.has(id));
      if (invalidTarget !== undefined) {
        problems.push({
          path: `${path}.supersedes`,
          message: `superseded decision is invalid: ${invalidTarget}`,
        });
        invalidIds.add(record.id);
        addedInvalidReference = true;
      }
    }
  }

  return {
    inventory: {
      path: RECORD_ROOT,
      records: records
        .filter(({ record }) => !invalidIds.has(record.id))
        .map(({ record }) => record),
    },
    problems: problems.sort(
      (left, right) =>
        comparePortableText(left.path, right.path) ||
        comparePortableText(left.message, right.message),
    ),
  };
}
