# Repository governance

Configure ownership, merge gates, labels, and repository settings for the [tier checklist](tiers.md). If the tier is unknown, start with [how to pick a tier](tiers.md#how-to-pick-a-tier).

- [CODEOWNERS](#codeowners)
- [Branch protection](#branch-protection)
- [Branch cleanup, conversation resolution, and signing](#delete_branch_on_merge-conversation-resolution-commit-signing)
- [Labels and milestones](#labels-and-milestones)
- [PR checklist](#pr-checklist)
- [Tier 0 security toggles](#tier-0-security-toggles-in-full)

## CODEOWNERS

CODEOWNERS auto-requests review from the listed owner(s) on any pull request that touches a matching path. It is a routing mechanism, not an enforcement mechanism, unless paired with the branch-protection setting described below.

**Tier 0 baseline, every repo:** a single catch-all line, already listed in [tiers.md's Tier 0 checklist](tiers.md#tier-0-every-repository):

```text
* @<maintainer-handle>
```

Choose ownership scope by maintainer count, not tier:

| Maintainers | Ownership |
|---|---|
| One, at any tier | Catch-all only; path entries cannot route to anyone else |
| Multiple people with write access, covering different areas | Path-specific entries for the areas each owner knows |

For multiple maintainers:

```text
* @<default-owner>

/infra/            @<infra-owner>
/docs/             @<docs-owner>
*.sql               @<db-owner>
```

More specific patterns win over less specific ones (last match in the file also wins on a tie), so put the catch-all first and overrides after it.

Enable **Require review from Code Owners** only when a second collaborator with write access can review. Authors cannot approve their own PRs; requiring it on a solo-maintainer repo blocks merges until an override. Keep CODEOWNERS for routing and ownership documentation without that toggle.

## Branch protection

Protect the default branch once any CI exists. At Tier 0, require at least CI's own checks; at Tier 2, enforce every applicable PR gate. A solo-maintainer review count of 0 must be documented and revisited when a second person gets write access.

| Setting | Tier 0-1 baseline | Tier 2: actually enforced | Tier 3: flagship |
|---|---|---|---|
| Require a pull request before merging | Once CI exists | Yes | Yes |
| Required approving reviews | 0 is fine for a solo maintainer, if written down | 0-1, depending on whether a second maintainer has write access | 1+, once a second maintainer has write access |
| Require status checks to pass | Named CI job(s), by exact context string | Every applicable PR gate, directly or through a fail-closed aggregate, kept current as jobs change | Same, plus coverage/quality gates from [tiers.md's Tier 3 list](tiers.md#tier-3-flagship) |
| Require branches to be up to date before merging | Optional | Recommended if checks are fast | Recommended |
| Require Code Owner reviews | Off | Off unless a second maintainer has write access | On, once there's someone to route to |
| Require conversation resolution before merging | Optional | Recommended | Recommended |
| Require signed commits | Optional | Optional | Recommended for compliance-sensitive repos |

For a solo maintainer, keep required reviewers at 0 rather than routinely bypassing an impossible approval. Record the decision, for example in `CONTRIBUTING.md`: "Single-maintainer project: the maintainer reviews and merges their own PRs once CI is green."

Required contexts must exactly match names from a real PR's Checks tab. A job reports its `name:`, or its key when no name exists: `secret-scan:` with `name: Secret scan (gitleaks)` reports `Secret scan (gitleaks)`, not `secret-scan`. A nonexistent required context leaves PRs blocked even when all actual checks are green. Update protection when renaming jobs and confirm a PR can merge.

With an admin token, `verify-tier` compares required contexts against workflow job names across classic protection and active Rulesets, including inherited rules. Its warnings cannot distinguish external-app contexts, such as SonarCloud, from typos. It neither establishes bypass policy nor proves that every necessary gate is included. See [verification limits](compatibility.md#verification-results).

Do not require scheduled-only, report-only, or conditionally absent external checks on every PR. Separate those from merge gates. An aggregate gate is valid only if it always runs, depends on every intended gate, and fails when any dependency fails, is cancelled, or is skipped. A test should keep its dependency list in sync as CI jobs are added.

This repository's `Required CI` aggregates `ci.yml`; YAML alone does not make it required. Roll out a replacement gate in this order:

1. Obtain a successful real PR run.
2. Have an administrator copy its reported context into protection or a Ruleset.
3. Confirm a failed dependency blocks merging.
4. Only then remove superseded required contexts.

Other workflows providing PR gates still need their own required contexts.

## delete_branch_on_merge, conversation resolution, commit signing

[tiers.md's Tier 0 checklist](tiers.md#tier-0-every-repository) already covers `delete_branch_on_merge`, on by default with the stacked-PR exception. The detail worth adding:

- **`delete_branch_on_merge`**: the one legitimate reason to turn this off is a **stacked-PR workflow**, where a later branch's base is an earlier, still-open PR's branch. Merging the earlier PR must not delete a branch a later PR still depends on. If a repo turns this off for that reason, write it down (in `CONTRIBUTING.md` or a repo note) so it doesn't read as an oversight to the next person who notices stale branches piling up.
- **Required conversation resolution**: cheap to enable and catches the case where a reviewer's comment gets silently ignored. Worth turning on once a repo has more than one active reviewer, and of low value on a solo-maintainer repo where the only "conversation" is the maintainer talking to themselves.
- **Commit signing**: worth requiring (GPG or SSH signing, plus a branch-protection rule requiring signed commits) on Tier 3 repos where provenance matters for compliance, or where release artifacts need to trace back to a verified author. For Tier 0-2, encourage it without requiring it. Mandating a signing setup for a small tool is friction disproportionate to the risk it addresses.

## Labels and milestones

At Tiers 2 and 3, give each issue and PR exactly one type label during triage. Choose the main purpose of the change. Use `type: bug` for a fix, including its regression test, `type: feature` for new behavior, `type: docs` for documentation alone and `type: chore` for maintenance. A topic such as `security` can accompany any type. At Tiers 0 and 1, use labels only when useful.

| Prefix | Values | Purpose |
|---|---|---|
| `type:` | `bug`, `feature`, `chore`, `docs` | What kind of change |
| `prio:` | `low`, `medium`, `high` | Rough urgency, not a formal SLA |
| `area:` | project-specific (e.g. `area: api`, `area: ui`, `area: infra`) | Where in the codebase, only if the repo has clearly separable areas |

Skip `area:` entirely for a repo small enough that "where" is obvious from the title. Skip `prio:` if there's one maintainer triaging their own backlog: priority is already implicit in what they work on next.

Expand labels when regular filtering, triage, a project board, or independent maintainers need them, usually around Tier 2-3. Options include severity distinct from priority, `status:`, `good-first-issue`, and finer component labels. Add a label for a missing filter, not speculatively.

Use one open milestone per planned release. Assign only issues and PRs targeting that version. Leave unplanned work unscheduled. A repository without versioned releases can skip milestones.

## PR checklist

Maintainers and agents use the same steps. At Tiers 2 and 3, maintainers handle metadata for external and automated contributions during triage. Contributors without write access can leave those fields to the maintainer.

1. **Before editing**, read local instructions, confirm the target branch and check for existing issues or PRs. Keep the change focused.
2. **Before opening**, run the relevant checks. Explain the change, how you tested it and which docs changed or why none needed updating. Link an existing issue when applicable.
3. **On GitHub**, apply the [label and milestone rules](#labels-and-milestones). At Tiers 2 and 3, assign the PR to the person responsible for following it through. Read the actual fields back after editing.
4. **Before handoff**, check required jobs on the latest commit and review unresolved comments. Report failures, pending results, skipped reviews and unavailable checks separately. A successful upload alone does not establish coverage or a passing quality gate.

For example, a maintenance PR outside a planned release can have just `type: chore` and an assignee. A documentation fix for a planned release also needs its milestone. These are manual checks in `verify-tier` adopters unless another workflow enforces them.

### Reading the latest PR results

Start with the PR head SHA. Match each report to that revision (or the current test merge for that head and base). Use the latest attempt. Check the actual branch rules for required jobs and required conversations. Record any stricter release policy in the project's contributor guide, for example `Codecov patch 100%, Sonar new issues 0`. Keep that policy local.

Use these cases to test the decision before adopting a gate. Change one signal on an otherwise green PR.

| Evidence | Decision |
|---|---|
| Green on the previous SHA, required run pending or absent on the new one | Wait for current evidence. |
| Codecov patch 98%, configured minimum 95% | Passes 95%. Hold if this project requires 100%. Check uncovered changed lines. No coverable changes means N/A after checking the diff. |
| Sonar gate passed, one new issue | Report the issue. Hold under a zero-new-issues policy. Inspect hotspots separately. |
| Optional AI review skipped or provider unavailable | Show skipped or unavailable. Continue with manual review if allowed. A required result still needs evidence. |
| Review bot skipped but an earlier thread remains unresolved | Inspect the thread and address it. Hold if resolution is required. |
| Source scan passed, release image has a blocking finding | Hold the affected image digest and platform. Fix or document a scoped exception, then rescan the artifact. |

For a quick regression check, push another commit and confirm the earlier results no longer establish readiness. A provider upload alone proves only delivery.

## Tier 0 security toggles, in full

[tiers.md's Tier 0 checklist](tiers.md#tier-0-every-repository) already lists Dependabot security updates as a zero-cost settings toggle that applies to every repository. The full set of pure repo-settings security toggles worth flipping at Tier 0, no code, no workflow file, no ongoing maintenance beyond the one-time change:

- **Secret scanning**: scans pushed content for known credential patterns (cloud provider keys, tokens, etc.) and flags matches.
- **Secret scanning push protection**: blocks a push containing a detected secret *before* it lands in history, rather than flagging it after the fact. Strictly stronger than detection-only scanning for the same cost (one toggle), so enable both together.
- **Dependabot alerts**: flags dependencies with known vulnerabilities; Dependabot security updates (already in tiers.md's Tier 0 list) turns those alerts into an automatic PR.
- **Private vulnerability reporting**: enables the repo's Security tab "Report a vulnerability" flow (GitHub Security Advisories) so reporters have a private channel even before a `SECURITY.md` exists to point them at it. See [security-docs.md](security-docs.md) for how this pairs with the written policy, which is itself a Tier 1 item once a repo is more than "empty or pre-code."

There is no tier at which these are optional. A one-file, no-CI Tier 1 repo still benefits from push protection and Dependabot alerts, and turning them on costs nothing. Treat flipping these toggles as the first line item for any new repo, ahead of deciding which higher tier it belongs in.
