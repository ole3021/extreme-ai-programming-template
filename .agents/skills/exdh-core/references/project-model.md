# Project model

## Ownership

- **App**: an independently operated runtime or independently released
  product-facing delivery boundary. It owns entrypoints, composition,
  presentation or delivery adapters, technical implementations, configuration,
  resources, lifecycle, and delivery evidence. For HTTP delivery it owns
  method, path, router, handler, URL parsing, dispatch, CORS, and status mapping
  by default.
- **Context**: a boundary owning one business language, rules, application use
  cases, and controlled public surface. Domain code is technology-independent;
  application code orchestrates behavior through ports.
- **Boundary Contract**: the smallest versioned serializable wire agreement
  required by independently evolving participants. It owns no Domain Model,
  adapter, business orchestration, matcher, URL parser, route registration,
  dispatch, CORS, or framework integration.
- **Technical Package**: a focused non-business implementation promoted only
  after qualifying current consumers need identical exercised semantics.
- **Port**: an application-owned capability need. An adapter translates that
  need or a public surface to a technical/external mechanism.

A route, screen, table, handler, framework, provider, deployment file, native
module, or publication format does not decide semantic ownership. Canonical
HTTP method and path enter a Contract only after confirmation that independently
evolving participants require one public HTTP protocol and compatibility
lifecycle. Even then, route matching and execution remain App-owned.
Without that exception, each consuming App's adapter declares only the
endpoints it actually uses; it does not import a Service-wide route inventory.

## Dependency direction

```text
delivery adapter -> Context public surface -> application -> domain
composition root -> adapters + Context public surfaces
outbound adapter -> application port
App -> qualified technical Package -> provider mechanism
independent participant -> Boundary Contract
```

- Domain imports neither application, App, framework, provider, environment,
  clock, network, database, nor filesystem mechanisms.
- Application may depend on its own Domain and ports, never on adapters or Apps.
- Apps consume Context, Contract, and qualifying Package public surfaces; one
  App never imports another.
- One Context never imports another Context's internals.
- Contracts do not depend on Contexts, Apps, or Packages.
- Packages never depend on Apps or Context internals. Package dependency graphs
  remain acyclic.
- Composition wires dependencies and contains no validation, use-case flow,
  persistence mapping, or business decision.

## Public surfaces

Expose the smallest current surface. Consumers use declared package exports or
the equivalent native boundary and never deep-import implementation. A Context
may expose application operations, owned ports, and a narrow reconstruction
mapping only after a real adapter requires it. A Contract exposes only its wire
agreement, plus canonical method/path only for a confirmed public HTTP
protocol. An App otherwise owns its delivery API and compatibility lifecycle.

## Delayed structure

Begin with the smallest owner that expresses accepted behavior. Promote or
split only for current semantic pressure such as independent identity or
lifecycle, distinct invariants or language, a qualifying second consumer,
unclear public ownership, or stable repeated friction. File size, symmetry,
anticipated reuse, pattern completeness, and one failure are non-triggers.

## Verification ownership

Every activated App, Context, Contract, and Package owns a machine-discoverable
native aggregate gate. Root Doctor validates and runs registered gates but does
not prescribe product test layers or infer semantic ownership. A green gate
proves only its exercised claim; consumer independence, release authority, and
business ownership still require review.
