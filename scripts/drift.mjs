import { detectDeclaredTier, parseRepoSlug, stripYamlComments } from "./verify-lib.mjs";

const docs = "https://github.com/solarssk/playbook/blob/main/docs";

function pinStatus(workflows, expected) {
  const pattern = /^[ \t]*uses:[ \t]*["']?solarssk\/playbook\/\.github\/workflows\/verify-tier\.yml@([^\s"']+)/gim;
  const refs = new Set(Array.from(stripYamlComments(workflows).matchAll(pattern), m => m[1]));
  if (!refs.size) return "caller missing";
  if (refs.size > 1) return "conflicting pins";
  const [ref] = refs;
  if (!/^[a-f0-9]{40}$/i.test(ref)) return "unpinned";
  return ref.slice(0, 12) + (ref === expected ? "" : " (differs)");
}

function status(check) {
  return check ? check.conclusion ?? "pending" : "unseen";
}

async function inspect(repo, expected, get) {
  const root = "repos/" + repo;
  if ((await get(root)).visibility !== "public") throw new Error("Unavailable");
  const { sha } = await get(root + "/commits/HEAD");
  const snapshot = await get(root + "/git/trees/" + sha + "?recursive=1");
  if (snapshot.truncated) throw new Error("Incomplete tree");
  const files = snapshot.tree.filter(entry => entry.type === "blob");
  const agent = files.find(f => f.path === "AGENTS.md") ?? files.find(f => f.path === "CLAUDE.md");
  const workflows = files.filter(f => /^\.github\/workflows\/[^/]+\.ya?ml$/.test(f.path));
  async function read(file) {
    const blob = await get(root + "/git/blobs/" + file.sha);
    return Buffer.from(blob.content, "base64").toString();
  }
  const tier = agent ? detectDeclaredTier(await read(agent)) : null;
  const texts = [];
  for (const file of workflows) texts.push(await read(file));
  const pin = pinStatus(texts.join("\n"), expected);
  const runs = await get(root + "/commits/" + sha + "/check-runs?per_page=100");
  const check = runs.check_runs.find(run => run.name === "Required CI");
  const verifier = runs.check_runs.find(run => run.name.endsWith(" / verify"));
  return `| [${repo}](https://github.com/${repo}/commit/${sha}) | ${tier ?? "unknown"} | ${pin} | ${status(check)} | ${status(verifier)} |`;
}

export async function report(selection, expected, get) {
  if (!/^[a-f0-9]{40}$/.test(expected)) throw new Error("Set a full Playbook SHA");
  const repos = new Set(selection.trim().split(/[,\s]+/));
  if (repos.size > 10 || [...repos].some(repo => !parseRepoSlug(repo))) {
    throw new Error("Select 1 to 10 public owner/repo names");
  }
  const rows = [
    `Compared with ${expected}. Check names and workflow matches are hints only.\n`,
    `| Public commit | [Declared tier](${docs}/tiers.md) | [Verifier](${docs}/compatibility.md) | [Required CI](${docs}/governance.md) | Verify job |`,
    "|---|---|---|---|---|",
  ];
  for (const repo of repos) {
    try {
      rows.push(await inspect(repo, expected, get));
    } catch {
      rows.push("| Unavailable | unknown | unknown | unknown | unknown |");
    }
  }
  return rows.join("\n") + "\n";
}
