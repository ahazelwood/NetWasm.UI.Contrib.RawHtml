// Checks the coverage of the C# tests (Cobertura XML from coverlet) against coverage.json, and writes a table to
// the GitHub job summary. Fails when a package is below its minimum, so a change can't lower coverage unnoticed.
//
//   node tools/coverage.mjs <dir with coverage.cobertura.xml files>
import { readFileSync, readdirSync, statSync, appendFileSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2];
if (!dir) throw new Error("usage: node tools/coverage.mjs <results dir>");
const minimums = JSON.parse(readFileSync(new URL("../coverage.json", import.meta.url), "utf8")).dotnet;

const files = [];
(function walk(d) {
  for (const name of readdirSync(d)) {
    const path = join(d, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (name === "coverage.cobertura.xml") files.push(path);
  }
})(dir);
if (files.length === 0) throw new Error(`no coverage.cobertura.xml under ${dir}`);

const packages = new Map();
for (const file of files) {
  for (const m of readFileSync(file, "utf8").matchAll(/<package name="([^"]+)" line-rate="([\d.]+)" branch-rate="([\d.]+)"/g)) {
    packages.set(m[1], { lines: Number(m[2]) * 100, branches: Number(m[3]) * 100 });
  }
}

const rows = [];
let failed = false;
for (const [name, min] of Object.entries(minimums)) {
  const got = packages.get(name);
  const ok = got && got.lines >= min.lines && got.branches >= min.branches;
  failed ||= !ok;
  rows.push(`| ${name} | ${got ? got.lines.toFixed(2) : "missing"} % (min ${min.lines}) | ${got ? got.branches.toFixed(2) : "missing"} % (min ${min.branches}) | ${ok ? "ok" : "**below minimum**"} |`);
}

const table = ["| Assembly | Lines | Branches | |", "|---|---|---|---|", ...rows].join("\n");
console.log(table);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### C# coverage\n\n${table}\n`);
if (failed) {
  console.error("Coverage is below the minimum in coverage.json. Add tests for the new code (see AGENTS.md, Coverage).");
  process.exit(1);
}
