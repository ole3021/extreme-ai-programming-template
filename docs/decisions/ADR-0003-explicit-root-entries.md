# ADR-0003: Explicit repository-root entries

**Status:** Accepted

## Context

Disposable scenarios in several native ecosystems required different
repository-wide workspace files. Allowing every root file or hidden directory
would also allow product source to bypass app, context, contract, and package
ownership. A fixed filename allowlist would make the supposedly neutral
template depend on the ecosystems already tested. Treating `.gitignore` as an
architectural authorization source was also insufficient because tracked files
can match ignore patterns and ad-hoc parsing does not reproduce Git semantics.

## Decision

- `root-entries.json` is a strict, versioned registry for every
  version-controlled root file or directory not already owned by the component
  registry or required governance roots.
- Each entry declares one root-level path, its file/directory kind, and a
  non-empty repository-wide purpose.
- Declared entries must exist and cannot be symbolic links. Unregistered root
  entries fail the structure check, including unknown hidden directories and
  root source files.
- Known generic product-code roots cannot be legitimized through the registry;
  other declared-directory semantics remain a review and native-gate boundary.
- Product behavior cannot use registration to escape component ownership.
- Local entries are exempt only when Git reports them ignored. Without Git
  metadata, disposable copies receive a conservative fallback for exact
  literal top-level ignore entries.
- Ignored directories are excluded from documentation traversal.

## Consequences

- A new ecosystem may add its native root workspace configuration without
  changing the checker, but its purpose becomes visible in review.
- Human and AI review receives an explicit claimed purpose instead of guessing
  from filename extensions. The stack-neutral guard validates declaration
  shape and path safety; it does not prove the claim's semantics.
- Adding or removing a version-controlled root entry requires one manifest
  update.
- Disposable scenario copies must carry the registry and register any local
  pressure record kept at their root.

## Rejected alternatives

- Allow every regular file and dot-prefixed directory: leaves an ownership
  bypass.
- Maintain a universal list of framework configuration filenames: couples the
  template to known ecosystems and inevitably becomes stale.
- Authorize directories merely because `.gitignore` mentions them: ignored
  patterns are not proof that committed contents are generated.
- Reimplement full Git ignore matching: duplicates a mature external protocol
  and creates divergent edge cases.
