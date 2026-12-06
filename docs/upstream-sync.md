# Upstream Sync Record

This repository embeds a curated subset of upstream skills from [mattpocock/skills](https://github.com/mattpocock/skills) directly under `.rulesync/skills/` so downstream projects only declare `agent-toolkit` as a single Rulesync source.

## Current Baseline

- **Upstream repository:** `https://github.com/mattpocock/skills`
- **Tag:** `v1.3.2`
- **Commit:** `d1478fcb140db0b93c0c8df17bcfd311844749d0`
- **License:** MIT License — Copyright (c) 2026 Matt Pocock (preserved verbatim for embedded upstream skills; individual skill `CREDITS.md` files such as `pr/CREDITS.md` are retained intact).

## Embedded Skills (18)

- **From `skills/engineering` (14):** `code-review`, `codebase-design`, `diagnosing-bugs`, `domain-modeling`, `grill-with-docs`, `improve-codebase-architecture`, `pr`, `prototype`, `research`, `retro`, `setup-matt-pocock-skills`, `tdd`, `to-spec`, `to-tickets`
- **From `skills/productivity` (4):** `grill-me`, `grilling`, `handoff`, `writing-for-agents`

## Intentionally Excluded Upstream Skills (9)

- **Workflow overlap / superseded by toolkit:** `ask-matt`, `wayfinder`, `implement-spec`, `implement`, `triage`
- **Out of scope for this toolkit:** `wizard`, `teach`, `to-questionnaire`, `wait-what`
- **Upstream `skills/in-progress/`:** not tracked (`chief-of-staff`, etc.)

## Local Delta Against Upstream `v1.3.2`

Keep local edits minimal and mechanical so future upstream syncs remain predictable:

1. **Domain glossary filename convention (`CONTEXT.md`):**
   - Renamed `.rulesync/skills/domain-modeling/GLOSSARY-FORMAT.md` → `CONTEXT-FORMAT.md`.
   - Replaced domain-glossary filename paths (`GLOSSARY.md` → `CONTEXT.md`, `GLOSSARY-MAP.md` → `CONTEXT-MAP.md`, `GLOSSARY-FORMAT.md` → `CONTEXT-FORMAT.md`) in:
     - `codebase-design/DESIGN-IT-TWICE.md`
     - `diagnosing-bugs/SKILL.md`
     - `domain-modeling/SKILL.md`
     - `domain-modeling/CONTEXT-FORMAT.md`
     - `improve-codebase-architecture/SKILL.md`
     - `pr/SKILL.md`
     - `setup-matt-pocock-skills/SKILL.md` (defaults to `CONTEXT.md` / `CONTEXT-MAP.md` while honoring existing `GLOSSARY.md` repos)
     - `setup-matt-pocock-skills/domain.md`
     - `tdd/SKILL.md`
   - Plain English usage of the word "glossary" is kept intact.
2. **Invocation tier adjustment:**
   - `prototype/SKILL.md` adds `disable-model-invocation: true` and `prototype/agents/openai.yaml` adds `policy.allow_implicit_invocation: false` so it stays zero-cost in ambient context until explicitly invoked.

## Future Sync Procedure

1. Shallow-clone `mattpocock/skills` at the new target tag into `/tmp` and inspect `git diff <old-tag>..<new-tag> -- skills/engineering skills/productivity`.
2. Sync updated files for the 18 embedded skills (check for any newly introduced transitive skill dependencies).
3. Reapply the 2 local deltas above (`CONTEXT.md` path mapping + `prototype` invocation policy).
4. Update this record's baseline tag/commit, run `rulesync generate && rulesync generate --check`, and verify installation in a temporary downstream project under `/tmp`.
