---
name: review-loop
description: >-
  Implement, independently review, and fix a work unit through the current executor and fresh-context subagents. Use for implementation/review/fix requests or a substantial current diff; whole-spec runs finish with parallel review.
targets:
  - pi
  - claudecode
  - codexcli
  - opencode
---

# Review Loop

The current executor owns the work unit through implementation, independent review, repairs, and validation. It can be the main session or an assigned subagent; do not create another controller or writer merely to run this skill. Keep one product-code writer per worktree.

Use the requested backend and explicit provider/model/effort choices. For requested Paseo orchestration, apply [Review Loop Paseo](../review-loop-paseo/SKILL.md) once for profiles, dispatch, and notifications; it reuses this loop, not a second loop. An unavailable required role blocks the affected work; report it without silently changing providers or replacing independent review with self-review.

## Establish the work unit

Read the actual task, applicable repository rules, requirements, constraints, and relevant decisions. An explicit review-only request stays read-only; the skill name does not grant repair or delivery permission. For an existing target diff, skip implementation and start review. Reuse approved plans; resolve ordinary implementation details without re-interviewing the user. Identify the change baseline, existing edits, ownership, allowed delivery actions, and required checks. A proposed file list is navigation, not an approval gate for necessary in-scope adjacent edits.

For tasks declaring the enhanced delivery protocol, invoke the `delivery-protocol` skill (via the Skill tool when available; see [Delivery Protocol](../delivery-protocol/SKILL.md)) and follow its working-set rules. Read mapped parent criteria and shared constraints, not every linked artifact. For ordinary tasks or legacy diffs, use their actual requirements and evidence; do not manufacture a spec, criterion IDs, or an evidence pack. Load references only when the next decision needs them. A `final-review` ticket goes directly to **Whole-spec acceptance**, not to ordinary implementation.

The executor may request a bounded, read-only reviewer and, when needed, a technical advisor for this work unit. Pass each only its target, requirements/constraints, accessible references, allowed actions, and return contract. Reviewers/advisors do not edit product code or delegate. Do not give them the entire orchestration manual or implementation history.

Verify that the backend can create genuinely fresh review context. A fork/resume or a new session stuffed with old chat is not independent review. If the executor cannot dispatch, an existing authorized caller may relay the request/result within the selected backend; state the limitation and keep technical handling with the executor. Otherwise report the missing capability. Do not build a new controller or bypass tool permissions.

## Implement and validate

Reconcile the work unit and constraints, then continue through implementation, in-scope fixes, and focused checks. Grounding is part of execution, not a separate approval stop for settled work. Investigate missing facts only when needed; use TDD when requested and the project's existing test seams/runners.

For cross-module changes, exercise a thin real integrated path early, including relevant failure behavior. Expand focused tests from that feedback. When a real dependency is unavailable, state what was and was not exercised; fixtures are not native E2E proof.

Identify required broad gates and one validation owner. Use the smallest relevant checks during iteration and reuse valid results across handoffs. Run required integration/full checks at the appropriate integration or delivery boundary; rerun affected checks when code, assertions, configuration, dependencies, or requirements change. Existing hooks still run. Preserve original command exits and tested state; keep raw captures in task-specific temporary storage.

**Behavioral test self-check:** Before submitting new or changed tests for initial review, narrow re-review, or closure verification, check that:
- The behavior under test actually executes; mocks and stubs replace external dependencies rather than the target unit or resolver itself.
- Failure-path tests reach the intended failure condition rather than passing because an earlier prerequisite or setup step fails first.
- Fixtures exercise the claimed scenario without silently degrading to weaker fallbacks, and test selectors execute the intended cases rather than silently skipping or matching none.

Prefer observable behavioral outcomes over implementation-coupled spy or call-count assertions. Fold this check into existing validation—do not add a separate audit phase, report, or redundant test run.

Pause only affected work for a material scope/design change, uncertain side effects, missing authorization, or an unresolved decision. Do not turn a failed validation into a new recovery subsystem or other unapproved requirement.

## Review a stable work unit

When the cohesive change is review-ready, invoke the `parallel-review` skill (via the Skill tool when available; see [Parallel Review](../parallel-review/SKILL.md)) with **`Review Mode: Execution`** (embedding the `Execution` mode return-contract block in the reviewer dispatch prompt) and **one fresh, read-only reviewer by default**, so the reviewer returns only `Required fixes` (`in-scope` / `requires-authorization`) and `Unverified required checks`. Do not switch `Review Mode: Execution` to `Standalone` inside the implementation loop. This caller-selected count overrides that skill's standalone parallel default. Add reviewers only for requested parallel review or a material independent risk that one reviewer cannot responsibly cover.

Supply the original requirements, relevant parent criteria/constraints, correct work-unit baseline and diff, and available validation evidence. Ask for independent acceptance coverage, evidence-backed findings, and verification limits. For enhanced tickets, return local criterion judgments separately from partial parent contributions. Inspect changed/deleted tests for weakened assertions; passing tests do not alone establish acceptance.

Keep the reviewed target stable while reviewers inspect it. If it changes, disclose the new state and renew affected conclusions. Reviewers reuse valid checks and run only missing focused checks, not duplicate full suites.

## Resolve findings

The executor evaluates findings against requirements and evidence. Accept demonstrated in-scope correctness/risk defects as well as findings identifying unauthorized architectural commitments, shadow control planes, or unrequested compatibility lock-ins. Reject or defer unsupported claims, duplicates, stylistic churn, speculative hardening outside applicable trust assumptions, and unrelated refactors with concise reasons. Do not accept every suggestion or dismiss a valid blocker to declare completion.

**Closed-list repair & authorization split:** Only explicitly accepted `in-scope` `Required fixes` are authorized for code edits. Do not perform opportunistic cleanup, adjacent refactoring, or act on optional observations even if present in a relayed report. If an accepted `Required fix` is tagged `requires-authorization`, pause the affected work and escalate for authorization before editing rather than burning automatic repair passes or silently expanding architecture.

**Deletion-first repair (scoped):** Deletion-first applies to mechanisms introduced or materially expanded by the current change. When an accepted finding exposes a defect inside such a mechanism that is not required by approved requirements or core domain/financial/migration/data-safety invariants, prefer **removing or simplifying that mechanism** (along with tests coupled solely to it) rather than adding protective layers around it. For unrelated pre-existing mechanisms, report the concern separately rather than initiating an unrequested refactor. Treat complexity signals—diff disproportionate to the task, a simple slice coupling multiple core modules, state/validation layers growing across review, or repairs invalidating broad prior verification—as investigation triggers to re-evaluate the design and check for unnecessary mechanisms, not as standalone blocking verdicts when a large change is genuinely required and clean.

**Bounded repair & anti-bloat `Secondary Fix` (ordinary work units):** Repair accepted `in-scope` `Required fixes` through the existing writer under a strict two-slot post-review budget (`Primary Fix` + at most one `Secondary Fix`, sharing the single secondary slot mutually exclusively with a caller/`Lead` **Simplification Redirect**):

- **Slot 1 — `Primary Fix` + warranted `Narrow Re-review`:** Execute at most **one Primary Fix pass** for accepted `in-scope` `Required fixes` and, when warranted (material risk, disputed findings, or changed acceptance assertions; mechanical low-risk fixes with adequate validation need no re-review, and test-only edits are not automatically exempt), **one targeted Narrow Re-review** with that work unit's reviewer under `Review Mode: Execution`.
- **Slot 2 — Autonomous `Secondary Fix` (at most once):**
  - *Eligible (monotonic convergence):* Allowed **only** when Narrow Re-review shows either (1) original findings are resolved and only concrete, localized secondary defects introduced by `Primary Fix` (and/or unrun `Unverified required checks`) remain, or (2) original findings are partially unresolved, **provided** the `Primary Fix` direction is sound, the remaining gap is explicit and bounded within the touched behavioral slice, and complexity is shrinking or stable.
  - *Ineligible — Anti-bloat & non-convergence stop:* **Do NOT** enter `Secondary Fix` if (a) multiple defects cluster around a newly introduced or expanded mechanism and fixing them would expand that mechanism further (such as adding new exported coordination APIs, ownership/inode trackers, lock/queue protocols, or intermediate states/recovery branches), (b) the `Primary Fix` approach is flawed or complexity is growing, or (c) a fix requires architectural/scope authorization (`requires-authorization`). Stop immediately at `partial` / `blocked` and escalate so the caller/`Lead` can issue a **Simplification Redirect** (using the unspent secondary slot) or route to HITL.
  - *Scope guardrails:* Adjust existing implementation, local error handling, and required tests along the active behavioral slice; **must not** introduce new production modules, public coordination interfaces, configuration keys, durable state/locks/recovery engines, dependencies, or unrequested rejection gates. Run focused tests covering the modified paths and listed required checks before `Closure Verification` (defer broad unaffected regression sweeps until Closure passes if needed for final commit gates).
  - *Mandatory `Closure Verification` (verbatim inline contract):* Send the incremental diff and focused verification results to **the same work-unit reviewer session**, embedding this exact contract block verbatim (do **not** paraphrase Question 3 into an open-ended defect hunt and do **not** append the general finding-generation prompt):
    > `Closure Verification` — Strictly read-only final check of the authorized incremental repair. Inspect **only** the listed fixes/checks, the incremental diff, and the supplied verification output. Do **not** rescan untouched areas, promote pre-existing historical issues, or expand scope. Answer strictly these three binary questions (`YES` / `NO`, citing exact `file:line` evidence only for `NO` answers) followed by `Verdict: PASS` (requires all three `YES`) or `Verdict: FAIL`:
    > 1. Are the listed fixes resolved? (`YES` / `NO`)
    > 2. Do the verification results demonstrate the required behavior and close the listed required checks? (`YES` / `NO`)
    > 3. Did the incremental edits stay within authorized scope without introducing direct regressions? (`YES` / `NO`)
    > `Verdict: PASS / FAIL`
    If `Verdict: PASS`, complete required delivery gates and commit/return. If `Verdict: FAIL`, stop automatic repairs immediately, do **not** commit as complete, preserve state, and escalate.
- **Mutual exclusivity & `Simplification Redirect`:** `Secondary Fix` and a caller/`Lead` **Simplification Redirect** share the single post-Primary secondary slot and never stack. If `Secondary Fix` runs and fails `Closure Verification`, escalate directly to HITL. If `Implementation` stops after `Primary Fix` and receives a **Simplification Redirect**, execute that single bounded simplification/deletion pass, run focused verification (plus the same 3-question `Closure Verification` when behavioral risk warrants), and stop on failure. Session renewal or worker re-dispatch never resets slot usage. (This governs ordinary delivery units' post-review automatic repair loops, not pre-review implementation self-testing, read-only reviews, or whole-spec final acceptance integration repairs.)

Request a read-only technical advisor for a specific design/diagnostic question with evidence and alternatives. Advisors do not authorize scope changes or operational actions. Ask the user through the current task's communication path when a human decision or permission is needed.

A failed agent turn is not itself a failed review, and a successful turn is not acceptance. Retain usable findings, inspect coverage, and supplement only important missing evidence. Missing required review/checks stay unverified; do not silently call them clean.

## Complete and return

Complete only when the work unit's acceptance criteria and required checks pass, accepted blockers are resolved, no unauthorized architectural commitment or unrequested compatibility lock-in remains, and the delivered state matches the evidence. Unconverged units return `partial` or `blocked`. Persist a concise record in the existing ticket/evidence location; direct tasks can use their normal report. Record accepted/rejected findings and any remaining limits without duplicating full transcripts.

Perform already-authorized documentation, commits, and other delivery actions together after verification; preserve unrelated edits and required hooks. This does not grant push/deployment permission. Operational runs may continue through successful authorized stages without per-command approval, but stop on unexpected failure or uncertain effects rather than blindly replaying operations.

Return the work unit, `complete / blocked / partial`, evidence location and tested state, delivery status, and any blocker/next action. Whenever returning `partial` or `blocked` for escalation/HITL, provide **self-contained decision context** for each remaining item so the caller/`Lead` and human decision-maker can weigh trade-offs without reading source code or prior review history: (1) **Scenario & consequence**—concrete user/operator action and trigger, current broken behavior, practical consequence, and which main paths are affected vs. unaffected (plus `file:line`); (2) **Options, smallest fix & repair boundary**—smallest proposed fix (explicitly noting whether deletion/simplification or reusing an existing primitive resolves it), its explicit repair boundary (what it guarantees vs. what extra state/recovery mechanisms it intentionally avoids), and the trade-off of fixing now vs. accepting/deferring within product boundaries; and (3) **Determinism & verification**—implementation determinism (`High / Medium / Low`, noting any residual design limits) and direct behavioral test verification method. Skipping independent review on a post-escalation fix is human-authorized only, never self-authorized by `Implementation`. `review-ready` is an internal checkpoint, not a completed issue report. Another caller needs this receipt, not the full implementation/review history. Completion of a local slice does not establish whole-spec acceptance.

## Whole-spec acceptance

For an authorized batch, respect dependencies and ownership; do not extend a single-ticket request to the remaining backlog. After delivery prerequisites complete, verify the integrated feature against every current parent requirement and shared constraint, using the feature baseline rather than the last ticket's base. Enhanced tasks use [Final Acceptance Review](../delivery-protocol/references/final-acceptance-review.md); legacy work records equivalent evidence with its existing parent.

Reuse valid deterministic checks and complete missing required checks. At this final stage, **automatically invoke parallel-review with `Review Mode: Execution` by default**, normally with two fresh reviewers and additional views only as justified by risk or explicit user choices. Ensure whole-spec coverage and cross-ticket integration are examined; specialist views complement, not replace, acceptance judgments. Include an architecture view when useful instead of adding a mandatory Architecture Review after the parallel group.

Synthesize the evidence, route only closed-list accepted `in-scope` `Required fixes` to the authorized writer (omitting optional observations, rejected items, and unapproved `requires-authorization` items), and renew only affected validation/review. Parallel findings alone do not prove all criteria pass. Keep final acceptance open while required claims remain partial or unknown. Explicit user overrides apply; unavailable review capability must be reported, not disguised as completion.

This automatic final-review policy belongs to this workflow. Manual ticket execution does not invoke it implicitly: the user chooses whether to request parallel review, while the same whole-spec completion conditions still apply.
