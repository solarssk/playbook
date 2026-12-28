import assert from "node:assert/strict";
import { test } from "node:test";

import {
  detectDeclaredTier,
  encodeBranchName,
  escapeTableCell,
  extractChangelogSection,
  findFloatingActionRefs,
  isNewer,
  isReusableOnly,
  parseRepoSlug,
  parseTier,
  parseVersion,
  readDocsImpactDeclaration,
  readPinnedRelease,
  readPlaybookCheckoutRef,
  reportedCheckPatterns,
  rulesetStatusCheckContexts,
  stripFencedBlocks,
  stripYamlComments,
  unmatchedRequiredContexts,
  untrustedText,
  workflowTriggers,
} from "./verify-lib.mjs";

const SHA = "3d3c42e5aac5ba805825da76410c181273ba90b1";

test("encodeBranchName keeps branches inside one path segment", () => {
  assert.equal(encodeBranchName("release/current"), "release%2Fcurrent");
  assert.equal(encodeBranchName("feature/a#b%20"), "feature%2Fa%23b%2520");
  for (const value of ["", ".", "..", "../main", "/main", "main/", ".hidden", "a/.hidden", "main.lock", "a?b", "a\nb", "@", "a@{b", undefined]) {
    assert.throws(() => encodeBranchName(value), /Invalid default branch name/);
  }
});

test("rulesetStatusCheckContexts validates and deduplicates status check rules", () => {
  const rule = { type: "required_status_checks", parameters: { required_status_checks: [{ context: "test" }, { context: "test" }] } };
  assert.deepEqual(rulesetStatusCheckContexts([{ type: "pull_request" }, rule]), ["test"]);
  for (const invalid of [{}, null, [null], [{ type: "required_status_checks" }],
    [{ type: "required_status_checks", parameters: { required_status_checks: [{ context: null }] } }]]) {
    assert.throws(() => rulesetStatusCheckContexts(invalid));
  }
});

test("parseVersion accepts vX.Y.Z and X.Y.Z, rejects everything else", () => {
  assert.deepEqual(parseVersion("v0.1.1"), [0, 1, 1]);
  assert.deepEqual(parseVersion("12.0.30"), [12, 0, 30]);
  for (const bad of ["v1.2", "v1.2.3-rc1", "latest", "", null, undefined, "v1.2.3\n::error::x"]) {
    assert.equal(parseVersion(bad), null, `should reject ${JSON.stringify(bad)}`);
  }
});

test("isNewer compares major, then minor, then patch, and is strict", () => {
  assert.equal(isNewer([0, 2, 0], [0, 1, 9]), true);
  assert.equal(isNewer([1, 0, 0], [0, 99, 99]), true);
  assert.equal(isNewer([0, 1, 2], [0, 1, 1]), true);
  assert.equal(isNewer([0, 1, 1], [0, 1, 1]), false);
  assert.equal(isNewer([0, 1, 0], [0, 1, 1]), false);
});

test("stripYamlComments removes comments but keeps a # that is part of a value", () => {
  assert.equal(stripYamlComments("# whole line").trim(), "");
  assert.equal(stripYamlComments("uses: a/b@sha  # v1").trim(), "uses: a/b@sha");
  assert.equal(stripYamlComments("url: https://x.test/a#frag").trim(), "url: https://x.test/a#frag");
});

test("findFloatingActionRefs flags tags and branches, accepts full SHAs", () => {
  const workflow = [
    `      - uses: actions/checkout@${SHA}  # v7.0.1`,
    "      - uses: actions/setup-node@v4",
    "      - uses: some/action@main",
    "      - uses: ./.github/actions/local",
  ].join("\n");
  assert.deepEqual(findFloatingActionRefs(workflow), ["actions/setup-node@v4", "some/action@main"]);
});

test("findFloatingActionRefs ignores a `uses:` that only appears in a comment", () => {
  const workflow = [
    "# Usage:",
    "#   uses: solarssk/playbook/.github/workflows/verify-tier.yml@<commit-sha>  # v0.1.1",
    `      - uses: actions/checkout@${SHA}`,
  ].join("\n");
  assert.deepEqual(findFloatingActionRefs(workflow), []);
});

test("Docker digests and Git action SHAs cannot substitute for each other", () => {
  const image = "docker://rhysd/actionlint";
  const digest = "sha256:" + "b".repeat(64);
  const sha = "a".repeat(40);
  for (const quote of ["", "'", '"']) {
    assert.deepEqual(findFloatingActionRefs(`- uses: ${quote}${image}@${digest}${quote} # pinned`), []);
  }
  for (const invalid of [image + "@" + sha, image + "@" + digest.slice(0, -1),
    image + "@" + digest + "0", "actions/checkout@" + digest]) {
    assert.deepEqual(findFloatingActionRefs("uses: " + invalid), [invalid]);
  }
});

test("findFloatingActionRefs rejects a short SHA", () => {
  assert.deepEqual(findFloatingActionRefs("      - uses: a/b@3d3c42e"), ["a/b@3d3c42e"]);
});

test("parseTier accepts only a single digit from 0 to 3", () => {
  for (const tier of ["0", "1", "2", "3"]) assert.equal(parseTier(tier), Number(tier));
  for (const tier of ["", "abc", "-1", "4", "NaN", "2.5", "02", " 2", "2\n", 2, null, undefined]) {
    assert.equal(parseTier(tier), null, `should reject ${JSON.stringify(tier)}`);
  }
});

test("detectDeclaredTier reads a real declaration", () => {
  assert.equal(detectDeclaredTier("# Agents\n\nTier: 2 (see docs)\n"), 2);
  assert.equal(detectDeclaredTier("Tier:\t0\r\n"), 0);
  assert.equal(detectDeclaredTier("Tier: 3\n"), 3);
  assert.equal(detectDeclaredTier("nothing here"), null);
});

test("detectDeclaredTier rejects malformed and out-of-range declarations", () => {
  for (const declaration of [
    "Tier: 4", "Tier: -1", "Tier: NaN", "Tier: abc", "Tier:", "Tier:\n2",
    "Tier: 2.5", "Tier: 2extra", "Tier: 02", "Tier: 4\nTier: 2",
  ]) {
    assert.equal(detectDeclaredTier(declaration), null, declaration);
  }
});

test("detectDeclaredTier ignores a Tier line quoted inside a fenced block", () => {
  const doc = ["## Example", "", "```markdown", "Tier: 3", "```", ""].join("\n");
  assert.equal(detectDeclaredTier(doc), null);
  assert.equal(detectDeclaredTier(`${doc}\nTier: 1\n`), 1);
});

test("readPinnedRelease reads the env value and ignores a commented-out one", () => {
  const workflow = ["env:", "  # PLAYBOOK_RELEASE: v9.9.9", "  PLAYBOOK_RELEASE: v0.2.0  # bumped by the release commit"].join("\n");
  assert.equal(readPinnedRelease(workflow), "v0.2.0");
  assert.equal(readPinnedRelease("env: {}"), null);
});

test("extractChangelogSection returns only the requested version's body", () => {
  const changelog = [
    "# Changelog",
    "",
    "## [Unreleased]",
    "",
    "### Added",
    "- not released yet",
    "",
    "## [0.2.0] - 2026-09-20",
    "",
    "### Added",
    "- the new thing",
    "",
    "## [0.1.2] - 2026-09-08",
    "",
    "- older",
  ].join("\n");
  assert.equal(extractChangelogSection(changelog, "0.2.0"), "### Added\n- the new thing");
  assert.equal(extractChangelogSection(changelog, "0.1.2"), "- older");
  assert.equal(extractChangelogSection(changelog, "0.3.0"), "");
  assert.equal(extractChangelogSection(changelog, "Unreleased"), "### Added\n- not released yet");
});

test("extractChangelogSection treats a heading with no body as empty", () => {
  assert.equal(extractChangelogSection("## [1.0.0]\n\n## [0.9.0]\n- x", "1.0.0"), "");
});

test("isReusableOnly is true only for a workflow_call-only trigger set", () => {
  assert.equal(isReusableOnly("on:\n  workflow_call:\n    inputs: {}\n"), true);
  assert.equal(isReusableOnly("on:\n  push:\n    branches: [main]\n"), false);
  assert.equal(isReusableOnly("on:\n  workflow_call:\n  schedule:\n    - cron: '0 0 * * 0'\n"), false);
  assert.equal(isReusableOnly("on:\n  # workflow_call:\n  push:\n"), false);
});

test("stripFencedBlocks drops fenced content, keeps the rest, and tolerates an unterminated fence", () => {
  assert.equal(stripFencedBlocks("a\n```md\nTier: 3\n```\nb"), "a\nb");
  assert.equal(stripFencedBlocks("a\n~~~\nx\n~~~\nb"), "a\nb");
  assert.equal(stripFencedBlocks("a\n```\nnever closed"), "a");
  assert.equal(stripFencedBlocks("a\n```\nx\n~~~\ny\n```\nb"), "a\nb");
});

const CI = [
  "name: CI",
  "jobs:",
  "  lint-markdown:",
  "    runs-on: ubuntu-latest",
  "  secret-scan:",
  "    name: Secret scan (gitleaks)",
  "    runs-on: ubuntu-latest",
  "  analyze:",
  "    name: Analyze (${{ matrix.language }})",
  "  scan-pr:",
  "    uses: org/repo/.github/workflows/x.yml@0123456789012345678901234567890123456789",
  "",
].join("\n");

test("a required context is matched by the job's reported name, not its key", () => {
  assert.deepEqual(unmatchedRequiredContexts(["secret-scan"], [CI]), ["secret-scan"]);
  assert.deepEqual(unmatchedRequiredContexts(["Secret scan (gitleaks)"], [CI]), []);
  assert.deepEqual(unmatchedRequiredContexts(["lint-markdown"], [CI]), []);
});

test("matrix names and reusable-workflow jobs are matched loosely", () => {
  assert.deepEqual(unmatchedRequiredContexts(["Analyze (actions)", "Analyze (javascript-typescript)"], [CI]), []);
  assert.deepEqual(unmatchedRequiredContexts(["scan-pr / osv-scan", "scan-pr / any-job"], [CI]), []);
  assert.deepEqual(unmatchedRequiredContexts(["Analyze"], [CI]), ["Analyze"]);
});

test("a context posted by an external app is reported as unmatched", () => {
  assert.deepEqual(unmatchedRequiredContexts(["SonarCloud Code Analysis"], [CI]), ["SonarCloud Code Analysis"]);
});

test("reportedCheckPatterns ignores everything outside the jobs block", () => {
  const text = "name: x\non:\n  push:\n    name: not-a-job\njobs:\n  a:\n    runs-on: x\npermissions: {}\n";
  assert.equal(reportedCheckPatterns(text).length, 1);
});

test("a reusable-workflow job must be required with its called-job suffix", () => {
  assert.deepEqual(unmatchedRequiredContexts(["scan-pr"], [CI]), ["scan-pr"]);
});

test("workflowTriggers reads block, inline-list, and single-name forms", () => {
  assert.deepEqual(workflowTriggers("on:\n  push:\n    branches: [main]\n  pull_request: {}\njobs: {}\n"), ["push", "pull_request"]);
  assert.deepEqual(workflowTriggers("on: [push, pull_request]\njobs: {}\n"), ["push", "pull_request"]);
  assert.deepEqual(workflowTriggers("on: push\n"), ["push"]);
  assert.deepEqual(workflowTriggers('"on":\n  workflow_call:\n'), ["workflow_call"]);
  assert.deepEqual(workflowTriggers("name: x\n"), []);
});

test("isReusableOnly is false whenever any other trigger is present, listed or not", () => {
  assert.equal(isReusableOnly("on:\n  workflow_call:\n"), true);
  assert.equal(isReusableOnly("on: workflow_call\n"), true);
  for (const other of ["issues", "repository_dispatch", "merge_group", "discussion", "some_future_event"]) {
    assert.equal(isReusableOnly(`on:\n  workflow_call:\n  ${other}:\n`), false, other);
  }
  assert.equal(isReusableOnly("on: [workflow_call, push]\n"), false);
  assert.equal(isReusableOnly("name: no triggers\n"), false);
});

test("readPinnedRelease accepts a quoted YAML scalar", () => {
  assert.equal(readPinnedRelease('env:\n  PLAYBOOK_RELEASE: "v0.2.0"\n'), "v0.2.0");
  assert.equal(readPinnedRelease("env:\n  PLAYBOOK_RELEASE: 'v0.2.0'  # note\n"), "v0.2.0");
});

test("readDocsImpactDeclaration requires a real reason and rejects the template placeholder", () => {
  const pick = (docs, none) => `- [${docs}] Docs updated\n- [${none}] No doc update needed: ${"REASON"}\n`;
  assert.deepEqual(readDocsImpactDeclaration(pick("x", " ").replace("REASON", "ci only")), { docsUpdated: true, noDocsUpdate: false });
  assert.deepEqual(readDocsImpactDeclaration(pick(" ", "x").replace("REASON", "ci only")), { docsUpdated: false, noDocsUpdate: true });
  assert.deepEqual(readDocsImpactDeclaration(pick(" ", "x").replace("REASON", "<state the reason>")), { docsUpdated: false, noDocsUpdate: false });
  assert.deepEqual(readDocsImpactDeclaration("nothing selected"), { docsUpdated: false, noDocsUpdate: false });
});

test("stripFencedBlocks also drops an indented fence, as under a list item", () => {
  assert.equal(stripFencedBlocks("a\n   ```markdown\n   Tier: 3\n   ```\nb"), "a\nb");
  assert.equal(detectDeclaredTier("1. step\n\n   ```markdown\n   Tier: 3\n   ```\n\nTier: 1\n"), 1);
});

test("stripFencedBlocks follows the full delimiter: a longer fence is not closed by a shorter run", () => {
  const doc = ["a", "````markdown", "```", "Tier: 3", "```", "````", "b"].join("\n");
  assert.equal(stripFencedBlocks(doc), "a\nb");
  assert.equal(detectDeclaredTier(`${doc}\nTier: 1\n`), 1);
});

test("stripFencedBlocks is not closed by a different fence character or by a line with text", () => {
  assert.equal(stripFencedBlocks("a\n```\nx\n~~~\ny\n```\nb"), "a\nb");
  assert.equal(stripFencedBlocks("a\n```\nx\n``` not a close\ny\n```\nb"), "a\nb");
  assert.equal(stripFencedBlocks("a\n~~~~\nx\n~~~\ny\n~~~~\nb"), "a\nb");
});

test("four spaces or a tab make indented code, not a fence, so a real declaration is kept", () => {
  assert.equal(detectDeclaredTier("    ```\nTier: 2\n"), 2);
  assert.equal(detectDeclaredTier("\t```\nTier: 2\n"), 2);
  assert.equal(stripFencedBlocks("a\n    ```\nb"), "a\n    ```\nb");
});

test("three spaces of indentation still open a fence", () => {
  assert.equal(stripFencedBlocks("a\n   ```\nx\n   ```\nb"), "a\nb");
});

test("a backtick fence whose info string contains a backtick is not a fence", () => {
  assert.equal(detectDeclaredTier("``` a`b\nTier: 2\n"), 2);
  assert.equal(stripFencedBlocks("``` `x`\nkept"), "``` `x`\nkept");
  // Tildes have no such restriction.
  assert.equal(stripFencedBlocks("a\n~~~ a`b\nx\n~~~\nb"), "a\nb");
});

test("a closing fence indented four spaces does not close the block", () => {
  assert.equal(stripFencedBlocks("a\n```\nx\n    ```\nstill inside\n```\nb"), "a\nb");
  assert.equal(stripFencedBlocks("a\n```\nx\n    ```\nnever closed"), "a");
});

test("escapeTableCell escapes the backslash before the pipe, so a trailing backslash cannot cancel it", () => {
  assert.equal(escapeTableCell("a|b"), "a\\|b");
  assert.equal(escapeTableCell("ends with \\"), "ends with \\\\");
  // The case an escape of the pipe alone gets wrong: "\|" must not become "\\|" (an escaped backslash
  // followed by a live pipe).
  assert.equal(escapeTableCell("x\\|y"), "x\\\\\\|y");
  assert.equal(escapeTableCell("two\nlines"), "two lines");
});

test("untrustedText keeps plain names and replaces anything Markdown or HTML would act on", () => {
  assert.equal(untrustedText("Secret scan (gitleaks)"), "Secret scan (gitleaks)");
  assert.equal(untrustedText("scan-pr / osv-scan"), "scan-pr / osv-scan");
  assert.equal(untrustedText("<img src=x onerror=1>[a](b)`c`*d*|e"), "?img src=x onerror=1??a?(b)?c??d??e");
  assert.equal(untrustedText("line one\nline two"), "line one?line two");
  assert.equal(untrustedText("x".repeat(500)).length, 200);
});

test("readPlaybookCheckoutRef reads the literal ref of the playbook checkout only", () => {
  const workflow = [
    "      - uses: actions/checkout@0123456789012345678901234567890123456789",
    "        with:",
    "          ref: not-this-one",
    "      - uses: actions/checkout@0123456789012345678901234567890123456789",
    "        with:",
    "          repository: solarssk/playbook",
    "          ref: v0.2.0 # comment",
    "          path: .playbook-tools",
  ].join("\n");
  assert.equal(readPlaybookCheckoutRef(workflow), "v0.2.0");
  assert.equal(readPlaybookCheckoutRef("repository: other/repo\nref: v9.9.9\n"), null);
  assert.equal(readPlaybookCheckoutRef("nothing here"), null);
});

test("readPlaybookCheckoutRef is scoped to the playbook checkout step and ignores key order", () => {
  const sha = "0123456789012345678901234567890123456789";
  const refFirst = [`      - uses: actions/checkout@${sha}`, "        with:", "          ref: v0.3.0", "          repository: solarssk/playbook"].join("\n");
  assert.equal(readPlaybookCheckoutRef(refFirst), "v0.3.0");
  // The playbook checkout has no ref; a later, unrelated step's ref must not stand in for it.
  const missing = [
    `      - uses: actions/checkout@${sha}`, "        with:", "          repository: solarssk/playbook", "          path: .tools",
    "      - uses: actions/other@v1", "        with:", "          ref: v0.3.0",
  ].join("\n");
  assert.equal(readPlaybookCheckoutRef(missing), null);
  // A ref in an earlier step is not the playbook checkout's either.
  const earlier = [`      - uses: a/b@${sha}`, "        with:", "          ref: v9.9.9", `      - uses: actions/checkout@${sha}`, "        with:", "          repository: solarssk/playbook"].join("\n");
  assert.equal(readPlaybookCheckoutRef(earlier), null);
});

test("parseRepoSlug accepts owner/repository and nothing that could change a request path", () => {
  assert.deepEqual(parseRepoSlug("solarssk/playbook"), { owner: "solarssk", repo: "playbook" });
  assert.deepEqual(parseRepoSlug("a.b-c_d/e.f"), { owner: "a.b-c_d", repo: "e.f" });
  for (const bad of ["", "owner", "o/r/extra", "../x", "o/..", "./r", "o/", "/r", "o r/x", "o/r?x=1", "o/r#f", "o/%2e%2e", undefined, null]) {
    assert.equal(parseRepoSlug(bad), null, `should reject ${JSON.stringify(bad)}`);
  }
});
