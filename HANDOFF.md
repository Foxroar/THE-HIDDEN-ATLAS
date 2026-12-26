# Hidden Atlas handoff

Phase 1 started from PR #22 at `e61d585af1c9ab78427f68559e3e87be964ea4d9`. Its branch is `feature/more-curated-pins`. Codex owns the separate `feature/phase-1-architecture` review branch for this task. The authorized scope is recorded in [Figment’s consolidated handoff](https://github.com/Foxroar/FOXROAR-WORKBENCH-/issues/11#issuecomment-8100071953).

The review adds 12 sourced landmark records and keeps the 55 regional cards and existing curated records. The shared taxonomy drives admission, search, thematic filters, map silhouettes, and cluster summaries. Construction, later changes, present status, association, public access, and sources are recorded separately. The marker represents the public building or structure approximately. The new records use original factual summaries and links to official sources. No source photography is included with the new records.

Review artifacts use the exact review branch head. The branch is excluded from Vercel Git deployments for this phase. Production and subsequent milestones require Fox’s direction.

## Verification

- Run `node --test scripts/*.test.js` and `npm run build` from the project root. The published build contains the reviewed collection only. The raw catalog stays outside the runnable directory.
- For physical iPad acceptance, select Cathedrals, zoom into a group, open a landmark, save it, and reload. Confirm the selected name stays visible and the saved item returns in Notebook. Check the Saint Louis Palace exhibit and Then/Now trail in the same session.
