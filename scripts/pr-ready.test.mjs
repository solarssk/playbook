import test from "node:test";
import assert from "node:assert/strict";
import { readiness } from "./pr-ready.mjs";

const pr = {
  head: { sha: "latest", ref: "fix/test" }, base: { ref: "main" },
  state: "open", user: { login: "contributor" }, assignees: [{}],
  labels: [{ name: "type: bug" }, { name: "security" }],
  body: "- [x] Docs updated",
};
const check = (fields, required = false) => readiness({ ...pr, ...fields }, "latest", required);

test("only one supported type and an owner", () => {
  assert.deepEqual(check({}), []);
  for (const names of [[], ["bug"], ["type:bug"], ["type: typo"], ["type: docs", "type: bug"]]) {
    assert.match(check({ labels: names.map(name => ({ name })) })[0], /type label/);
  }
  assert.equal(check({ assignees: [], labels: [] }).length, 2);
});

test("release branches and explicit policy require an open milestone", () => {
  const head = { ...pr.head, ref: "release/1.2.3" };
  assert.match(check({ head })[0], /milestone/);
  assert.match(check({ base: { ref: head.ref } })[0], /milestone/);
  assert.match(check({}, true)[0], /milestone/);
  assert.match(check({ milestone: { state: "closed" } })[0], /open milestone/);
  assert.deepEqual(check({ head, milestone: { state: "open" } }, true), []);
});

test("a fork cannot claim the bot exemption using a branch name", () => {
  const head = { ...pr.head, ref: "dependabot/example", repo: { fork: true } };
  assert.match(check({ head, body: null })[0], /documentation/);
  const bot = { body: null, user: { login: "dependabot[bot]" } };
  assert.deepEqual(check(bot), []);
  assert.match(check({ ...bot, assignees: [] })[0], /owner/);
});

test("documentation choice and current head", () => {
  const body = "- [x] No doc update needed: internal tests only";
  assert.deepEqual(check({ body }), []);
  assert.match(check({ body: pr.body + "\n" + body })[0], /documentation/);
  assert.match(check({ state: "closed" })[0], /closed/);
  assert.match(readiness(pr, "old")[0], /head changed/);
});
