# Development workflow

- Treat main as production. Create a separate feature branch for each task and open a pull request. Never push directly to main or merge without the owner's explicit approval.
- Preserve existing functionality and source files. Keep changes focused and reversible.
- This project currently uses a static index.html with Leaflet; do not assume npm or a framework is required. Serve over HTTP and check browser console, map loading and fallback, search, filters, layer controls, notebook persistence and responsive layouts at phone and tablet widths. Report checks actually run and any limitations.
- Review Vercel preview deployments before merging. Report the preview URL if available, changed files, test results and known issues. Verify production after an approved merge.
- Never commit secrets, tokens or .env files. Use environment-scoped configuration and avoid production database writes during testing.
- Do not change deployment access, billing, domains or database schema without explicit approval.

## Foxroar Codex workflow

### Set it up once

- Verify the GitHub repository, app root, and production branch. Reuse the correct Vercel project. Ask Fox once before creating or linking a project.
- Configure GitHub Actions to test, build, and upload a ZIP of the runnable app for each review build. Configure Vercel’s Git integration to deploy that same commit from the review branch. Keep preview sign-in enabled unless Fox explicitly approves public access for that project. Use test data if a database is needed. Enter credentials only through authorized settings.
- Prove the setup with a review-branch push that automatically produces both the artifact and a ready Preview for the same commit. Preserve archives and separate apps.

### Deliver every change

- After each fix, update, or tweak, commit and push to the review branch. Wait for tests, the downloadable GitHub Actions ZIP, and the Vercel Preview. Verify that the ZIP and preview match the same commit. Open the preview and test the changed interaction. Report any checks that still need a physical iPad.
- Reply in this order: **Open in Safari** (direct app URL and sign-in requirements), **Download ZIP** (GitHub Actions artifact URL), **Commit** (SHA, checks passed, and one thing to tap or check), then links to any GitHub pull requests.
- Include “Open the preview to test. No merge or Vercel dashboard steps needed.” If either output is missing, name the actual blocker and the one action needed. Label earlier previews by their build. Keep the review flow on the linked services.
- Merge, promotion, and production publishing require Fox’s approval.


### Default scope and reference
Apply both parts to every current and future Foxroar web app and copy them into new project templates. Preserve archives and separate apps. Forma Sacra uses the existing forma-sacra-review Vercel project and studio-v133/ app root. The protected Settings preview worked on Fox's iPad. Verify the next review-branch push produces both outputs automatically before calling setup proven. Never ask for tokens in chat.
