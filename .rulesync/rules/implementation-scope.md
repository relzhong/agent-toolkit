---
root: true
targets:
  - '*'
---

# Implementation Scope

Treat the task and approved plan as the scope contract. Implementation may derive ordinary details, but must not silently expand architecture, constraints, or threat assumptions.

- **Ordinary derivation vs. architectural authorization**: Derive ordinary implementation details (including domain schemas, standard configuration entries, or localized dependencies naturally required by the task) from approved requirements and established project architecture. Goal or implementation authorization—even with terms like "safe", "idempotent", or "recoverable"—does not automatically authorize new material architectural commitments, second state authorities, tighter external compatibility constraints, or a harsher threat model. Relevance to a requirement is neither mechanism necessity nor architectural authorization.
- **No contagion from pre-existing hardening**: Justify new configuration, environment variables, feature flags, policy layers, dependencies, or extension mechanisms by an explicit requirement or established project convention. Hypothetical benefits and pre-existing defensive patterns in nearby modules (such as legacy digests, shadow ledgers, or strict version/field lock-ins) do not by themselves authorize extending those mechanisms or restrictions into new work.
- **Preserve trust boundaries and escalate material commitments**: Preserve the project's declared trust boundaries and configuration model unless the task explicitly changes them. Resolve concerns within the approved design when possible; do not turn discovered concerns into new requirements. If a concern requires a new material architectural commitment, external compatibility constraint, or scope change, explain the concrete trigger, impact, and smallest proposed change, and obtain authorization before implementing it.
- **Keep unaffected work moving**: Continue unaffected work; pause only the part awaiting authorization or whose planned behavior or key assumption is invalidated. Report optional improvements separately without implementing them.
