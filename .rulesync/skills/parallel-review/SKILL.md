---
name: parallel-review
description: >-
  Review a diff, plan, or implementation with fresh-context reviewers and evidence-based synthesis. Use for parallel/adversarial review or as the reviewer-selection method inside review-loop.
targets:
  - pi
  - claudecode
  - codexcli
  - opencode
---

# Parallel Review

Provide independent inspection and a synthesized report, not another implementation loop. The caller may be the main session or a delegated executor; it need not be a top-level controller. Reviewers remain read-only and do not delegate.

## Scope and coverage

Read the requested target, applicable instructions, and documented repository or module coding standards (`CODING_STANDARDS.md`, `CONTRIBUTING.md`, or path-scoped rules) before dispatch. Identify the requirements, stable revision/diff boundary, available evidence, and independent failure domains. A plan or document review uses its own source and correctness criteria; do not require a code diff or executable tests where none apply.

Review completion checks three symmetric criteria:
1. Approved requirements and behavioral expectations are satisfied.
2. Concrete risks within the project's operating context and trust boundaries are addressed.
3. No unauthorized architectural commitments, shadow control planes, or unrequested compatibility lock-ins were introduced.

Use the caller's explicit count and angles. For standalone parallel review, default to **two** reviewers; add a third for a materially distinct risk. A workflow reusing this method may select **one** reviewer for an ordinary issue. Honor user-specified counts; do not manufacture generic specialties merely to reach a default number.

Assign scopes before dispatch, without asking the user to manage reviewer selection. For code/issue review, ensure requirements, correctness, regression coverage, and architectural/compatibility restraint have an owner; additional views focus on actual independent risks. Useful domains include security/privacy, persistence/concurrency, contracts/integration, test adequacy, UX/accessibility, and documentation fidelity. Actively flag unauthorized **shadow control planes** (parallel state/digest ledgers or custom recovery protocols duplicating an existing state authority) and **compatibility lock-ins** (newly introduced rejection conditions on compatible versions, unknown fields, mutable content hashes, historical records, or valid paths lacking requirement authority) alongside functional defects; generic stylistic nitpicks remain non-blocking. A single reviewer covers the whole required scope rather than only one narrow specialty.

For whole-spec review, map all current acceptance requirements and cross-ticket behavior to the review scopes. Avoid both duplicated full reviews and gaps caused by everyone inspecting only a specialty.

**Select `Review Mode` explicitly (caller-determined, never guessed by the reviewer):**
- Automated workflows (`review-loop` work-unit reviews, automatic whole-spec final acceptance, or any caller running an active implementation/acceptance gate) **must** set `Review Mode: Execution`. An implementation agent must not switch `Execution` to `Standalone`.
- Direct user invocations of `/parallel-review` default to `Review Mode: Standalone` unless the user explicitly asks for execution-gate output only.

## Dispatch

Use fresh context unless the user explicitly requests otherwise; disclose inherited context rather than presenting it as independent. Supply each reviewer only:

- The target, stable base/revision, assigned coverage, original requirements/constraints, and applicable repo/module coding standards.
- Accessible source and validation-evidence pointers; not the author's implementation chat or self-assessment as a substitute for inspection.
- Read-only/no-delegation scope, explicit `Review Mode` (`Execution` or `Standalone`), and the inline mode contract below.

Ask for actionable findings with severity, file/section evidence, impact, smallest safe repair, and explicit grounding in (a) an unmet approved requirement/AC or behavioral regression, (b) a concrete failure path—introduced or exposed by the reviewed diff, or directly affecting the current work unit's behavior and acceptance criteria—reachable within the project's operating environment and trust assumptions (including severe reachable defects such as data loss, duplicate financial posting, or auth bypass even if not yet observed in production, while excluding speculative adversarial or extreme race scenarios outside the project's trust boundary), or (c) an unauthorized architectural commitment, shadow control plane, or unrequested compatibility lock-in introduced by the diff. Where trust assumptions are not explicitly documented, ground risk judgments in the established product contract and actual deployment context; escalate material uncertainty rather than assuming universal trust or a hostile local environment.

Evaluate questionable mechanisms before proposing additive fixes: if a newly introduced or expanded mechanism is unnecessary for approved requirements, recommend removal; if an existing authoritative component can satisfy the requirement, recommend reuse; otherwise, narrow its scope or constraints before repairing its internal implementation.

**Materiality and proportionality:** Judge both findings and implied repairs against the component's actual purpose, supported operating conditions, resource ownership, and practical consequences:
- Do not promote low-impact, reasonably recoverable edge cases (especially in local development/test helpers or auxiliary paths) to blocking `Required fixes` solely because a more defensive implementation is possible.
- Prefer the simplest authorized recovery behavior—such as bounded retry, recreation of disposable/undelivered resources, or clear failure reporting for operator/caller action—over inventing new persistent state tracking, fine-grained resume protocols, or automated recovery engines.
- Do not infer stronger concurrency, persistence, recovery, or integrity guarantees than the approved product contract requires. Explicit acceptance criteria, committed/user-owned data-safety boundaries, and material behavioral regressions remain blocking.

Embed the active mode contract inline in every dispatched reviewer prompt so fresh-context reviewers do not guess (do not demand a finding quota or broad best-practice essays; where the caller requests criterion judgments, include their evidence and limits):

- **Inline prompt block for `Review Mode: Execution`**:
  > `Review Mode: Execution` — Active delivery gate whose findings go to an implementation agent. Return **only** `Required fixes` (material defects introduced/exposed by the reviewed diff or directly affecting this work unit's behavior/ACs, calibrated to the component's role, resource ownership, and declared product contract) and `Unverified required checks` (or `No findings`). Prefer the simplest authorized recovery (bounded retry, disposable-resource recreation, or clear failure) over new state tracking or stronger unrequested guarantees. Do **not** generate or output optional improvements, adjacent refactoring suggestions, style polish, unrelated pre-existing defects or historical observations, or speculative hardening outside declared trust boundaries.
- **Inline prompt contract for `Review Mode: Standalone`**: Request `Required fixes`, `Unverified required checks`, and `Optional observations` (for human evaluation).

Contract definitions:
1. **`Required fixes`**: concrete defects grounded in (a)–(c) above. Unrelated pre-existing defects outside the reviewed diff that do not affect the current work unit's behavior or ACs are never `Required fixes`. Tag each item's repair authority as `in-scope` (resolvable within approved scope and architecture) or `requires-authorization` (minimum safe fix requires a new architectural commitment, external compatibility constraint, or scope decision). Severity ranks priority within `Required fixes`; it never promotes non-contractual ideas into required work. `No findings` is a valid, expected result when the contract holds.
2. **`Unverified required checks`**: strictly checks mandated by the ticket/spec or established project delivery gates that remain unrun or unverified. Do not invent ad-hoc Full E2E or extra test mandates.
3. **`Optional observations`** (*`Standalone` mode only; omitted and ungenerated in `Execution` mode*): non-blocking polish, refactoring ideas, unrelated pre-existing defects noticed outside the target scope, or broader observations for the user.

Run independent views concurrently when supported. Reviewers inspect actual sources, reuse valid evidence, and run only missing focused checks. Assign broad/expensive validation once to an authorized owner. Keep the target stable during review; relevant changes invalidate affected conclusions.

### Two-stage review (large diffs and releases)

For large multi-module diffs, release reviews, or whole-spec acceptance where sending the entire raw diff to a deep-reasoning reviewer would dilute focus or waste context, use a two-stage read-only pipeline instead of duplicating full-diff reads (do not use this for ordinary small issues):

1. **Stage 1 — Triage (broad/fast reviewer):** Inspect the full diff (excluding lockfiles, generated files, and static assets), commit log, and original requirements/ACs. Produce a concise **High-Risk Change List** surfacing both correctness/security risk hotspots (schema/migrations, state machines & concurrency, auth/trust boundaries, external API contracts, release/config/rollback risks) and over-locking/complexity hotspots (shadow state ledgers, new rejection gates, swallowed error diagnostics, implementation-coupled tests) with exact file paths, symbols/line ranges, and key snippets, plus a brief file-coverage note listing inspected files and skipped low-risk areas.
2. **Stage 2 — Deep Audit (deep-reasoning reviewer):** Receive the High-Risk Change List, key snippets, and relevant spec/ADR constraints to focus on failure modes, race conditions, invariants, security boundaries, and rollback paths. Keep read access to the repository and raw diff so Stage 2 can spot-check surrounding code or skipped files on demand rather than treating Stage 1's summary as the sole source of truth.

## Synthesize

The caller checks findings against evidence and scope, merges duplicates, and synthesizes according to the active `Review Mode`. Under **`Review Mode: Execution`**, retain only accepted `Required fixes` (separated into `in-scope` vs. `requires-authorization`), `Unverified required checks`, and concise rejection notes for durable records—never surfacing optional improvements as tasks. Under **`Review Mode: Standalone`**, synthesis may also present `Optional observations` to the user for human judgment. Newly introduced long-lived mechanisms or external restrictions carry the burden of justification from approved requirements; presence in the current diff does not make an unjustified mechanism an accepted baseline. Resolve conflicting claims by inspection or a focused check, not majority vote. This is targeted synthesis, not another full review of everything.

Agent completion/error status is not a correctness verdict. Preserve usable results even after a transport failure; retry only missing material coverage, not the entire group. Report unavailable checks and truncated/missing evidence honestly. Do not label an incompletely reviewed target clean.

## Authorized fixes

Standalone review is read-only unless the user explicitly requests `autofix` or otherwise authorizes fixes. Quoting or discussing the word is not authorization. A caller already executing an authorized implementation/fix loop needs no repeat approval for routine in-scope repairs.

Return accepted repairs to that existing writer using a **closed-list writer payload**: whether routing fixes in `review-loop`, `Lead` relay/whole-spec repair, or `Standalone` review with `autofix`, send **only** explicitly accepted `in-scope` `Required fixes`. Physically omit `Optional observations`, deferred/rejected items, and unapproved `requires-authorization` items from the writer prompt—never include them as "optional", "while you're in the file", or "for reference". If standalone `autofix` has no writer, use one authorized writer for accepted `in-scope` `Required fixes` only; reviewers never switch into writers. Run affected validation and report the resulting state. Optional improvements and `requires-authorization` items require separate user authorization.

Do not start another review-loop from this skill or automatically repeat the parallel group. The calling execution workflow owns any warranted targeted re-review and final acceptance. Without repair authorization, report the findings and request permission only if the user wants them applied.
