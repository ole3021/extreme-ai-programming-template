import type { DoctorRule } from "./types.ts";

const RULES: Record<string, Omit<DoctorRule, "code">> = {
  "CORE-001": {
    title: "Required governance path is missing or has the wrong kind",
    explanation:
      "The empty-to-growing protocol depends on a small set of stable repository entrypoints.",
    repair:
      "Restore the required file or directory with the documented responsibility; do not replace it with a symbolic link.",
    documentation: [
      "docs/index.md",
      "docs/architecture.md#2-empty-base-and-top-level-responsibilities",
    ],
    aiFixable: true,
  },
  "CORE-002": {
    title: "Repository-root entry has no declared owner",
    explanation:
      "Root entries must be governed areas, registered repository-wide configuration, or Git-ignored local output.",
    repair:
      "Move owned behavior into its app or context, register genuine root configuration in root-entries.json, or ignore disposable local output.",
    documentation: ["docs/root-entries.md"],
    aiFixable: true,
  },
  "CORE-003": {
    title: "Component navigation root contains an unsupported entry",
    explanation:
      "An app, context, contract, or package root contains component directories plus its navigation README only.",
    repair:
      "Move the entry into its owning component or remove it if it is a placeholder or generated artifact.",
    documentation: ["docs/architecture.md#2-empty-base-and-top-level-responsibilities"],
    aiFixable: true,
  },
  "CORE-004": {
    title: "Optional ownership area is only partially activated",
    explanation:
      "Optional contracts and technical-package areas appear with documentation and a real component, or remain absent.",
    repair:
      "Complete the activated area and its navigation documents, or remove both empty area roots.",
    documentation: ["docs/architecture.md#2-empty-base-and-top-level-responsibilities"],
    aiFixable: true,
  },
  "CORE-005": {
    title: "Governance path uses an unsafe symbolic link",
    explanation:
      "Governance, documentation, and registered root paths must resolve inside the repository without symbolic-link substitution.",
    repair:
      "Replace the symbolic link with an owned regular file or directory inside the repository.",
    documentation: ["docs/root-entries.md"],
    aiFixable: true,
  },
  "CORE-006": {
    title: "root-entries.json is invalid",
    explanation:
      "The root registry is strict executable governance configuration and must remain unambiguous.",
    repair:
      "Correct the reported manifest field while preserving a real repository-wide purpose for every declaration.",
    documentation: ["docs/root-entries.md#manifest-version-1"],
    aiFixable: true,
  },
  "MAP-001": {
    title: "Application and application document do not map one-to-one",
    explanation: "Every activated app has exactly one owning document.",
    repair: "Create the missing app document or remove the orphaned document or placeholder app.",
    documentation: ["docs/apps/README.md"],
    aiFixable: true,
  },
  "MAP-002": {
    title: "Context and context document do not map one-to-one",
    explanation: "Every activated bounded context has exactly one owning document.",
    repair:
      "Create the missing context document or remove the orphaned document or placeholder context.",
    documentation: ["docs/contexts/README.md"],
    aiFixable: true,
  },
  "MAP-003": {
    title: "Project map does not link an activated component",
    explanation: "docs/index.md is the navigation entrypoint for every real component.",
    repair:
      "Add the component document to the matching section of docs/index.md and remove its empty-state declaration.",
    documentation: ["docs/index.md"],
    aiFixable: true,
  },
  "MAP-004": {
    title: "Contract and contract document do not map one-to-one",
    explanation: "Every activated boundary contract has exactly one owning document.",
    repair:
      "Create the missing contract document or remove the orphaned document or unqualified placeholder contract.",
    documentation: ["docs/architecture.md#7-ports-collaboration-and-boundary-contracts"],
    aiFixable: true,
  },
  "MAP-005": {
    title: "Technical package and package document do not map one-to-one",
    explanation: "Every qualified technical package has exactly one owning document.",
    repair:
      "Create the missing package document or remove the orphaned document or unqualified placeholder package.",
    documentation: ["docs/architecture.md#6-technical-packages"],
    aiFixable: true,
  },
  "MAP-006": {
    title: "Project map still declares an activated area empty",
    explanation: "Empty-state text must change atomically with the first real component.",
    repair:
      "Remove the None declaration and link every activated component document in that section.",
    documentation: ["docs/index.md"],
    aiFixable: true,
  },
  "NAME-001": {
    title: "Component name is not portable",
    explanation: "Component identifiers use portable kebab-case across filesystems and tools.",
    repair:
      "Rename the component directory and its document together, then update imports and links atomically.",
    documentation: ["docs/architecture.md#8-evolution-and-delayed-abstraction"],
    aiFixable: true,
  },
  "NAME-002": {
    title: "Technical package uses a generic bucket name",
    explanation:
      "A technical package owns one proven capability rather than miscellaneous shared code.",
    repair:
      "Keep the implementation with its current owner or rename it after the accepted technical capability.",
    documentation: ["docs/architecture.md#6-technical-packages"],
    aiFixable: false,
  },
  "DOC-001": {
    title: "Repository-local documentation link is invalid",
    explanation: "Navigation and Code map links must resolve safely inside the repository.",
    repair: "Correct or remove the reported link without replacing it with an absolute local path.",
    documentation: ["docs/architecture.md#10-documentation-and-decisions"],
    aiFixable: true,
  },
  "DOC-002": {
    title: "Component Code map is missing or does not reach owned code",
    explanation: "The Code map connects logical responsibilities to current implementation paths.",
    repair:
      "Add or correct the Code map table so each current logical role links inside the owning component.",
    documentation: ["docs/apps/README.md", "docs/contexts/README.md"],
    aiFixable: true,
  },
  "DOC-003": {
    title: "Component document does not expose all active check sources",
    explanation:
      "Humans and agents must be able to navigate from the component document to every source contributing to its normalized check plan.",
    repair:
      "Link package.json when its default check is active and checks.json when explicit checks are active.",
    documentation: ["docs/component-checks.md"],
    aiFixable: true,
  },
  "DOC-004": {
    title: "Technical package lacks current independent consumers",
    explanation:
      "A shared technical owner exists only after current consumer evidence meets the promotion rule.",
    repair:
      "Keep the implementation with its current owner until two qualifying consumers exist, or correct stale consumer evidence.",
    documentation: ["docs/architecture.md#6-technical-packages"],
    aiFixable: false,
  },
  "DOC-005": {
    title: "External distribution documentation is incomplete",
    explanation:
      "Externally supported artifacts require visible consumers, distribution, and compatibility policy.",
    repair:
      "Complete the reported section and link its checked distribution manifest or compatibility evidence.",
    documentation: ["docs/component-checks.md#external-technical-package-compatibility"],
    aiFixable: true,
  },
  "DIST-001": {
    title: "Technical-package distribution manifest is invalid",
    explanation: "External distribution metadata is strict executable governance configuration.",
    repair: "Correct the reported distribution.json field without weakening consumer evidence.",
    documentation: ["docs/architecture.md#6-technical-packages"],
    aiFixable: true,
  },
  "DIST-002": {
    title: "External consumer evidence is invalid",
    explanation:
      "External qualification requires safe, current, independently identifiable consumer evidence.",
    repair:
      "Correct the reported consumer identity or evidence reference; do not invent consumer evidence.",
    documentation: ["docs/architecture.md#6-technical-packages"],
    aiFixable: false,
  },
  "WORKSPACE-001": {
    title: "Root Bun workspace coordination is invalid",
    explanation:
      "The root is a private coordinator with the four governed workspace areas and one root bun.lock.",
    repair:
      "Restore the exact governed workspace patterns, remove nested or alternate JavaScript lockfiles, and keep product dependencies out of the root package.",
    documentation: ["docs/technology.md#bun-workspace-and-public-surfaces"],
    aiFixable: true,
  },
  "WORKSPACE-002": {
    title: "Workspace package identity or public-surface declaration is invalid",
    explanation:
      "Every activated Bun or TypeScript component has one unique portable package identity and an explicit valid exports surface.",
    repair:
      "Choose the accepted component package name and declare only its supported public entrypoints; use an empty exports object when the component is intentionally not importable.",
    documentation: ["docs/technology.md#bun-workspace-and-public-surfaces"],
    aiFixable: false,
  },
  "WORKSPACE-003": {
    title: "Workspace dependency declaration is invalid or missing",
    explanation:
      "A component names every direct workspace dependency explicitly and binds it through workspace:* without aliases.",
    repair:
      "Declare the reported provider by its package name with workspace:* in each required dependency field, or remove an unused access after checking ownership.",
    documentation: [
      "docs/technology.md#bun-workspace-and-public-surfaces",
      "docs/architecture.md#3-dependency-direction",
    ],
    aiFixable: true,
  },
  "WORKSPACE-004": {
    title: "Workspace dependency direction is forbidden",
    explanation:
      "The physical workspace graph must preserve the repository's logical ownership direction and keep the root outside product dependencies.",
    repair:
      "Move the behavior or dependency to its accepted semantic owner and consume a permitted public surface; do not weaken the rule or add a forwarding package.",
    documentation: [
      "docs/architecture.md#3-dependency-direction",
      "docs/architecture.md#6-technical-packages",
    ],
    aiFixable: false,
  },
  "WORKSPACE-005": {
    title: "Source access or an export target bypasses a component boundary",
    explanation:
      "Declared export targets stay inside their owner, and static Bun, JavaScript, and TypeScript access crosses components only through provider exports.",
    repair:
      "Keep export targets inside their owner and replace escaping or deep imports with an accepted public package entrypoint, or revise ownership with semantic review.",
    documentation: [
      "docs/technology.md#bun-workspace-and-public-surfaces",
      "docs/architecture.md#3-dependency-direction",
    ],
    aiFixable: false,
  },
  "GATE-001": {
    title: "Component check configuration is invalid",
    explanation: "Every component must expose one valid normalized native correctness plan.",
    repair:
      "Correct package.json#scripts.check or checks.json according to the reported field and component check protocol.",
    documentation: ["docs/component-checks.md"],
    aiFixable: true,
  },
  "GATE-002": {
    title: "Component check is blocked during preflight",
    explanation:
      "Applicable gates must have a safe working directory, required environment, and resolvable executable before execution.",
    repair:
      "Resolve the reported prerequisite or use an explicit platform requirement when the gate is genuinely platform-specific.",
    documentation: ["docs/component-checks.md#root-commands"],
    aiFixable: false,
  },
  "GATE-003": {
    title: "Component check is not applicable on this host",
    explanation: "A platform skip is partial evidence rather than a successful execution.",
    repair: "Run the same Doctor plan on a compatible verification host before delivery.",
    documentation: ["docs/component-checks.md#root-commands"],
    aiFixable: false,
  },
};

const UNKNOWN_RULE: Omit<DoctorRule, "code"> = {
  title: "Repository governance rule failed",
  explanation: "The repository does not currently satisfy one of its registered governance rules.",
  repair:
    "Inspect the reported path and governing documentation before changing ownership or behavior.",
  documentation: ["docs/index.md"],
  aiFixable: false,
};

export function doctorRule(code: string): DoctorRule {
  return { code, ...(RULES[code] ?? UNKNOWN_RULE) };
}

export function registeredDoctorRuleCodes(): string[] {
  return Object.keys(RULES).sort();
}
