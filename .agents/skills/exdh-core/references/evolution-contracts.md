# Core Protocol v2: evolution contracts

Read with [the shared protocol](core-contracts.md). Input objects retain their
definitions in the directly loaded Feature or Health contract family.

```ts
interface EvolutionContract {
  schemaVersion: 2;
  kind: "EvolutionContract";
  id: string;
  status: "draft" | "confirmed";
  inputs: Array<{
    kind: "user-request" | "PressureCandidate" | "EvolutionBrief";
    ref: string;
  }>;
  decisions: Array<{
    candidateId: string;
    status: "accepted" | "deferred" | "rejected";
    rationale: string;
    evidenceRequired: string[];
  }>;
  behaviorPreservation: { claims: string[]; evidence: EvidenceRef[] };
  ownershipChanges: Array<{ responsibility: string; from: string; to: string }>;
  publicSurface: { changes: string[]; compatibility: string[] };
  migrationSteps: string[];
  rollback: string[];
  verificationPlan: EvidenceRef[];
  protectedScope: string[];
  confirmation: Confirmation;
}

interface DecisionRecord {
  schemaVersion: 2;
  kind: "DecisionRecord";
  id: string;
  title: string;
  createdAt: string;
  authority: "historical";
  category: "architecture" | "boundary" | "compatibility" | "migration";
  status: "accepted" | "deferred" | "rejected";
  scope: string[];
  decision: string;
  rationale: string[];
  currentDomainRefs: string[];
  evidence: EvidenceRef[];
  consequences: string[];
  supersedes: string[];
  confirmation: Confirmation;
}

interface CorePressureProposal {
  schemaVersion: 2;
  kind: "CorePressureProposal";
  source: string;
  protectedTarget: string;
  observations: string[];
  evidence: EvidenceRef[];
  neutralCandidateRule: string;
  activationTrigger: string;
  nonTrigger: string;
  additionalScenariosRequired: string[];
  recommendedAction: "manual-review";
}
```

Only a confirmed Evolution Contract authorizes accepted product mutation; a
business-meaning change returns to Feature. Persist a Decision Record only for
a reviewed ownership, boundary, compatibility, or migration decision, always
with confirmed evidence. Supersede by ID rather than rewriting history.

Remove product names and scenario accidents from Core Pressure Proposals. One
trajectory does not prove a Core, Doctor, profile, generator, or Skill change.
