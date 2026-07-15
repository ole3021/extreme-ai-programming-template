import { lstat, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseJsonWithUniqueKeys } from "./strict-json.ts";

export type DomainLanguage = "en" | "zh-CN";

export interface ExdhConfig {
  schemaVersion: 3;
  domain: {
    language: DomainLanguage;
  };
}

export interface ExdhConfigProblem {
  path: string;
  message: string;
}

export interface ExdhConfigLoadResult {
  config?: ExdhConfig;
  problems: ExdhConfigProblem[];
}

const ROOT_KEYS = new Set(["domain", "schemaVersion"]);
const DOMAIN_KEYS = new Set(["language"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function addUnknownProperties(
  value: Record<string, unknown>,
  allowed: ReadonlySet<string>,
  path: string,
  problems: ExdhConfigProblem[],
): void {
  for (const key of Object.keys(value).sort()) {
    if (!allowed.has(key)) {
      problems.push({ path: `${path}.${key}`, message: "unknown property" });
    }
  }
}

function expectRecord(
  value: unknown,
  path: string,
  problems: ExdhConfigProblem[],
): Record<string, unknown> | undefined {
  if (!isRecord(value)) {
    problems.push({ path, message: "expected an object" });
    return undefined;
  }
  return value;
}

function expectExact(
  value: unknown,
  expected: string | number,
  path: string,
  problems: ExdhConfigProblem[],
): boolean {
  if (value !== expected) {
    problems.push({ path, message: `expected ${JSON.stringify(expected)}` });
    return false;
  }
  return true;
}

export async function loadExdhConfig(repositoryRoot: string): Promise<ExdhConfigLoadResult> {
  const configPath = resolve(repositoryRoot, "ExDH.json");
  const problems: ExdhConfigProblem[] = [];

  try {
    const entry = await lstat(configPath);
    if (!entry.isFile() || entry.isSymbolicLink()) {
      return {
        problems: [{ path: "ExDH.json", message: "expected a regular non-symlink file" }],
      };
    }
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
    if (code === "ENOENT" || code === "ENOTDIR") {
      return { problems: [{ path: "ExDH.json", message: "configuration file is missing" }] };
    }
    return {
      problems: [
        {
          path: "ExDH.json",
          message: `cannot inspect configuration: ${
            error instanceof Error ? error.message : String(error)
          }`,
        },
      ],
    };
  }

  let value: unknown;
  try {
    value = parseJsonWithUniqueKeys(await readFile(configPath, "utf8"));
  } catch (error) {
    return {
      problems: [
        {
          path: "ExDH.json",
          message: `invalid JSON: ${error instanceof Error ? error.message : String(error)}`,
        },
      ],
    };
  }

  const root = expectRecord(value, "ExDH.json", problems);
  if (root === undefined) {
    return { problems };
  }
  addUnknownProperties(root, ROOT_KEYS, "ExDH.json", problems);

  const schemaVersionValid = expectExact(
    root.schemaVersion,
    3,
    "ExDH.json.schemaVersion",
    problems,
  );

  const domain = expectRecord(root.domain, "ExDH.json.domain", problems);
  let language: DomainLanguage | undefined;
  if (domain !== undefined) {
    addUnknownProperties(domain, DOMAIN_KEYS, "ExDH.json.domain", problems);
    if (domain.language === "en" || domain.language === "zh-CN") {
      language = domain.language;
    } else {
      problems.push({
        path: "ExDH.json.domain.language",
        message: "expected 'en' or 'zh-CN'",
      });
    }
  }

  problems.sort(
    (left, right) =>
      left.path.localeCompare(right.path) || left.message.localeCompare(right.message),
  );
  if (problems.length > 0 || !schemaVersionValid || language === undefined) {
    return { problems };
  }

  return {
    config: {
      schemaVersion: 3,
      domain: { language },
    },
    problems,
  };
}
