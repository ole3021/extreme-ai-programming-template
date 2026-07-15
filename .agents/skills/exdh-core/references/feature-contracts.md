# Core Protocol v2: feature contracts

Read with [the shared protocol](core-contracts.md).

```ts
interface FeatureContract {
  schemaVersion: 2;
  kind: "FeatureContract";
  id: string;
  status: "draft" | "confirmed";
  summary: string;
  intent: { actor: string; goal: string; businessResult: string };
  language: Array<{ term: string; meaning: string }>;
  rules: Array<{ id?: string; statement: string }>;
  scenarios: Array<{
    type: "success" | "rejection" | "edge";
    given: string;
    when: string;
    then: string;
  }>;
  scope: { in: string[]; out: string[] };
  ownership: Array<{
    kind: "app" | "context" | "contract" | "adapter" | "technical-package";
    name: string;
    responsibility: string;
    state: "existing" | "activate";
  }>;
  publicSurface: {
    changes: string[];
    compatibility: string[];
    migration: string[];
  };
  acceptanceCriteria: string[];
  evidencePlan: EvidenceRef[];
  openQuestions: string[];
  confirmation: Confirmation;
}

interface DeliveryEvidence {
  schemaVersion: 2;
  kind: "DeliveryEvidence";
  id: string;
  subject: { kind: "feature" | "evolution"; contractId: string };
  outcome: "complete" | "partial" | "blocked";
  changes: Array<{ path: string; purpose: string }>;
  checks: EvidenceRef[];
  runtimePaths: EvidenceRef[];
  platformSkips: EvidenceRef[];
  unresolvedClaims: string[];
  pressureCandidates: PressureCandidate[];
}

interface PressureCandidate {
  schemaVersion: 2;
  kind: "PressureCandidate";
  id: string;
  source: "exdh-feature" | "exdh-doctor";
  scope: string[];
  observation: string;
  evidence: EvidenceRef[];
  classification: Classification;
  suspectedAxes: string[];
  recurrenceKey?: string;
  blockedClaims: string[];
  coreConstraints: string[];
}
```

Confirm a Feature Contract only after one human semantic decision. Merge its
accepted meaning into the Domain Model; do not persist a routine contract.
`DeliveryEvidence.outcome: "complete"` requires all claim-required evidence to
pass with no unresolved claim or platform skip. A Pressure Candidate records
observed friction, not a selected design; recurrence does not prove pressure.
