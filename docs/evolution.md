# Evolution protocol

This protocol keeps the repository small while making future growth
predictable for humans and AI agents.

## 1. Use scenarios as temporary pressure tests

A real or hypothetical project scenario is validation input, not template
content. Keep scenario cards, product names, feature implementations, provider
choices, and generated instances outside this repository or in disposable
temporary directories.

For each scenario, map every requirement pressure to one of these axes:

| Axis | Question |
| --- | --- |
| App delivery | Does this create an independently operated runtime or product-facing delivery boundary, and which entrypoints or public surfaces share it? |
| Bounded context | Does this introduce distinct business language, rules, or ownership? |
| Boundary | Does collaboration cross a process, deployment, language, or ownership boundary? |
| Technical edge | Does an app need a new delivery channel or external capability? |
| Technical reuse | Do two current independently runnable apps have locatable call sites needing the same exercised technical semantics, rather than shared business or wire behavior? |
| External distribution | Do at least two independent current consumers, including one outside the repository, need the same non-business artifact and an explicit public-surface compatibility obligation? |
| Business delivery | Does an independently released artifact expose product-specific use cases, which contexts and contracts retain semantics, and what compatibility obligation does the delivery app own? |
| Deployment grouping | Which handlers, triggers, and artifacts are released, rolled back, configured, permissioned, scaled, operated, and retired together? |
| Artifact isolation | Can each independently deployable app build and start from only its declared dependency closure, with sibling app source absent? |
| Operational recovery | Which state is a rebuildable execution position, which state is durable business progress, and which crash windows can repeat or lose an effect? |
| File shape | Has a role reached the current technology profile's accepted grouping trigger? |
| Verification | Which deterministic checks or quality evaluations prove the change? |
| Automation | Which repeated maintenance step is now stable enough to automate? |

Record what the current rules support, where the scenario creates friction, and
which assumptions need another scenario.

## 2. Generalize before changing the template

A scenario conclusion may enter the template only when all of these are true:

1. It can be stated without product names, business entities, routes, screens,
   vendors, or framework-specific assumptions.
2. It satisfies the current-use, ownership, dependency, and promotion rules in
   [`architecture.md`](architecture.md).
3. It names the trigger that makes the structure necessary and the case where
   it should not be used.
4. It improves the empty-to-growing path rather than prebuilding a hypothetical
   final architecture.

Compilation and distribution formats are observations, not owners. Before
adding a component kind for a library, SDK, plugin, or generated client, route
its actual responsibility first: runtime or business-delivery lifecycle to an
app, business behavior to a context, wire agreement or pure generated binding
to a contract, and a proven non-business implementation to a technical package.
A new owner requires evidence that none of those roles can express its
independent lifecycle.

Classify each conclusion as accepted, deferred pending another scenario, or
rejected as scenario-specific.

## 3. Produce a pressure decision

Use the triggers in
[`architecture.md`](architecture.md#8-evolution-and-delayed-abstraction) to
decide the narrowest valid owner. For every pressure, record:

- the affected expansion axis;
- whether the current architecture supports it;
- the observed friction rather than a guessed solution;
- the conclusion and its `accepted`, `deferred`, or `rejected` status;
- the evidence still required for a deferred conclusion;
- the neutral repository change and verification for an accepted conclusion.

This decision record belongs to the disposable scenario workspace. Only its
accepted, generalized repository change enters the template.

## 4. Apply and verify independently

Implement a generalized template change separately from its disposable scenario
instance. Then run:

1. the affected component's native checks;
2. the root `bun doctor` verification;
3. a temporary scenario-term scan supplied outside the repository;
4. an empty-to-required-structure smoke test in a disposable copy.

For a new Bun/TypeScript component, apply the physical workspace, public-export,
role-directory, and subgroup rules in
[`technology.md`](technology.md). Activate the component through the checklist
in [`apps/README.md`](../apps/README.md) or
[`contexts/README.md`](../contexts/README.md), as applicable. The change moves
tests, public exports, Code maps, check sources, dependencies, and imports
atomically.

For persistence pressure, use the creation thresholds in
[`technology.md`](technology.md#persistence-mapping-defaults). A database choice
alone creates no snapshot, mapper, or mapping directory.

External distribution, restartable workloads, independently deployed
functions, and published business-facing artifacts use the normative native
gate procedures in [`component-checks.md`](component-checks.md). A disposable
scenario additionally compares the correct semantic owner with at least one
plausible wrong owner or forbidden dependency. Green mechanics in the wrong
mapping demonstrate a review boundary; they do not justify another generic
directory heuristic.

The change is complete only when the template still contains zero scenario
business behavior, every new directory has a current template purpose, all Code
map links resolve, and the rule remains meaningful after replacing the original
scenario with a different one.

## 5. Automation threshold

Prefer executable repository checks for deterministic invariants. When the
automation trigger in
[`architecture.md`](architecture.md#8-evolution-and-delayed-abstraction) is
met, propose a generator or reusable agent Skill with the observed scenarios,
stable workflow, and failure cases as evidence. Until that proposal is
accepted, keep the workflow explicit and manual.
