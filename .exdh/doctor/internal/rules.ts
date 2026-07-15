import type { DoctorRule } from "./types.ts";

const CORE_REFERENCE = ".agents/skills/exdh-core/references/core-map.md";
const PROTOCOL_REFERENCE = ".agents/skills/exdh-core/references/core-contracts.md";
const EVOLUTION_CONTRACT_REFERENCE = ".agents/skills/exdh-core/references/evolution-contracts.md";
const CONFIG_REFERENCE = ".agents/skills/exdh-core/references/exdh-config.md";
const PROJECT_REFERENCE = ".agents/skills/exdh-core/references/project-model.md";
const LIFECYCLE_REFERENCE = ".agents/skills/exdh-core/references/component-lifecycle.md";
const PROFILE_REFERENCE = ".agents/skills/exdh-core/references/bun-typescript-profile.md";
const DOMAIN_REFERENCE = ".agents/skills/exdh-core/references/domain-model-protocol.md";
const FEATURE_REFERENCE = ".agents/skills/exdh-feature/references/feature-workflow.md";
const DOCTOR_REFERENCE = ".agents/skills/exdh-doctor/references/health-workflow.md";
const EVOLVE_REFERENCE = ".agents/skills/exdh-evolve/references/evolution-workflow.md";

const RULES: Record<string, Omit<DoctorRule, "code">> = {
  "CORE-001": {
    title: "Required governance path is missing or has the wrong kind",
    explanation:
      "The empty-to-growing protocol depends on a small set of stable repository entrypoints.",
    repair:
      "Restore the required file or directory with the documented responsibility; do not replace it with a symbolic link.",
    documentation: [PROJECT_REFERENCE],
    aiFixable: true,
  },
  "CORE-002": {
    title: "Repository-root entry has no declared owner",
    explanation:
      "Root entries must be built-in project surfaces, explicitly owned repository-wide additions, or Git-ignored local output.",
    repair:
      "Move product behavior into its owner, declare a genuine root-wide addition in .exdh/root-ownership.json, or ignore disposable local output.",
    documentation: [CORE_REFERENCE],
    aiFixable: true,
  },
  "CORE-003": {
    title: "Component ownership root contains an unsupported entry",
    explanation:
      "An app, context, contract, or package ownership root contains only real component directories.",
    repair:
      "Move the entry into its owning component or remove it if it is a placeholder or generated artifact.",
    documentation: [CORE_REFERENCE],
    aiFixable: true,
  },
  "CORE-004": {
    title: "Optional ownership area is only partially activated",
    explanation:
      "Optional contract and technical-package roots appear only with at least one real owned component.",
    repair:
      "Complete the current component activation or remove the empty optional ownership root.",
    documentation: [LIFECYCLE_REFERENCE, FEATURE_REFERENCE],
    aiFixable: true,
  },
  "CORE-005": {
    title: "Governance path uses an unsafe symbolic link",
    explanation:
      "Governance, Domain Model, and registered root paths must resolve inside the repository without symbolic-link substitution.",
    repair:
      "Replace the symbolic link with an owned regular file or directory inside the repository.",
    documentation: [CORE_REFERENCE],
    aiFixable: true,
  },
  "CORE-006": {
    title: ".exdh/root-ownership.json is invalid",
    explanation:
      "The optional root ownership registry exists only for non-standard tracked root entries and must remain unambiguous.",
    repair:
      "Correct the reported field and real repository-wide purpose, or omit the file when no custom root entry exists.",
    documentation: [CORE_REFERENCE],
    aiFixable: true,
  },
  "CORE-007": {
    title: "ExDH configuration is missing, invalid, or incompatible",
    explanation:
      "ExDH.json is strict versioned workflow configuration; agents and deterministic checks must not infer a fallback from an invalid file.",
    repair:
      "Restore the exact supported ExDH.json schema with schemaVersion 3 and one en or zh-CN Domain language.",
    documentation: [CONFIG_REFERENCE],
    aiFixable: false,
  },
  "NAME-001": {
    title: "Component name is not portable",
    explanation: "Component identifiers use portable kebab-case across filesystems and tools.",
    repair:
      "Rename the component directory and its document together, then update imports and links atomically.",
    documentation: [PROJECT_REFERENCE, EVOLVE_REFERENCE],
    aiFixable: true,
  },
  "NAME-002": {
    title: "Technical package uses a generic bucket name",
    explanation:
      "A technical package owns one proven capability rather than miscellaneous shared code.",
    repair:
      "Keep the implementation with its current owner or rename it after the accepted technical capability.",
    documentation: [LIFECYCLE_REFERENCE, EVOLVE_REFERENCE],
    aiFixable: false,
  },
  "DOC-001": {
    title: "Repository-local knowledge link is invalid",
    explanation:
      "Domain Model navigation and implementation links must resolve safely inside their allowed ownership boundary.",
    repair: "Correct or remove the reported link without replacing it with an absolute local path.",
    documentation: [DOMAIN_REFERENCE],
    aiFixable: true,
  },
  "DOC-004": {
    title: "Technical package lacks current independent consumers",
    explanation:
      "A shared technical owner exists only after current consumer evidence meets the promotion rule.",
    repair:
      "Keep the implementation with its current owner until two qualifying consumers exist, or correct stale consumer evidence.",
    documentation: [LIFECYCLE_REFERENCE, EVOLVE_REFERENCE],
    aiFixable: false,
  },
  "DOC-006": {
    title: "Context textual domain model is missing or incomplete",
    explanation:
      "A context's accepted language, intended business rules, scenarios, and implementation traceability must be understandable before reading code.",
    repair:
      "Add or complete contexts/<context>/domain/model.md with the configured five sections and only directly linked Domain fragments.",
    documentation: [DOMAIN_REFERENCE, FEATURE_REFERENCE],
    aiFixable: true,
  },
  "ENV-001": {
    title: "Doctor toolchain dependency is unavailable",
    explanation:
      "Doctor's deterministic workspace analysis requires the locked root TypeScript toolchain.",
    repair:
      "Restore the repository's locked dependencies with Bun in a writable cache and temporary environment; do not change product ownership or suppress the check.",
    documentation: [PROFILE_REFERENCE, DOCTOR_REFERENCE],
    aiFixable: false,
  },
  "DIST-001": {
    title: "Technical-package distribution manifest is invalid",
    explanation: "External distribution metadata is strict executable governance configuration.",
    repair: "Correct the reported distribution.json field without weakening consumer evidence.",
    documentation: [LIFECYCLE_REFERENCE, EVOLVE_REFERENCE],
    aiFixable: true,
  },
  "DIST-002": {
    title: "External consumer evidence is invalid",
    explanation:
      "External qualification requires safe, current, independently identifiable consumer evidence.",
    repair:
      "Correct the reported consumer identity or evidence reference; do not invent consumer evidence.",
    documentation: [LIFECYCLE_REFERENCE, EVOLVE_REFERENCE],
    aiFixable: false,
  },
  "WORKSPACE-001": {
    title: "Root Bun workspace coordination is invalid",
    explanation:
      "The root is a private coordinator with the four governed workspace areas and one root bun.lock.",
    repair:
      "Restore the exact governed workspace patterns, remove nested or alternate JavaScript lockfiles, and keep product dependencies out of the root package.",
    documentation: [PROFILE_REFERENCE],
    aiFixable: true,
  },
  "WORKSPACE-002": {
    title: "Workspace package identity or public-surface declaration is invalid",
    explanation:
      "Every activated Bun or TypeScript component has one unique portable package identity and an explicit valid exports surface.",
    repair:
      "Choose the accepted component package name and declare only its supported public entrypoints; use an empty exports object when the component is intentionally not importable.",
    documentation: [PROFILE_REFERENCE],
    aiFixable: false,
  },
  "WORKSPACE-003": {
    title: "Workspace dependency declaration is invalid or missing",
    explanation:
      "A component names every direct workspace dependency explicitly and binds it through workspace:* without aliases.",
    repair:
      "Declare the reported provider by its package name with workspace:* in each required dependency field, or remove an unused access after checking ownership.",
    documentation: [PROFILE_REFERENCE],
    aiFixable: true,
  },
  "WORKSPACE-004": {
    title: "Workspace dependency direction is forbidden",
    explanation:
      "The physical workspace graph must preserve the repository's logical ownership direction and keep the root outside product dependencies.",
    repair:
      "Move the behavior or dependency to its accepted semantic owner and consume a permitted public surface; do not weaken the rule or add a forwarding package.",
    documentation: [PROJECT_REFERENCE, EVOLVE_REFERENCE],
    aiFixable: false,
  },
  "WORKSPACE-005": {
    title: "Source access or an export target bypasses a component boundary",
    explanation:
      "Declared export targets stay inside their owner, and static Bun, JavaScript, and TypeScript access crosses components only through provider exports.",
    repair:
      "Keep export targets inside their owner and replace escaping or deep imports with an accepted public package entrypoint, or revise ownership with semantic review.",
    documentation: [PROFILE_REFERENCE, PROJECT_REFERENCE],
    aiFixable: false,
  },
  "GATE-001": {
    title: "Component check configuration is invalid",
    explanation: "Every component must expose one valid normalized native correctness plan.",
    repair:
      "Correct package.json#scripts.check or checks.json according to the reported field and component check protocol.",
    documentation: [DOCTOR_REFERENCE],
    aiFixable: true,
  },
  "GATE-002": {
    title: "Component check is blocked during preflight",
    explanation:
      "Applicable gates must have a safe working directory, required environment, and resolvable executable before execution.",
    repair:
      "Resolve the reported prerequisite or use an explicit platform requirement when the gate is genuinely platform-specific.",
    documentation: [DOCTOR_REFERENCE],
    aiFixable: false,
  },
  "GATE-003": {
    title: "Component check is not applicable on this host",
    explanation: "A platform skip is partial evidence rather than a successful execution.",
    repair: "Run the same Doctor plan on a compatible verification host before delivery.",
    documentation: [DOCTOR_REFERENCE],
    aiFixable: false,
  },
  "RECORD-001": {
    title: "ExDH decision record is invalid",
    explanation:
      "Historical architecture, boundary, compatibility, and migration decisions use one strict record shape and never replace the current Domain Model.",
    repair:
      "Correct the reported .exdh/decisions JSON field or reference without inventing rationale, evidence, or business meaning.",
    documentation: [PROTOCOL_REFERENCE, EVOLUTION_CONTRACT_REFERENCE, EVOLVE_REFERENCE],
    aiFixable: false,
  },
};

const UNKNOWN_RULE: Omit<DoctorRule, "code"> = {
  title: "Repository governance rule failed",
  explanation: "The repository does not currently satisfy one of its registered governance rules.",
  repair:
    "Inspect the reported path and governing documentation before changing ownership or behavior.",
  documentation: [CORE_REFERENCE],
  aiFixable: false,
};

export function doctorRule(code: string): DoctorRule {
  return { code, ...(RULES[code] ?? UNKNOWN_RULE) };
}

export function registeredDoctorRuleCodes(): string[] {
  return Object.keys(RULES).sort();
}
