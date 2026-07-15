# Core Protocol v2: health contracts

Read with [the shared protocol](core-contracts.md).

```ts
interface HealthReport {
  schemaVersion: 2;
  kind: "HealthReport";
  id: string;
  mode: "diagnose" | "verify";
  source: {
    command: string;
    exitCode: number | null;
    doctorSchemaVersion?: 2;
  };
  result: "clear" | "issues" | "partial" | "blocked";
  summary: string;
  observations: Observation[];
  checks: EvidenceRef[];
  platformSkips: EvidenceRef[];
  blockedClaims: string[];
  missingEvidence: string[];
}

interface EvolutionBrief {
  schemaVersion: 2;
  kind: "EvolutionBrief";
  id: string;
  source: { workflow: "exdh-doctor"; healthReportId: string };
  scope: string[];
  observations: Observation[];
  classification: Classification;
  suspectedAxes: string[];
  recurrenceKey?: string;
  blockedClaims: string[];
  coreConstraints: string[];
  recommendedWorkflow: RecommendedWorkflow;
}
```

`clear` in diagnose means no deterministic diagnostic error; it never means
component gates ran. Doctor may recommend a workflow but cannot approve a
structural solution or invoke it.
