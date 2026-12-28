# Compatibility and assessment

The tier checklist in [tiers.md](tiers.md) is the standard. The verifier is a partial
implementation of that checklist, not a second definition of compliance.

The interfaces described here reflect this checkout. Older published releases, including
`v0.2.0`, do not implement every behavior below. Check the exact release a caller pins.

## Adopt or upgrade

1. Pick a [tier](tiers.md) and add a single `Tier: N` line in AGENTS.md (CLAUDE.md is the fallback). A new small tool can start with the [README template](../templates/README.template.md) and the minimum files for its tier.
2. Copy the [caller](ci-cookbook.md#13-verifying-a-repo-against-this-standard-automatically). Resolve the chosen published tag to a commit and replace the placeholder with all 40 characters. A known working example for the previous release is `solarssk/playbook/.github/workflows/verify-tier.yml@272c6830503e36d889e066c1b4bf1f1fedd7c3ca` (v0.5.0, before profiles).
3. For an upgrade, save the old SHA, read the intervening [adopter actions](../CHANGELOG.md) and check for an existing profile file before changing the pin. Leave `tier` at `auto` or pass a string from `0` to `3`. Omit `admin_token` unless administrative reads are needed. PR Ready is independent and takes an optional boolean `require_milestone` (default false).
4. On a PR compare check IDs, outputs, skips and required job names. Record [deviations](#assessment-and-deviations). To roll back, revert the pin and associated configuration together. Rerun the same checks and confirm required names still match.

## Repository drift

Set the Playbook repository variables `PLAYBOOK_PUBLIC_REPOS` (1–10 comma-separated public owner/repo names) and `PLAYBOOK_PIN` (the expected full SHA). Run [Repository drift](../.github/workflows/drift.yml) manually in Actions. Set `PLAYBOOK_WEEKLY=true` only for a Monday 06:17 UTC report. Remove that variable to stop weekly reports. Never put private names in the selection.

The summary compares the declared tier and literal verifier calls against the chosen pin. It shows the first `Required CI` check and the first job ending in `/ verify` on the default branch commit, among up to 100 results. Unseen can mean a different job name or a PR-only check. Confirm the [actual rules](governance.md) before acting. Dynamic YAML, explicit tier overrides and branch protection are outside this report. Unavailable data stays unknown. No target code runs and no repository is edited.

## Public interfaces and versioning

The public interfaces are the tier requirements, reusable-workflow inputs and secrets,
check IDs and statuses, workflow outputs and exit behavior, and copyable templates.
Changing an internal helper without changing these interfaces is not an adopter-facing change.

Starting with v1.0.0:

- A patch fixes an implementation or documentation error without adding a requirement.
  Correctly rejecting an input that was always invalid is a bug fix.
- A minor release adds optional functionality or a check that does not introduce a new
  blocking requirement.
- A major release adds or tightens a mandatory requirement, changes a valid input or exit
  contract, or removes or renames a public interface. Give the migration steps by tier.

Before v1.0.0, minor releases may change these interfaces. They still need a CHANGELOG entry
and an **Adopter action** list whenever existing adopters must change something. Never silently
change what an already-pinned workflow executes.

## Project profiles

The optional `.github/playbook.yml` accepts a single line such as `profiles: [docker, mcp]`. Use a nonempty inline list of unique, unquoted [profile names](tiers.md#optional-project-profiles). Blank lines and comments are allowed. Block lists, repeated keys, unknown names and extra settings are rejected. To remove all profiles, remove the file.

Keep the tier in the existing agent instructions. An explicit workflow tier still takes precedence. A second tier setting in the profile file is invalid. Invalid profile input exits with status 1 before checks or outputs. Valid profiles add manual review text only. They never change the selected tier, check IDs, permissions or assessment.

## Verification results

Every result has a stable check ID. `pass` means the specific automated check succeeded,
not that every aspect of its tier requirement was assessed. `fail` is a hard failure;
`warn` means manual verification or remediation is needed; `skip` means an applicable check
could not run, or a conditional requirement does not apply.

Presence checks establish only presence. Text that resembles a scanner, permission block,
or gate does not prove execution, thresholds, or enforcement. Heuristic checks stay `warn`
even when a match is found. Full YAML semantics, scanner results, bypass rules, documentation
quality, and the correctness of the chosen tier still need review.

The reusable workflow exposes:

| Output | Values | Meaning |
|---|---|---|
| `automated_checks` | `passed`, `failed` | Whether any hard automated check failed |
| `assessment` | `partial`, `failed` | Partial evidence with no hard failure, or a hard failure |

The CLI exits 1 on a hard failure or invalid tier or profile input, and 0 otherwise. Warnings and skipped
checks do not become hard failures. No output currently means "fully compliant". Invalid
input can fail before outputs are written; callers must also inspect the job result.
The Markdown table is for readers; integrations should use workflow outputs, not parse it.

Without an administrative read token, live-setting checks remain explicitly skipped.
With one, classic protection and active branch Rulesets are assessed together. Matching
required-check names cannot prove that all necessary checks are required or that no actor
can bypass them.

## Source identity and platforms

Pin a caller's `uses:` reference to a full commit SHA. In this checkout, the called workflow on
GitHub.com checks out its own `${{ job.workflow_sha }}`, after validating the source SHA and
repository. It does not use a release tag, `github.sha`, or the caller's `github.workflow_sha`.
It runs the verifier on Node.js 26 regardless of the caller's Node.js setup. The verifier has
no npm runtime dependency.

The published `v0.2.0` workflow instead checks out the verifier by the `v0.2.0` tag and runs
Node.js 22. Its release is not protected by immutable releases. Pinning its caller to a SHA
therefore does not guarantee the verifier comes from the same commit as the workflow. Upgrade
to a published release containing the source-identity fix to obtain that guarantee.

These `job` fields were [introduced on GitHub.com in September 2026](https://github.blog/changelog/2026-09-03-github-actions-early-september-2026-updates/).
GitHub Enterprise Server is not supported by this workflow. Missing source identity fails
before checkout instead of falling back to a branch. A local CLI run does not exercise this
platform contract; a real cross-repository workflow run is needed before release.

In this checkout, `PLAYBOOK_RELEASE` is version-notification metadata, not source identity.
Release tooling checks that it matches the stable `vX.Y.Z` tag and CHANGELOG section, and that
checkout still uses the called workflow SHA. Stable tag components have no leading zeroes, and
the tag must match the metadata exactly. In `v0.2.0`, the workflow also uses its release tag as
the verifier checkout ref. Prerelease tags and release candidates are not supported by the
current publisher or latest-release comparison.

The release process publishes a GitHub Release, source archive, checksum file, and provenance
attestation, starting with `v0.2.0`. The earlier `v0.1.0` and `v0.1.1` releases have no uploaded
archive or checksum file. An attestation does not make a release immutable. Immutable releases
are enabled for this repository's future publications; previously published releases remain
unprotected by that setting. Release-setting changes and publication are separate
administrative operations.

## Assessment and deviations

An adoption review records the declared tier, evidence checked, missing requirements,
and deliberately inapplicable requirements. Do not treat a warning, a missing token, or
a documented gap as a pass. A green verifier is not grounds to hide those items.

If a repository deliberately deviates from a requirement, record the requirement and tier,
reason, accountable role, approval reference, review or expiry date, and remediation or
compensating control in its contributor documentation. Keep the affected requirement
visible as unmet. This is a review record, not a waiver that establishes compliance.
An expired decision needs renewed review. There is no automated exception engine.

Tool false positives need a narrower treatment: scope the suppression to the exact rule
and file, cite the upstream behavior, assign a review date, and retain an independent check
where possible. This repository's temporary actionlint compatibility suppression is
documented in [CONTRIBUTING.md](../CONTRIBUTING.md#workflow-linter-compatibility).
