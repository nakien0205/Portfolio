# WDS v6 Compatibility Handoff

**Project:** Portfolio  
**Date:** 2026-07-16  
**Contract:** `../specs/spec-hero-signal-system/SPEC.md` and `experience-rules.md`

## Verdict

The installed WDS v6 pipeline can handle this project, but it cannot be chained blindly. The current workspace is ready for Phase 1.

Do not rerun Phase 5 Analysis. It is already complete at:

- `_bmad-output/analysis/lotus-transformation-audit.md`

The real next workflow is:

```text
Phase 1 simplified brief
→ Phase 2 trigger mapping from existing documents
→ Phase 3 mixed screen-flow and storyboard scenarios
→ Phase 4 Must-slice UX specifications
→ Phase 5 development
→ Phase 5 acceptance testing
```

## Material blockers and required conventions

### 1. Product Brief filename mismatch

Phase 1 writes:

- `_bmad-output/A-Product-Brief/project-brief.md`

Phase 2 and Phase 3 read:

- `_bmad-output/A-Product-Brief/product-brief.md`

Evidence:

- `.agents/skills/wds-1-project-brief/steps-c/step-00-simplified-brief.md:38`
- `.agents/skills/wds-1-project-brief/steps-c/step-00-simplified-brief.md:107`
- `.agents/skills/wds-2-trigger-mapping/steps-c/step-01-overview.md:105`
- `.agents/skills/wds-3-scenarios/steps-c/step-01-load-context.md:67`

**Required convention:** Keep `project-brief.md` as the Phase 1 canonical output. After approval, create an identical compatibility copy named `product-brief.md`. The files must not diverge.

### 2. Trigger Map filename mismatch

Phase 2's actual generation steps create:

- `_bmad-output/B-Trigger-Map/00-trigger-map.md`

Phase 3 requires:

- `_bmad-output/B-Trigger-Map/trigger-map.md`

Evidence:

- `.agents/skills/wds-2-trigger-mapping/steps-c/step-07a-generate-hub.md:138`
- `.agents/skills/wds-2-trigger-mapping/steps-c/step-09a-finalize-hub.md:63-75`
- `.agents/skills/wds-3-scenarios/steps-c/step-01-load-context.md:78`

**Required convention:** Generate `00-trigger-map.md`, then create a full identical copy named `trigger-map.md`. A redirect stub is insufficient because Phase 3 extracts the complete strategic context from that file.

Phase 2 persona files must remain at the root:

- `_bmad-output/B-Trigger-Map/02-*.md`
- `_bmad-output/B-Trigger-Map/03-*.md`
- optional `_bmad-output/B-Trigger-Map/04-*.md`

Phase 3 reads those exact root paths.

### 3. Phase 3 to Phase 4 page-path mismatch

Phase 3 and Phase 4's creation/output steps use:

- `_bmad-output/C-UX-Scenarios/[NN-slug]/[NN].[step]-[page-slug]/`

Some Phase 4 entry instructions incorrectly expect:

- `_bmad-output/C-UX-Scenarios/[NN-slug]/pages/[NN].[step]-[page-slug]/`

Evidence:

- `.agents/skills/wds-3-scenarios/steps-c/step-05-outline-scenario.md:240-269`
- `.agents/skills/wds-4-ux-design/steps-s/step-15-create-page-structure.md:62-69`
- `.agents/skills/wds-4-ux-design/steps-p/step-09-generate-spec.md:78`
- `.agents/skills/wds-4-ux-design/workflow-specify.md:20`

**Required convention:** Use the direct child path without `pages/`. When starting Phase 4 Specify, pass the exact existing page file path. Do not create a second parallel tree.

### 4. Phase 3's linear-page model needs a Lotus-specific convention

Phase 3 requires linear sunshine paths and discourages assigning one page to multiple scenarios. The Lotus experience is nonlinear and revisits shared views.

**Required convention:**

- Classify the product as **Mixed**.
- Use **Screen Flow** for direct evidence-index access.
- Use **Storyboard/state treatment** for the cinematic shell.
- Treat the capability gate as pre-view system behavior, not a page.
- Give each visible view one owner.
- Represent hub return, retrieved state, revisit, Escape progress/cancellation, completed-center convergence, and failure/bypass behavior as states or storyboard items of the owning view.
- If another scenario reaches an existing view, reference that view instead of duplicating its page assignment.

This preserves the nonlinear contract while keeping each WDS scenario itself linear and reviewable.

### 5. Workflow status is mostly informational

Only Phase 1 reads `_bmad-output/wds-workflow-status.yaml`, and it reads only:

- `config.brief_level`

The installed Phase 1–5 dispatchers do not automatically enforce:

- `strategic_analysis: focused`
- `routing.current`
- `routing.next`
- the SPEC and companion paths under `contract`

**Required convention:** Explicitly pass the canonical SPEC and companion into every phase. Do not assume downstream skills discover them from the status file.

Phase 2 will not automatically become shorter because the status says `focused`. Use the existing-document path to reduce repetition, but do not silently skip its mandatory checkpoints.

### 6. Design log is missing a required section

The current `_bmad-output/_progress/00-design-log.md` has the sections needed by the Phase 4 dashboard, but it has no `## Key Decisions` table. Phase 1, Phase 2, and Phase 3 completion steps assume that table exists.

Before the first phase completion update, add:

```markdown
## Key Decisions

| Date | Decision | Source | Participants |
| --- | --- | --- | --- |
```

This is a workflow-state repair, not an app or SPEC change.

### 7. Phase 5 commit instruction conflicts with this repository

Phase 5's generic Development workflow recommends committing after meaningful units. `AGENTS.md` explicitly forbids Codex from committing.

**Required override in every Phase 5 invocation:**

```text
Do not create commits. The user owns all commits.
```

The repository instruction has priority.

## Exact safest next invocation

Run this now:

```text
[$wds-1-project-brief](D:\Python\Projects\Portfolio\.agents\skills\wds-1-project-brief\SKILL.md)

Run the simplified brief selected by:
D:\Python\Projects\Portfolio\_bmad-output\wds-workflow-status.yaml

Before asking questions, read these as evidence:
- D:\Python\Projects\Portfolio\_bmad-output\specs\spec-hero-signal-system\SPEC.md
- D:\Python\Projects\Portfolio\_bmad-output\specs\spec-hero-signal-system\experience-rules.md
- D:\Python\Projects\Portfolio\_bmad-output\analysis\lotus-transformation-audit.md
- D:\Python\Projects\Portfolio\_bmad-output\analysis\simplified-brief-inputs.md

Do not edit the SPEC or companion. Do not invent unresolved audiences,
professional outcomes, metrics, evidence inventory, capability thresholds, or
delivery constraints. Use the evidence pack to avoid repeating answered
questions, but obtain my confirmation where the simplified workflow requires
user input.

Before updating phase completion, add the missing Key Decisions table to:
D:\Python\Projects\Portfolio\_bmad-output\_progress\00-design-log.md

Save the approved brief to:
D:\Python\Projects\Portfolio\_bmad-output\A-Product-Brief\project-brief.md

Also create an identical downstream compatibility copy at:
D:\Python\Projects\Portfolio\_bmad-output\A-Product-Brief\product-brief.md

Update the design log. Do not commit.
```

Phase 1 is complete only when:

- the user approved the brief;
- both filenames exist and are identical;
- unresolved decisions remain explicit rather than guessed;
- the design log lists the real artifacts.

## Safest later invocations

### Phase 2

Use `wds-2-trigger-mapping` with the **existing documentation** path. Explicitly supply:

- approved Project Brief;
- canonical SPEC;
- `experience-rules.md`;
- `lotus-transformation-audit.md`.

Do not invent personas or professional outcomes. At completion, verify:

- `00-trigger-map.md` and `trigger-map.md` are identical;
- persona documents are at the `B-Trigger-Map` root;
- the design log is updated.

### Phase 3

Use `wds-3-scenarios`. Explicitly apply the Mixed/state-model convention above. Use Suggest mode for the eight-question scenario dialog when the approved Brief and Trigger Map contain enough evidence, then wait for user review.

Do not pass the scope-analysis or scenario-plan checkpoints without explicit approval. Create page folders directly under each scenario, without `pages/`.

### Phase 4

Use `wds-4-ux-design` and choose `[C] Discuss` for the Must slice because the project requires meaningful motion directions to be presented before coding.

Design in this order:

1. complete evidence index;
2. capability gate and bypass/failure states;
3. dark pool and lotus hub;
4. shared transition and one chapter;
5. return, retrieval, revisit, and Escape behavior.

Pass exact existing page paths to Specify.

### Phase 5

Use `wds-5-agentic-development`:

1. `[D] Development` for one approved Must-slice item at a time;
2. `[T] Acceptance Testing` after implementation.

Always pass the approved Phase 4 spec, canonical SPEC, companion, and:

```text
Do not create commits. The user owns all commits.
Inspect the result in a real browser at desktop and bypass/mobile sizes.
```

Do not use Phase 8 for this transformation. Reserve it for later focused improvements after the new experience exists.

## Session boundary

Phase 1 can continue in the current session if enough context remains. Phase 2 and Phase 3 contain mandatory checkpoints and are likely to deserve separate sessions. The design log must be updated after every phase so a new session can resume from durable evidence instead of reconstructing decisions.
