import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_FILE = path.join(__dirname, "..", "plugin", "skill-catalog.json");

const REPOS = [
  { repo: "anthropics/skills", label: "Anthropic", branch: "main", group: "official" },
  { repo: "openai/skills", label: "OpenAI", branch: "main", group: "official" },
  { repo: "github/awesome-copilot", label: "GitHub Official", branch: "main", group: "official" },
  { repo: "microsoft/skills", label: "Microsoft", branch: "main", group: "official" },
  { repo: "vercel-labs/agent-skills", label: "Vercel", branch: "main", group: "official" },
  { repo: "obra/superpowers", label: "Superpowers", branch: "main", group: "official" },
  { repo: "huggingface/skills", label: "HuggingFace", branch: "main", group: "official" },
  { repo: "cloudflare/skills", label: "Cloudflare", branch: "main", group: "official" },
  { repo: "expo/skills", label: "Expo", branch: "main", group: "official" },
  { repo: "remotion-dev/skills", label: "Remotion", branch: "main", group: "official" },
  { repo: "ComposioHQ/awesome-claude-skills", label: "Composio Pack", branch: "master", group: "community" },
  { repo: "alirezarezvani/claude-skills", label: "Community Pack", branch: "main", group: "community" },
];

function classifySkillFunction(name, slug) {
  const hay = `${name || ""} ${slug || ""}`.toLowerCase();
  if (/(canvas|design|figma|brand|art|ui|ux|css|theme|slide|ppt|pptx|pdf|docx|xlsx|excel|word|image|visual|gif|video|remotion|view-transition)/.test(hay)) return "design";
  if (/(cloudflare|vercel|aws|azure|gcp|docker|k8s|kubernetes|deploy|infra|ci|cd|terraform|nginx|security|auth|oauth|sentry|monitor)/.test(hay)) return "cloud";
  if (/(playwright|puppeteer|browser|selenium|mcp|automation|workflow|scrape|crawl|cli-creator|skill-creator|cron|schedule|bot|slack|discord|notion|linear|jira|github)/.test(hay)) return "automation";
  if (/(doc|guide|readme|write|writing|spec|plan|goal|research|academy|review|summar|translat|note|blog|paper|knowledge|prompt)/.test(hay)) return "docs";
  return "dev";
}

function getBuildToken() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN.trim();
  if (process.env.GH_TOKEN) return process.env.GH_TOKEN.trim();
  try {
    const out = execSync("git credential fill", {
      input: "protocol=https\nhost=github.com\n\n",
      encoding: "utf8",
      stdio: ["pipe", "pipe", "ignore"],
    });
    const m = out.match(/^password=(.+)$/m);
    return m ? m[1].trim() : "";
  } catch {
    return "";
  }
}

async function main() {
  const token = getBuildToken();
  const headers = { "User-Agent": "AionUI-Mission-Control-Catalog-Builder/1.2" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const entries = [];
  const seen = new Set();

  for (let i = 0; i < REPOS.length; i++) {
    const src = REPOS[i];
    const url = `https://api.github.com/repos/${src.repo}/git/trees/${src.branch}?recursive=1`;
    const r = await fetch(url, { headers });
    if (!r.ok) {
      throw new Error(`Failed fetching ${src.repo}: HTTP ${r.status}`);
    }
    const tree = await r.json();
    let count = 0;
    for (const node of tree.tree || []) {
      if (node.type !== "blob" || !/(^|\/)SKILL\.md$/i.test(node.path || "")) continue;
      const parts = node.path.split("/");
      const folder = parts.length >= 2 ? parts[parts.length - 2] : src.repo.split("/")[1];
      const key = `${i}::${folder}`.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      entries.push([i, node.path, folder, classifySkillFunction(folder, node.path)]);
      count++;
    }
    console.log(`[CATALOG] ${src.repo} (${src.group}): ${count} skills`);
  }

  const payload = {
    version: 1,
    generatedAt: new Date().toISOString(),
    repos: REPOS,
    entries,
  };
  const json = JSON.stringify(payload);
  fs.writeFileSync(OUT_FILE, json, "utf8");
  console.log(`[DONE] Wrote ${entries.length} skills -> ${OUT_FILE} (${(json.length / 1024).toFixed(1)} KB)`);
}

main().catch(err => {
  console.error("[BUILD-CATALOG FAILED]", err.message || err);
  process.exit(1);
});
