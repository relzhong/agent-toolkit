---
name: review-loop-paseo
description: >-
  Run review-loop through Paseo with a thin Lead dispatching issues and Implementation owning each issue's review/fix cycle.
disable-model-invocation: true
targets:
  - pi
  - claudecode
  - codexcli
  - opencode
---

# Review Loop Paseo

Invoke the `review-loop` skill (via the Skill tool when available; see [Review Loop](../review-loop/SKILL.md)) once for implementation, findings, validation, and acceptance. This adapter adds Paseo roles and transport, not another review loop. Invoke the installed `paseo` skill for actual tool contracts. Invoke `delivery-protocol` only when the task uses that contract, as described by the shared loop.

## Roles and setup

- **Lead:** dispatches ready issues, tracks dependency/ownership state, handles escalations, checks completion receipts, and organizes whole-spec acceptance. It does not approve every command, re-review every diff, or relay routine review/fix phases.
- **Implementation:** owns the assigned issue's shared loop, including self-tests, reviewer calls, finding disposition, repairs, and authorized delivery. It may dispatch read-only reviewers/advisors for this issue, not unrelated work or recursive agent trees.
- **Basic Review:** fresh-context, read-only issue review and warranted narrow re-review.
- **Triage Review (optional):** fresh-context, read-only Stage 1 coarse triage for large diffs, release reviews, or large whole-spec acceptance (produces the High-Risk Change List and file coverage note); not used for ordinary single issues.
- **Architecture Review:** read-only advice for a specific difficult technical question, an architecture view in final parallel review, or Stage 2 deep audit in two-stage reviews; not a mandatory approval stage.

Read saved profile notes and materialize the profiles actually needed through the Paseo skill. Preserve explicit provider/model/mode/effort/features. Carry applicable role constraints into the task prompt; if legacy workflow notes forbid delegation or route every repair through the Lead, explicitly reconcile them with this user-selected issue-owned workflow. Do not forward contradictory instructions or edit saved profiles implicitly; tool permissions and explicit user restrictions still apply. The role names above are defaults, not bundled machine configuration. An unused optional profile is not a prerequisite. A required selected profile that cannot start blocks that workstream; report the exact limitation without substituting another provider, self-review, or an unrelated specialist.

Check whether the assigned Implementation can use Paseo tools to create fresh reviewer sessions and receive their results. Profiles or skill text do not grant missing tool permissions. If only the existing Lead can dispatch, explicitly use it as a transport relay while Implementation retains technical handling. If neither route can provide the requested review, report the capability blocker. Do not change backend silently or implement a scheduler as a workaround.

Once per run, identify the selected daemon and relevant tool contracts. Recheck the same host after reconnect/upgrade; client or relay versions do not establish daemon behavior. Do not alter saved profiles or upgrade the daemon as an implicit setup step.

## Dispatch a complete issue

The Lead sends a ready issue to Implementation with:

- Its path, dependency state, worktree/workspace, issue baseline and existing-edit boundary. Keep the feature baseline separately for final acceptance; include relevant untracked changes when establishing the starting state.
- Approved requirements/constraints and selected decision/evidence pointers, accessible in that checkout. Do not copy the full previous conversation or every profile's notes.
- Permission to execute the whole issue loop, including bounded read-only reviewer/advisor delegation; validation/evidence destination, delivery authorization, and escalation conditions.

Use one active assignment per worker, with a stable ID such as `03/implement/1`. Map it to the agent and evidence location in the existing task record, not a parallel bookkeeping tree. Implementation gives its own review/advice requests scoped IDs and handles their replies. Reviewers receive only their read-only target, relevant constraints, evidence, and return contract; they do not need the entire Lead workflow.

For multi-ticket implementation, keep the existing default of one commit per accepted issue, with hooks enabled; honor an explicit no-commit instruction. Implementation performs authorized per-issue commits only when its bounded issue loop converges cleanly, without another Lead release; escalated or unconverged issues are not committed as completed deliveries. Push/deployment still needs authorization. With no commit, identify a stable patch/tested state instead.

Default to **one sequential Implementation writer** at a time and a fresh Implementation session for each issue, retaining the writer for its repairs. Normal compaction inside useful ongoing work is allowed. The Lead may reuse the previous Implementation writer (at most 2 consecutive slices in the same worktree/module) only when the next ready slice is small and tightly coupled AND the prior receipt shows a clean pass (no multi-round rework, architecture escalation, or abnormal recovery); otherwise start a fresh session. Use fresh review sessions for unrelated issues, not resumed histories. Keep one writer per worktree; only when parallel implementation is explicitly authorized may the Lead run up to two independent writers (or the user's lower limit) in separate worktrees with no likely overlap in interfaces or coupled behavior.

## Results and notifications

The agent dispatching a direct child owns its transport bookkeeping: Lead for Implementation, Implementation for reviewer/advisor. Set `notifyOnFinish: true` and use asynchronous follow-ups. If relaying a review for a tool-limited executor or dispatching whole-spec or redirected fixes to a writer, the Lead forwards a **closed-list payload** containing **only** accepted `in-scope` `Required fixes` (and `Unverified required checks` when relaying a review)—physically omitting optional observations, rejected/deferred items, and unapproved `requires-authorization` items, and without adding a second technical judgment.

Check the dispatch acknowledgment before waiting. On ambiguous acceptance or timeout, reconcile the assignment once against current status/latest activity: await it if running, consume it if completed, retry only when confirmed not started and the cause is resolved. Unknown state is a reported blocker, not permission to duplicate a writer.

After successful dispatch, do other authorized work. With none available, give a concise pending-state handoff and end the turn so the completion/permission/error notification can resume it. This is waiting, not completion. Do not poll repeatedly, keep the model awake with sleeps, or add duplicate heartbeat notifications.

Match each incoming result to its agent/assignment and current target state. Preserve usable findings even if transport later errors; review actual evidence and fill only missing coverage. Permission pauses and ended turns are not acceptance. Ignore already-handled/superseded events; inspect genuinely new evidence without redoing completed actions.

After daemon restart, connection loss, session renewal, or worker replacement, reconcile saved ownership with agent state, latest result, Git state, prior repair-slot state (`primary` / `secondary-used`), and validation once. Preserving repair-slot state prevents resetting an issue's exhausted automatic fix budget. Resume only unfinished work. Never resend implementation merely to restore a missing notification; preserve the writer until its state is known. Report unsupported automatic resubscription/continuation instead of pretending recovery is guaranteed.

## Delivery and escalation

Implementation maintains the issue's existing evidence record and returns a compact receipt: assignment/issue, `complete / blocked / partial`, evidence path and tested state, review/fix outcome, commit or patch boundary, and any blocker. Keep detailed findings and logs out of the Lead's chat; raw captures belong in task-specific temporary storage. `review-ready` is internal to Implementation, not its final return to the Lead.

The Lead checks required completion evidence and authorized delivery actions, then releases dependents. Missing evidence needs supplementation; a known defect cannot be waived. It does not repeat all technical judgments or read every worker transcript. Keep independent authorized work moving when another issue is blocked.

Implementation consults Architecture Review only with a concrete question, evidence, and alternatives. Technical advice returns to Implementation. Scope, requirement, permission, or `requires-authorization` / unresolved material-risk decisions go to the Lead for a concise user question; advice cannot replace user authorization. Within an ordinary issue, convergent `Secondary Fix` (with its verbatim 3-question `Closure Verification`) runs autonomously inside Implementation without a Lead release. `Secondary Fix` and Lead's single **Simplification Redirect** share a single mutually exclusive secondary slot:
- When Implementation escalates right after `Primary Fix` (`repair-slot: primary`) because defects clustered on unnecessary mechanism growth, the Lead may use the unspent secondary slot to issue **at most one bounded simplification/deletion-oriented redirect** (closed-list payload of accepted `in-scope` items only, authorizing a single simplification pass + focused verification and warranted 3-question `Closure Verification` rather than resetting the repair budget or restarting a full loop; no subsequent `Secondary Fix` follows).
- When Implementation escalates with `repair-slot: secondary-used` (after `Secondary Fix` or a `Simplification Redirect` fails closure), on a non-bloat unresolved defect, or on a `requires-authorization` decision, the Lead pauses that issue and escalates directly to the user (HITL) rather than re-authorizing repair loops.

**`HITL Escalation Decision Receipt` (on-demand, decision-first):** Generate this receipt **only** when actually pausing an issue for HITL (zero extra output on normal completions). Build it strictly from `Implementation`'s escalation receipt and `Reviewer` verdicts—the Lead does **not** re-read full diffs or re-run test suites just to populate it. Write for a technical decision-maker who has not read the source code or prior review thread, placing the product/engineering decision layer first and compact technical references at the end:
1. **Decision & status (Layer 1):** One sentence stating overall completion progress, followed directly by the core engineering/product trade-off requiring a human decision.
2. **Scenario, impact & options (Layer 1):** For each remaining item, explain self-contained: what concrete user/operator action triggers the problem → current broken behavior and practical consequence (explicitly stating which main paths are unaffected) → comparison of candidate approaches by benefit, cost, and explicit repair boundary (what the proposed fix guarantees, what extra state machines or compatibility burdens it intentionally avoids, and the cost of accepting/deferring), with one clear recommendation and rationale. Avoid unexplained internal function names, variable names, or raw line numbers in Layer 1.
3. **Action choices (Layer 1):** Present bounded options (recommend `A` only when edits are pure deletion, existing-primitive reuse, or directly proved by positive behavioral assertions—otherwise recommend `B`):
   - `A`: Authorize listed targeted fix/simplification + focused tests → commit on green without waking Reviewer (human-authorized exception only).
   - `B`: Authorize listed targeted fix/simplification + focused tests + same-reviewer 3-question `Closure Verification` → commit on `PASS`.
   - `C`: Explicitly accept/defer specified items within product trust/scope boundaries, record the decision, and close/commit the issue.
   - `D`: Preserve working tree uncommitted for manual takeover.
   Allow the user to reply directly with custom product-boundary or recovery-strategy instructions. Options `A` and `B` authorize a single bounded pass—stop immediately if validation or closure fails rather than restarting an automatic loop.
4. **Technical reference (Layer 2 — compact footer):** Append a compact traceability footer containing semantically labeled pause state (e.g., `Closure Verdict: FAIL [1-Fixes resolved: YES/NO, 2-Verification evidence: YES/NO, 3-In-scope & no regression: YES/NO]`, `repair-slot`), preserved workspace and passed-gate summary, implementation determinism (`High / Medium / Low`), direct verification method, `file:line` pointers, and any `/tmp` log paths.

Successful authorized operational stages continue without repeated releases; unexpected effects or uncertain replay stop affected work.

At the whole-spec boundary, the Lead organizes the shared loop's **automatic final parallel review** with **`Review Mode: Execution`**, after required deterministic checks, retaining its integrated repair flow for accepted whole-spec findings. Select existing profiles appropriate to the assigned views; do not always append a separate Architecture Review. For large whole-spec or release-scale diffs, the Lead may use `parallel-review`'s **Two-stage review** (`Triage Review` for Stage 1 coarse risk extraction → `Architecture Review` for Stage 2 deep audit). Route only closed-list accepted `in-scope` `Required fixes` to authorized writers for bounded repair and affected revalidation (physically omitting optional observations, rejected/deferred items, and unapproved `requires-authorization` items). Record whole-spec acceptance separately from agent completion or specialist opinions.

Keep the Lead's current-state index strictly as a concise status board (dependencies, owners, phase and repair-slot state `primary` / `secondary-used`, Git commit/HEAD pointers, pending decisions, and evidence links)—not an append-only execution journal, per-file hash ledger, or patch-reconstruction log. At a safe batch boundary, use supported controller handoff if renewal is needed; never restart active workers just to refresh context. Report milestones and real blockers, not every internal handoff. Claim savings only when observed; this adapter does not promise automatic cross-session scheduling or lower cost.
