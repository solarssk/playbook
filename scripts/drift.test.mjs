import assert from "node:assert/strict";
import { test } from "node:test";
import { report } from "./drift.mjs";

const pin = "a".repeat(40);
const caller = "    uses: solarssk/playbook/.github/workflows/verify-tier.yml@";
const repo = "example/service";

function fixture(text, checks = [], agent = "AGENTS.md", truncated = false) {
  const tree = [{ path: ".github/workflows/test.yaml", type: "blob", sha: "ci" }];
  if (agent) tree.push({ path: agent, type: "blob", sha: "agent" });
  const data = {
    "": { visibility: "public" },
    "/commits/HEAD": { sha: pin },
    ["/git/trees/" + pin + "?recursive=1"]: { tree, truncated },
    "/git/blobs/agent": { content: Buffer.from("Tier: 2").toString("base64") },
    "/git/blobs/ci": { content: Buffer.from(text).toString("base64") },
    ["/commits/" + pin + "/check-runs?per_page=100"]: { check_runs: checks },
  };
  return async path => data[path.slice(("repos/" + repo).length)];
}

test("compare pins and the exact aggregate on the same default branch commit", async () => {
  const checks = [{ name: "Required CI", conclusion: "success" }, { name: "standard / verify", conclusion: "failure" }];
  const output = await report(repo + ", " + repo, pin, fixture(caller + pin, checks));
  assert.match(output, /2 \| a{12} \| success \| failure/);
  assert.equal(output.split("/commit/").length, 2);
  const pending = await report(repo, pin, fixture(caller + "b".repeat(40), [{ name: "Required CI" }], "CLAUDE.md"));
  assert.match(pending, /2 \| b{12} \(differs\) \| pending/);
});

test("distinguish missing evidence, tags and mixed references", async () => {
  const missing = await report(repo, pin, fixture("# " + caller + pin, [{ name: "test" }], ""));
  assert.match(missing, /unknown \| caller missing \| unseen/);
  assert.match(await report(repo, pin, fixture(caller + "main")), /unpinned/);
  assert.match(await report(repo, pin, fixture(caller + pin + "\n" + caller + "main")), /conflicting pins/);
});

test("never print private names or API errors and keep later rows", async () => {
  const output = await report("hidden/name hidden/error " + repo, pin, async path => {
    if (path.includes("hidden/name")) return { visibility: "private" };
    if (path.includes("hidden/error")) throw new Error("sensitive");
    return fixture(caller + pin)(path);
  });
  assert.doesNotMatch(output, /hidden|sensitive/);
  assert.equal(output.split("Unavailable").length, 3);
  assert.match(output, /example\/service/);
  assert.match(await report(repo, pin, fixture("", [], "", true)), /Unavailable/);
  await assert.rejects(report(repo, "main", fixture("")), /full Playbook SHA/);
  await assert.rejects(report("../other", pin, fixture("")), /public owner/);
});
