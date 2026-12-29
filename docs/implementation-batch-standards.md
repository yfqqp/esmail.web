# Implementation batch and acceptance standards

These rules govern implementation work on the QAMARIYA development branch. They are intended to keep batches cohesive, testable, reversible, and safe to review.

## 1. Batch sizing

- Prefer a complete vertical slice or a set of tightly related improvements over isolated cosmetic edits.
- A batch should connect its domain model, validation, application behavior, user interface, failure states, and tests where those layers exist.
- Small improvements may be grouped when they share the same module, workflow, or acceptance boundary.
- Do not combine unrelated changes merely to increase the number of files in a commit.
- Keep production credentials, live service activation, database mutation, deployment, and cutover outside ordinary implementation batches.

## 2. Feature acceptance gate

A feature is not accepted merely because its page renders. Review each applicable item:

1. **Behavior:** the primary action works and produces a verifiable state change.
2. **Validation:** malformed, oversized, duplicate, stale, and unsupported inputs are handled deliberately.
3. **Failure behavior:** network, storage, authorization, and provider failures have explicit, recoverable states; sensitive failures fail closed.
4. **Authorization:** access is checked at the server boundary, not only hidden in the interface.
5. **Localization:** user-facing copy supports Arabic, English, and Russian; RTL/LTR direction and layout are correct.
6. **Responsive UX:** keyboard, focus, touch targets, narrow screens, and reduced-motion preferences are considered.
7. **Data lifecycle:** save, restore, versioning, conflict handling, and deletion behavior are defined where relevant.
8. **Observability:** errors are useful to operators without exposing secrets, tokens, private content, or raw provider responses.
9. **Tests:** success, failure, boundary, and regression cases cover the changed behavior.
10. **Integration:** the change does not bypass shared policy, duplicate domain rules, or break neighboring modules.

Mark an item not applicable only when the reason is clear from the feature boundary.

## 3. Batch workflow

1. Confirm the current development branch head and ensure no validation run is still active.
2. Inspect the affected modules and their existing contracts before editing.
3. Implement the complete related slice, including tests and concise documentation.
4. Review the diff for accidental generated files, secrets, unrelated edits, unsafe defaults, and compatibility changes.
5. Run the relevant focused tests locally when available.
6. Push one coherent batch and wait for its complete GitHub Actions result.
7. If CI fails, inspect the failing job logs, fix the root cause, and rerun before starting another batch.
8. Record the commit, changed capabilities, validation outcome, and remaining external dependencies.

## 4. CI coverage rule

Every `test:*` script declared by `apps/web/package.json` must be invoked by `.github/workflows/ci.yml`. The repository check `npm run check:ci-coverage --workspace @qamariya/web` enforces this rule so a newly added test cannot silently remain outside the required workflow.

A green workflow means only that the checks currently defined in that workflow passed. It is not proof that external credentials, live integrations, production data, or deployment behavior have been verified.

## 5. Protected actions and integration boundaries

The following require explicit owner approval and are not part of routine GitHub implementation:

- Merging the development pull request or changing `main`.
- Enabling or configuring production Supabase, applying production migrations, or changing production data.
- Importing live content before the backup/restore acceptance gate has passed.
- Activating production AI, mail, media, CAPTCHA, or other provider credentials.
- Deploying to Vercel, changing the public cutover, or replacing the existing GitHub Pages site.
- Destructive or irreversible security, storage, or account operations.

## 6. Completion reporting

For each completed batch, report:

- Commit and branch.
- User-visible capabilities changed.
- Tests and CI result, distinguishing passed, failed, skipped, and not run.
- Known limitations and external approvals still required.

Do not describe a domain as complete when its persistence, authentication, provider integration, recovery, or production acceptance remains unverified.
