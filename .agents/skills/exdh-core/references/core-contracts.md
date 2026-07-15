# Core Protocol v2: shared protocol

## Rules

Use these objects for ExDH workflow handoffs. The notation is descriptive, not
project source.

- Use numeric `schemaVersion: 2` and the exact `kind` discriminator.
- Treat fields as required unless marked `?`; keep required empty arrays.
- Use stable opaque IDs and repository-relative portable paths.
- Separate observations, proposals, confirmation, and evidence.
- Reject missing or unsupported versions. Never silently translate v1.
- Keep workflow handoffs task-local by default.
- Persist only qualifying `DecisionRecord` objects under the fixed
  `.exdh/decisions` path. A historical record never overrides current Domain
  or executable facts.

## Shared values

```ts
type EvidenceStatus = "pass" | "fail" | "blocked" | "skip" | "not-run";
type Severity = "info" | "warning" | "error";
type Confidence = "low" | "medium" | "high";

type Classification =
  | "local-defect"
  | "environment-gap"
  | "architecture-pressure"
  | "delivery-evidence-gap"
  | "unknown";

type RecommendedWorkflow =
  | "exdh-feature"
  | "exdh-evolve"
  | "manual-review"
  | "environment"
  | "none";

interface EvidenceRef {
  kind: "command" | "path" | "runtime" | "review";
  ref: string;
  status: EvidenceStatus;
  detail: string;
}

interface Observation {
  kind: string;
  ruleCode?: string;
  severity: Severity;
  path?: string;
  evidence: EvidenceRef[];
  confidence: Confidence;
}

interface Confirmation {
  status: "required" | "confirmed";
  evidence?: string;
}
```

`not-run`, `blocked`, and `skip` are never rendered as `pass`.

## Contract families

Load this shared file plus only the family consumed by the current workflow:

| Family | Interfaces | Consumers |
| --- | --- | --- |
| [Feature](feature-contracts.md) | `FeatureContract`, `DeliveryEvidence`, `PressureCandidate` | Feature; Evolve when consuming feature evidence |
| [Health](health-contracts.md) | `HealthReport`, `EvolutionBrief` | Doctor; Evolve when consuming a brief |
| [Evolution](evolution-contracts.md) | `EvolutionContract`, `DecisionRecord`, `CorePressureProposal` | Evolve; Doctor record validation |

Every Skill links its required family directly. Do not load unrelated families
only because they share Core Protocol version 2.

## Compatibility and rendering

Doctor JSON schema v2 is a separate deterministic interface. Natural-language
summaries are views of complete structured objects and may not add evidence or
approval. Adding a field, changing meaning, or extending an enum requires a
future explicit Core Protocol decision outside product Evolve.
