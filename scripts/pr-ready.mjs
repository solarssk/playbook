import { readDocsImpactDeclaration } from "./verify-lib.mjs";

const types = new Set(["type: bug", "type: feature", "type: docs", "type: chore"]);

function checkMilestone(pr, required) {
  if (pr.milestone) return pr.milestone.state === "open" ? "" : "Select an open milestone.";
  const release = [pr.base.ref, pr.head.ref].some(ref => ref.startsWith("release/"));
  return required || release ? "Assign the planned release milestone." : "";
}

// The event identifies the commit. Mutable fields come from a fresh API read.
export function readiness(pr, expectedHead, requireMilestone = false) {
  if (pr.head.sha !== expectedHead || pr.state !== "open") {
    return ["PR closed or head changed. Check the latest run."];
  }
  const errors = [];
  const labels = pr.labels.map(label => label.name).filter(name => name.startsWith("type:"));
  if (labels.length !== 1 || !types.has(labels[0])) {
    errors.push("Choose one type label (type: bug, type: feature, type: docs or type: chore).");
  }
  if (!pr.assignees.length) errors.push("Assign a PR owner.");
  const problem = checkMilestone(pr, requireMilestone);
  if (problem) errors.push(problem);

  // Maintainers still triage dependency PRs. Only the handwritten checkbox is exempt.
  if (pr.user.login !== "dependabot[bot]") {
    const { docsUpdated, noDocsUpdate } = readDocsImpactDeclaration(pr.body ?? "");
    if (docsUpdated === noDocsUpdate) errors.push("Select one documentation impact option and explain any omission.");
  }
  return errors;
}
