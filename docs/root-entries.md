# Repository-root entry protocol

The repository root is navigation and governance space, not a product-code
owner. Every version-controlled root file or directory that is not one of the
registered component or governance areas is declared in `root-entries.json`.
This makes additions such as an ecosystem workspace manifest, legal file, or
tool metadata directory explicit without assuming one technology stack.

## Manifest version 1

```json
{
  "schemaVersion": 1,
  "entries": [
    {
      "path": "workspace.config",
      "kind": "file",
      "purpose": "Coordinates native component builds from the repository root"
    }
  ]
}
```

| Manifest field | Rule |
| --- | --- |
| `schemaVersion` | Exactly `1` |
| `entries` | Non-empty array of unique root-entry declarations |

Each entry has exactly these fields:

| Field | Rule |
| --- | --- |
| `path` | One portable root-level name using letters, digits, `.`, `_`, or `-`, with no slash, absolute form, control character, reserved name, or duplicate |
| `kind` | Exactly `file` or `directory` |
| `purpose` | Non-empty single-line explanation, without control, Unicode line-separator, or bidirectional-formatting characters, of why the entry belongs at repository root rather than inside a component |

`root-entries.json`, `.git`, the required governance directories, and component
area roots are registered by the checker itself and are not repeated in the
manifest. Declared entries must exist, match their kind, and cannot be symbolic
links. The explicitly prohibited ownershipless product buckets `src`, `shared`,
`services`, `test`, and `tests` cannot be registered. Unknown fields and
unregistered root entries fail the structure check. Duplicate JSON object keys
are invalid.

Product source, fixtures, tests, and runtime assets do not become valid at the
root merely by adding a manifest entry; the architecture still requires an app,
context, contract, or technical-package owner. The manifest is for genuine
repository-wide configuration, tooling metadata, navigation, and legal files.
The stack-neutral guard validates the declaration's shape, path, kind,
existence, and symbolic-link safety. Review and affected native gates must prove
that the stated purpose is true and that the entry does not hide product
ownership.

## Local-only entries

An existing root entry that Git authoritatively reports as ignored is treated
as local-only output and is not registered. Tracked entries are not exempt even
when a matching ignore pattern exists. In a disposable copy without Git
metadata, only exact, literal top-level `.gitignore` entries receive this local
fallback; wildcard interpretation is deliberately not reimplemented. Any
unsupported negation disables all fallback exemptions so the check fails
closed.

Ignored root directories are also excluded from Markdown-link traversal. A
symbolic-link `.gitignore` is invalid, so ignore policy cannot be read from
outside the repository.

## Change protocol

When a native ecosystem requires a new repository-root entry:

1. confirm it coordinates more than one component or genuinely configures the
   repository rather than owning product behavior;
2. add the entry and its manifest record in the same change;
3. link any component-specific effects from the affected component documents;
4. run the root `bun doctor` verification and every affected native gate;
5. remove the record when the root entry is removed.
