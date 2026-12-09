// Refreshes assets/commits.json from the GitHub search API: the latest commit messages (first line) and
// dates. Public repos only (the search API sees nothing private). Run by the GitHub Action:
// GITHUB_TOKEN=... GITHUB_USER=... bun --bun fetch-commits.mjs
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const user = process.env.GITHUB_USER, token = process.env.GITHUB_TOKEN;
if (!user || !token) throw new Error("GITHUB_USER and GITHUB_TOKEN are required");
const res = await fetch(`https://api.github.com/search/commits?q=${encodeURIComponent(`author:${user}`)}&sort=committer-date&order=desc&per_page=4`, {
  headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28" },
});
if (!res.ok) throw new Error(`GitHub search failed: ${res.status}`); // keep the old data rather than writing a broken file
const j = await res.json();
if (!j.items.length) throw new Error("no public commits found; keeping the old data");
const recent = j.items.map((i) => ({ message: i.commit.message.split("\n")[0], date: i.commit.committer.date }));
writeFileSync(join(dirname(fileURLToPath(import.meta.url)), "commits.json"), JSON.stringify({ updated: new Date().toISOString(), recent }, null, 2) + "\n");
console.log("commits.json:", recent.length, "commits");
