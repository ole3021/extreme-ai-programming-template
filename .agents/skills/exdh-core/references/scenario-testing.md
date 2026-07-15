# Disposable scenario testing

Use this protocol only to pressure-test the template or ExDH workflows with
temporary product projects. It is not part of ordinary Feature delivery.

## Isolate each scenario

- Create each project outside the template repository, or below ignored
  `demo/` only when the user explicitly asks to retain the final result.
- Copy the current working tree, including task-scoped uncommitted files, but
  exclude `.git`, `node_modules`, `demo`, `dist`, `coverage`, and
  `.exdh-local`. Include the `.exdh/doctor` runtime but exclude
  `.exdh/doctor/self-test`; generated projects verify the public Doctor entry,
  not template-author self-tests.
- Give every scenario its own directory. Rebuild or delete it between rounds;
  never reuse product state as if it were template state.
- Inside a disposable copy, treat that copy directory as the logical ExDH
  repository root even when `.git` is intentionally absent. Protect the copied
  baseline and report missing VCS comparison as an evidence gap.
- Do not copy scenario business behavior, Contexts, Apps, or Contracts back
  into the template.

## Exercise growth, not scaffolding alone

For each scenario, deliver an initial vertical slice, add one behavior, then
repair or change one behavior. Evaluate:

1. whether the Domain Model explains the product without code;
2. whether ownership and dependency direction remain clear;
3. whether the first slice activates only justified components;
4. whether later work updates the same business truth;
5. whether the repair remains readable and evolvable;
6. whether native tests, full Doctor, and a real runtime path support the
   delivery claims.

Use different complexity levels and operating shapes. Record observations in
the task result, not in the disposable project, unless the user asks for a
retained evaluation artifact.

## Feed back only generalized evidence

Change the template or a Skill only when evidence is reusable beyond one
scenario. Prefer issues repeated across rounds. A single project's desired
abstraction, framework, persistence choice, or business rule is not Core
pressure.

The final retained demo is still a product project. It must obey the same Core
Protocol and contain no evaluation notes or copied template governance docs.
