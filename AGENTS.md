# Additional Conventions Beyond the Built-in Functions

As this project's AI coding tool, you must follow the additional conventions below, in addition to the built-in functions.

# Coding Discipline

Keep modules deep, state authoritative in one place, and validation proportional to real trust boundaries. Simplify by deleting duplicate responsibility, never by moving it into a heavier generic framework.

- **Validate once at trust boundaries**: Perform input, configuration, credential-reference, and artifact admission once at the ingestion or lock-acquisition boundary, then pass typed validated values internally. Acquire the lock before reading authoritative local state once rather than reading pre-lock and comparing fields later. Under an active local lock, trust in-memory state and atomic writes rather than re-reading, re-hashing, or re-parsing unchanged local files. Verify external processes, services, remote nodes, or cluster/database resources through the owning system's supported interface, protocol, or readiness API rather than duplicating low-level runtime identity proofs (unless the project itself builds low-level system/runtime tooling).
- **Single authority and no shadow control plane**: Keep one authoritative durable record per workflow; secondary scheduling, cache, or UI views project state rather than duplicate state machines or invariant checks. When an underlying or external component (such as Git, the OS/service manager, orchestrator, workflow engine, migration tool, or database) already owns authoritative state, rely on its native observations and guarantees rather than building a parallel state ledger, digest chain, or custom coordination/retry protocol merely to increase local verifiability. Share small execution helpers across similar steps without forcing distinct domain protocols into a generic table-driven engine, replacing typed fields with untyped maps, or bundling persistence-schema rewrites into feature work.
- **Compatibility preservation**: Preserve declared input, schema, dependency, and environment compatibility by default. Do not add unrequested rejection gates—such as exact version equality where compatible ranges work, content-hash binding on mutable operational inputs, stricter unknown-field failure, historical-record gating of current operations, or narrower path restrictions—unless required by an approved contract or security boundary.
- **Bounded recovery and stop-on-uncertain-effect**: Converge an interrupted step from live observation only when its complete terminal state is observable. For non-idempotent mutations where service health cannot prove data completeness (such as partial data imports or migrations), preserve state and halt for intervention rather than guessing or building auto-repair engines. Do not leave incident-specific recovery branches, historical hash allowlists, or one-off salvage commands in production code.
- **Safe, actionable diagnostics**: Surface existing non-secret diagnostic context (exit status, error codes, failing step, source location) in error messages. Redact secret values at the boundary without masking failure causes behind opaque fallback strings, dumping raw secret-bearing output, or inventing a new diagnostic framework.
- **Behavioral tests over structural lock-in**: Test observable behavior, state transitions, and error contracts through module interfaces. Do not write tests that grep source files for literal substrings, enforce AST naming prefixes, lock down non-contractual task/log labels, or test local test-only helper predicates in isolation.

# Engineering Workflow

Use the stages relevant to the user's request. Existing approved plans and decisions remain valid; do not restart completed stages or manufacture a specification and ticket tree for a small direct task.

Resolve documentation locations using the target project's established conventions. The paths below are defaults, not a requirement to relocate an existing documentation tree.

## Planning

For a raw feature idea, use `sketch-to-planning`.

For a conversation that already contains implementation decisions, constraints, rationale, or rejected alternatives, use `conversation-to-planning`.

For an architecture review finding or refactoring proposal, use `review-to-planning`.

When stress-testing a plan, use `grill-with-docs` against the project's current implementation, domain documentation, and applicable ADRs.

Capture resolved domain language in the project's glossary. Create ADRs for meaningful architectural decisions rather than routine details.

## Evidence and Specification

After discussion resolves decisions, use `evidence-pack` to synchronize planning and retain scoped evidence. It may also run earlier when temporary references could disappear.

Use `to-prd` to publish or update the enhanced specification, and `to-issues` to decompose it into delivery tickets.

These wrappers extend the installed `to-spec` and `to-tickets` skills. Invoking the upstream skills directly does not apply those extensions.

For tasks declaring the enhanced delivery protocol, load the installed `delivery-protocol` skill. Read mandatory requirements and decisions first; load reference details when needed.

## Execution and Review

Manual ticket execution records durable completion evidence without a separate grounding approval step.

The final acceptance review verifies the whole specification before closure. Completing implementation tickets alone does not close the spec.

Use `review-loop` for requested implementation/review/fix work: the current executor owns the work unit and calls fresh-context reviewers. Ordinary units default to one reviewer; automatic whole-spec acceptance defaults to `parallel-review`. Manual execution leaves parallel review to the user's choice.

Use `review-loop-paseo` only for requested Paseo orchestration. Its thin Lead dispatches issues and tracks completion; Implementation runs the shared loop. Delivery protocols define evidence and acceptance, not these agent roles.

For codebase architecture diagnostics and refactoring opportunities, use `improve-codebase-architecture`. Save its HTML reports under `docs/review/`.

## Completion

After TDD work completes, mark the related issue closed or implemented when one exists, and record delivered scope and verification commands.

After implementation or refactoring, use `document-architecture-decision` to capture useful finalized knowledge. Record consequential decisions in ADRs, domain language in the glossary, and explanatory implementation knowledge in concept documentation.

When all work in a planning document has shipped and required acceptance is complete, use `mark-planning-implemented` to record delivery links and archive the completed plan.

# Implementation Scope

Treat the task and approved plan as the scope contract. Implementation may derive ordinary details, but must not silently expand architecture, constraints, or threat assumptions.

- **Ordinary derivation vs. architectural authorization**: Derive ordinary implementation details (including domain schemas, standard configuration entries, or localized dependencies naturally required by the task) from approved requirements and established project architecture. Goal or implementation authorization—even with terms like "safe", "idempotent", or "recoverable"—does not automatically authorize new material architectural commitments, second state authorities, tighter external compatibility constraints, or a harsher threat model. Relevance to a requirement is neither mechanism necessity nor architectural authorization.
- **No contagion from pre-existing hardening**: Justify new configuration, environment variables, feature flags, policy layers, dependencies, or extension mechanisms by an explicit requirement or established project convention. Hypothetical benefits and pre-existing defensive patterns in nearby modules (such as legacy digests, shadow ledgers, or strict version/field lock-ins) do not by themselves authorize extending those mechanisms or restrictions into new work.
- **Preserve trust boundaries and escalate material commitments**: Preserve the project's declared trust boundaries and configuration model unless the task explicitly changes them. Resolve concerns within the approved design when possible; do not turn discovered concerns into new requirements. If a concern requires a new material architectural commitment, external compatibility constraint, or scope change, explain the concrete trigger, impact, and smallest proposed change, and obtain authorization before implementing it.
- **Keep unaffected work moving**: Continue unaffected work; pause only the part awaiting authorization or whose planned behavior or key assumption is invalidated. Report optional improvements separately without implementing them.

# Rulesync Authoring

In projects managed by Rulesync, treat the configured Rulesync input tree as the source of truth. The default source locations are `.rulesync/rules/` and `.rulesync/skills/`.

Edit source files, then run `rulesync generate` for the configured targets.

Treat generated tool directories as outputs. Edit them directly only when explicitly debugging generated output.

For remotely installed rules and skills, make shared changes in the owning source repository. Files under `.curated/` are installed artifacts.

When a project intentionally needs a local override, place it in the project's source tree and document why it differs from the shared version. Keep unrelated upstream content unchanged.

# Task Artifacts

Skill packages contain reusable instructions, scripts, and intentional reusable assets.

Keep task-specific screenshots, recordings, logs, browser dumps, generated mockups, and exports in a task-specific temporary directory, outside skill packages and evidence packs. Use `/tmp` where available, or the operating system's temporary directory.

Evidence packs contain text only: decisions, observations, relevant excerpts, commands and results, tested revisions, provenance, and known limits.

Deliberately maintained product or design assets belong in their approved source locations.

When preparing a commit, select explicit source, test, and documentation paths. Raw task captures are not commit material.

Past review records describe their tested revision. Inspect the current implementation and maintained design documents before treating a past review as evidence of the current product state.

For tasks using the enhanced delivery workflow, read the Artifact lifetime and commit boundary section of the installed `delivery-protocol` skill's `references/delivery-artifacts.md` for capture cleanup and provenance handling.

# Tool Output

Keep tool output context-efficient while preserving necessary verification and failure evidence.

- Prefer concise modes and targeted reads/searches. For large output, save the complete permitted output to a task-specific temporary file, then inspect relevant sections.
- Report the original command's exit status, a result summary, and sufficient failure context. Filtering and pipelines must not mask the original command's failure.
- State when output is filtered or truncated. Expand the inspected context when the available evidence cannot support the decision.
- Do not dump large logs, generated files, dependency trees, or full test output into context by default.
- Keep potentially useful full output on disk and report its path.
- When the task requires durable evidence, retain the relevant commands, results, failure excerpts, and provenance in its existing evidence record. Temporary log paths alone are not durable evidence.
