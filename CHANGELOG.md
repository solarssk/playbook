# Changelog

This changelog tracks changes to the playbook itself: what the standard recommends, tier definitions, CI wiring, governance rules, and templates. It does not track any one adopting repository's use of the standard. A repository that adopted an earlier version can read this file to see what changed since then and decide whether to pick up the difference.

All notable changes are documented here. Entries are grouped under `### Added`, `### Changed`, `### Fixed`, and `### Removed` as needed, following [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

## [1.0.1] - 2026-12-28

### Fixed

- Recognize full SHA-256 digests in Docker action references. GitHub actions still require a full Git commit SHA. Existing callers can update their verifier pin without changing the image.

## [1.0.0] - 2026-12-28

### Added

- Optional project profiles add manual review prompts to the tier report. Docker and Home Assistant profiles also flag uncommon file layouts.
- A read-only Actions summary compares selected public repositories with a chosen Playbook commit. Weekly reporting is opt-in.
- The adoption guide covers upgrades, rollback and stable interfaces. The README template and PR checklist include support links and practical quality decisions.

### Adopter action

- **All tiers:** no change is needed unless `.github/playbook.yml` already exists. Before updating the verifier, move unrelated settings out of that file or remove it. Only a single inline list such as `profiles: [docker, web]` is supported.

## [0.5.0] - 2026-12-27

### Added

- Optional PR Ready workflow for current labels, assignment, milestones and documentation declarations. Existing tier verification stays unchanged.
- Manual release selection for a previous commit on the first-parent history of main.

### Adoption

- PR Ready is opt-in. Pin the reusable workflow to the full release commit, grant read access to contents and pull requests, and use the event list in the workflow. No additional secret is needed.
- Verify that editing the PR fields reruns the check on the same commit before making it required. Existing callers of only `verify-tier.yml` need no configuration changes.

## [0.4.0] - 2026-12-27

### Adopter action

- **Tiers 2 and 3:** pick exactly one standard `type:` label per issue and PR during triage, assign a PR owner and use milestones for planned releases. Update conflicting local instructions and link to the [PR checklist](https://github.com/solarssk/playbook/blob/main/docs/governance.md#pr-checklist).

### Changed

- Aligned README badge guidance with the Tier 2 checklist. Release and container badges apply when those artifacts exist.
- Added a shared PR checklist for maintainers and agents. The reusable verifier and its inputs are unchanged.

### Maintenance

- Updated CodeQL automation and the Node.js and Python development dependencies.

## [0.3.0] - 2026-11-05

### Adopter action

- **All tiers:** use `auto` or one literal digit from `0` to `3` for the verifier tier. Fix malformed `Tier:` declarations. Pin reusable-workflow calls to full commit SHAs. Read warnings, skips, and manual requirements before claiming compliance.
- **All tiers, if calling `verify-tier`:** bump the pinned SHA to the commit behind `v0.3.0` to get exact source identity. The `v0.2.0` workflow checks out the verifier by tag and does not provide this guarantee. GitHub Enterprise Server is unsupported. Keep any administrative read token on trusted settings-check paths, not PR paths.
- **All tiers, if deviating from a requirement:** record the requirement, tier, reason, accountable role, approval, review date, and remediation. A recorded gap is not a pass.
- **All tiers, if using `codecov/test-results-action`:** replace it with a full-SHA-pinned `codecov/codecov-action` and set `report_type: test_results`. Keep the token and JUnit report paths configured. See the Codecov recipe in `docs/ci-cookbook.md` section 9.
- **Tier 2 and above:** confirm that every applicable PR gate is actually required, directly or through a tested fail-closed aggregate. Do not require scheduled-only or report-only checks on every PR. Adding a workflow does not update GitHub settings.
- **Tier 3:** verify both the coverage and code-quality gates, including their thresholds and merge enforcement. A text match for either tool is not sufficient.

### Added

- Workflow outputs `automated_checks=passed|failed` and `assessment=partial|failed`, plus stable check IDs in the human-readable report. The verifier never certifies full compliance.
- Effective branch Rulesets support alongside classic protection, including pagination, branch-path encoding, schema validation, and explicit partial-data warnings.
- A compatibility policy for the standard, automation interfaces, templates, and releases, with a manual deviation record rather than an automated exception engine.
- A fail-closed `Required CI` aggregate, dependency-coverage regression test, JavaScript and Python static checks, and npm/pip Dependabot coverage for development tools.

### Changed

- Heuristic scanner, workflow, badge-level, and gate checks stay warnings even when text matches. Tier 3 coverage and quality gates are assessed together, not as alternatives.
- The reusable workflow validates its source repository and SHA before checking out `job.workflow_sha`. Release metadata is no longer an executable checkout reference.
- Token guidance covers GitHub App installation tokens as well as fine-grained PATs.
- Branch-protection guidance distinguishes applicable merge gates from reports and documents the separate live-settings rollout.
- The playbook's workflows and development setup use Node.js 26, matching its Node.js types. Dependabot groups version updates and limits them to one open PR per ecosystem; security updates remain separate.
- The Codecov recipe and this repository's CI use `codecov/codecov-action` for test results as well as coverage. Codecov deprecated the separate test-results action.

### Fixed

- `verify-tier` rejects invalid tier inputs and malformed or out-of-range declarations instead of silently selecting the wrong tier or passing without running any checks.
- Empty required-check lists no longer establish protection, and unreadable classic or Rulesets data cannot silently produce a complete pass.
- API requests retain a fixed GitHub origin and reject redirects.
- Adoption and release instructions distinguish the source-identity fix from the published `v0.2.0` behavior and keep administrative tokens out of the PR workflow example.
- The Scorecard recipe now matches this repository's verified v2.5.0 action pin.
- This repository's dependency review checks newly introduced high and critical vulnerabilities in runtime, development, and unknown dependency scopes instead of only runtime.
- The release guard rejects noncanonical stable tags and requires the pushed tag to match `PLAYBOOK_RELEASE` exactly instead of accepting differently spelled version numbers.

The aggregate gate has passed real PR runs, and `Required CI` is now required in this repository's branch protection. A temporary PR with a failing test confirmed that the gate fails and GitHub marks the PR as blocked. The protection also applies to administrators. CodeQL, dependency review, OSV, and the documentation-impact check have their own required contexts. Immutable releases were enabled for future publications. This does not retroactively protect `v0.2.0`.

Cross-repository trials verified that the verifier source is checked out at the called workflow's exact SHA and runs on Node.js 26. A declared Tier 2 repository returned `passed` / `partial`. A repository without a tier declaration failed on missing files with an explicit Tier 1 input and returned `failed` / `failed`; `auto` failed before producing outputs. No administrative token was supplied, so settings checks were skipped.

## [0.2.0] - 2026-09-19

Version 0.1.2 was never tagged, so the changes listed under it in CHANGELOG.md ship in this release too.

### Adopter action

Security fixes first, then the new requirements by tier.

**If you copied a recipe from this playbook, check it against these fixes:**

- **Section 7 (gitleaks) had a template injection.** Replace every `${{ ... }}` expression inside its `run:` blocks with an environment variable set under `env:`, and verify the downloaded binary's checksum before it runs.
- **Section 12b (documentation-impact check):** match the PR author (`dependabot[bot]`), not the branch name; reject the untouched `<state the reason>` placeholder; and run the check on `edited` too, as its own workflow, so fixing the checkbox reruns it.
- **Section 3 (osv-scanner):** pin the two `uses:` lines to a commit SHA, and give each job `actions: read`, `contents: read`, and `security-events: write` instead of granting `security-events: write` to the whole workflow.
- **Issue template:** remove `labels: ["triage"]` unless you created that label.

**All tiers:**

- Copy each required status check from the Checks tab of a real pull request, not from the workflow file. A job's reported name is its `name:` when set, otherwise its key, and a mismatch blocks every PR silently.
- Untrusted context values reach the shell through `env:`, and downloaded binaries are checksum-verified over HTTPS.
- If you call `verify-tier.yml`: keep the `github-actions` ecosystem in `dependabot.yml`, and bump the pinned SHA when the release arrives. This release fixes security findings in the script it runs (see Fixed), so do not leave the bump waiting. `verify-tier` now warns when a newer release exists and when a required check matches no job.

**Tier 2 and above:**

- Lint workflows with both `actionlint` and `zizmor` (section 15), and add a `cooldown` to each `dependabot.yml` entry.
- Use the standard `type:` labels (`docs/governance.md`) and a milestone per release.
- On a public repository, add the OpenSSF Scorecard workflow from `docs/openssf.md`, and its README badge once the first run has published.
- If other repositories consume yours: publish a GitHub Release per version, with an "Adopter action" list like this one.

**Tier 3:** link an OpenSSF Best Practices badge (passing level) from the README. `verify-tier` warns until one is linked; it cannot check the level.

**DeepWiki:** nothing required. Optional, see `docs/deepwiki.md`.

### Added

- `docs/tiers.md` opens with an "At a glance" table: every requirement by tier and the `verify-tier` check that covers it (or `manual`). A unit test keeps the table and the script in agreement.
- `docs/openssf.md`: the OpenSSF Scorecard workflow (report-only, Tier 2, public repositories) with how to read the score; the Best Practices badge (Tier 3, passing level); and a mapping of the Security Baseline's levels onto the tiers.
- `docs/deepwiki.md`: DeepWiki as an optional navigation aid for public repositories. Never a source of truth or a security citation, and its freshness is not guaranteed.
- `docs/ci-cookbook.md` section 15: linting workflows with `actionlint` and `zizmor`.
- Release notification for adopters. `release.yml` publishes a GitHub Release from the CHANGELOG section when a `vX.Y.Z` tag is pushed, with a source archive, `SHA256SUMS`, and a signed build provenance attestation, and refuses to if the tag, `PLAYBOOK_RELEASE`, the playbook checkout's `ref:`, and the CHANGELOG disagree. `verify-tier` warns when a newer Release exists than the one a caller is pinned to. The "Adopter action" list is the convention that makes the notes useful.
- New `verify-tier` checks, all warnings: `playbook-version`, `required-check-names` (with an admin token), `workflow-lint`, `scorecard`, and `best-practices-badge`.
- The playbook now holds itself to its own standard at Tier 2, enforced by a `self-verify` CI job, with unit and end-to-end tests of its scripts, coverage in Codecov and SonarCloud, `actionlint`, `zizmor`, CodeQL, dependency review, OSV-Scanner, a Scorecard workflow, `CONTRIBUTING.md`, and a pull request template. Its two Python scripts (`validate_yaml.py`, `check_doc_snippets.py`) now carry their own pytest suite at 100% line coverage, feeding the same Codecov and SonarCloud pipeline as the JavaScript tests.

### Changed

- `docs/tiers.md`, question 2: a reusable workflow, action, or script that other repositories run counts as blast radius beyond the owner, whatever its size.
- The required-check-name rule is Tier 0, and `docs/governance.md` now describes the failure where a required check never reports and every PR stays blocked with no error.
- `docs/ci-cookbook.md` sections 9 and 10 recommend `codecov/codecov-action` v7.1.1 and `SonarSource/sonarqube-scan-action` v8.2.2 (v7.0.0 and v8.2.1 before), and section 10 shows how to keep the SonarCloud organization key out of the repository by passing it from a repository variable.
- Dependabot examples carry a `cooldown`. README badge guidance covers Scorecard, Best Practices, and DeepWiki. The PR template option reads "No doc update needed: <state the reason>", which is what the documentation-impact check accepts.

### Fixed

- Recipe defects listed under "Adopter action": the section 7 injection, the section 3 pinning and permissions, the three section 12b gaps, and the issue template's `triage` label.
- **`verify-tier` security fixes, found by CodeQL and SonarCloud.** Its summary table escaped `|` but not `\`, so a trailing backslash could break out of a cell. Text returned by the GitHub API (required check names, a status, an error) is no longer written to the step-summary file at all: the file holds only text the script wrote itself, and the API detail goes to the job log, filtered through an allowlist that drops every character Markdown or HTML acts on. The repository name, which comes from the environment, is validated before it is used in a request path, and branch protection is read with a GraphQL query to a fixed URL, so no branch name from a response is put into a path. And the playbook checkout's `ref:` in `verify-tier.yml` is a literal, not an expression, which `release-check` keeps equal to `PLAYBOOK_RELEASE`. These run in every repository that calls `verify-tier.yml`, so callers should bump to this release.
- `verify-tier` read `uses:` lines inside YAML comments as real steps, read a `Tier: N` line quoted in a fenced code block as the repository's own declaration, and expected a `concurrency:` block on a reusable-only workflow. Fenced blocks are read as CommonMark defines them.
- This repository did not follow its own Tier 2 badge rule: the Scorecard workflow had published a result, but no badge linked it from the README (`docs/openssf.md`, `docs/readme-standard.md`). Added. `SECURITY.md`'s reporting link was relative, which several tools that read a security policy in isolation treat as no link at all; changed to an absolute URL.

## [0.1.2] - 2026-09-08

### Added

- `templates/CODE_OF_CONDUCT.template.md`: a minimal Code of Conduct with a reporting section that solves a real gap (GitHub has no private messaging between users) by using a private security advisory as the reporting channel. Optional at any tier, not gated to Tier 3: verified in practice on a solo-maintained Tier 2 repo before being added here.
- `docs/ci-cookbook.md` section 14: a hash-pinned dependency lockfile recipe for Python (`pip-compile --generate-hashes`, `--require-hashes` install, dropping `pip` from the final image, and a CI job that regenerates the lockfile and diffs it to catch drift, including the gotcha that `pip-compile` must run under the same Python version as the image that actually ships). Previously a one-line, Tier-3-only aside buried in the Semgrep section; promoted to its own recipe and cross-referenced from Tier 1's dependency-pinning item, since it's a legitimate Tier 1/2 technique, not a Tier 3 requirement.

### Fixed

- `docs/ci-cookbook.md` section 1 overstated what Dependabot maintains automatically: a real Dependabot commit bumping `actions/setup-python` from v6.2.0 to v7.0.0 left a pre-existing bare `# v6` comment untouched, so it now names the wrong major version. Dependabot only keeps an already-exact `# vX.Y.Z` comment current; it does not rewrite a bare major alias on its own. The guidance now says to always write the exact version.
- `templates/CONTRIBUTING.template.md` referenced a Code of Conduct as a "Tier 3 flagship scope" item, but no tier's checklist in `docs/tiers.md` ever required one. Corrected to present it as optional at any tier.

## [0.1.1] - 2026-09-08

### Fixed

- `verify-tier.yml` checked out the playbook's own scripts at `${{ github.action_ref }}`, assuming it would resolve to the ref the calling repository used to invoke the reusable workflow. It doesn't: inside a `workflow_call` job it tracks the ref of the most recently executed action step instead, which in practice meant it resolved to `actions/checkout`'s own pinned SHA and the checkout failed outright on every real call. Replaced with a `PLAYBOOK_RELEASE` environment variable, bumped by hand alongside every tag, checked out explicitly.
- The reusable workflow's own header comment, and this doc's §13 usage example, recommended pinning the call to a tag (`@v0.1.0`). That's inconsistent with this repo's own SHA-pinning rule (§1) and with what `verify-tier.mjs` itself flags as a violation in an adopting repo. Both now show a commit-SHA example. The §13 example also gained an explicit `permissions:` block on the calling workflow, which a real adopting repo's own CI linter (zizmor) flagged as missing.

## [0.1.0] - 2026-09-05

### Added

- Initial version of the standard: the four-tier system (Tier 0 through Tier 3), the README standard, the CI cookbook (CodeQL, Semgrep, gitleaks, Dependabot, Trivy, Codecov, SonarCloud, concurrency groups, SHA-pinning, dependency vulnerability auditing), the governance guide (CODEOWNERS, branch protection, labels and milestones), the security-docs guide (SECURITY.md structure, vulnerability disclosure), and starter templates.
- Docs as source of truth: a Wiki-sync pattern (`docs/wiki/` synced to the GitHub Wiki by CI, never edited directly there) and a PR-time "Documentation impact" declaration, checked against the actual diff instead of trusted on its word. Tier 2's checklist gained the PR declaration item; Tier 3's wiki and security-docs items reference the sync and drift-detection patterns.
- `scripts/verify-tier.mjs` and a reusable workflow (`.github/workflows/verify-tier.yml`) that another repository can call to check itself against this standard's mechanically-checkable items automatically, without copying anything. See docs/ci-cookbook.md #13.
