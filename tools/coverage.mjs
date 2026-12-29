// Checks the coverage of the C# tests (Cobertura XML from coverlet) against coverage.json, and writes a table to
// the GitHub job summary. Fails when a package is below its minimum, so a change can't lower coverage unnoticed.
//
//   node tools/coverage.mjs <dir with coverage.cobertura.xml files>
//
// Several reports can cover the same package (one per test project or run). They are merged line by line: a line is
// covered if any report covered it. For the branches of a line, the best report counts: Cobertura gives a number of
// covered branches, not which ones, so adding reports up could count one branch twice.
import { readFileSync, readdirSync, statSync, appendFileSync, existsSync } from "node:fs";
import { join, isAbsolute } from "node:path";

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

const attr = (tag, name) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];

// package -> file (from src/) -> line number -> { hits, branchesCovered, branches }
const packages = new Map();
for (const report of files) {
  const xml = readFileSync(report, "utf8");
  const sources = [...xml.matchAll(/<source>([^<]*)<\/source>/g)].map(m => m[1]);
  for (const pkg of xml.matchAll(/<package\b([^>]*)>([\s\S]*?)<\/package>/g)) {
    const name = attr(pkg[1], "name");
    if (!packages.has(name)) packages.set(name, new Map());
    const sourceFiles = packages.get(name);
    for (const cls of pkg[2].matchAll(/<class\b([^>]*)>([\s\S]*?)<\/class>/g)) {
      // A filename is relative to one of the report's sources, and reports can have different sources: name the file
      // from src/, so the same file is the same key in each report.
      const filename = attr(cls[1], "filename");
      const full = isAbsolute(filename) ? filename
        : sources.map(s => join(s, filename)).find(p => existsSync(p)) ?? join(sources[0] ?? "", filename);
      const file = full.replace(/\\/g, "/").replace(/^.*?\/src\//, "src/");
      if (!sourceFiles.has(file)) sourceFiles.set(file, new Map());
      const lines = sourceFiles.get(file);
      // A line is listed under its method and again under its class; the map counts it once.
      for (const line of cls[2].matchAll(/<line\b([^>]*?)\/?>/g)) {
        const number = Number(attr(line[1], "number"));
        const entry = lines.get(number) ?? { hits: 0, branchesCovered: 0, branches: 0 };
        entry.hits = Math.max(entry.hits, Number(attr(line[1], "hits")));
        const cond = (attr(line[1], "condition-coverage") ?? "").match(/\((\d+)\/(\d+)\)/);
        if (cond) {
          entry.branchesCovered = Math.max(entry.branchesCovered, Number(cond[1]));
          entry.branches = Math.max(entry.branches, Number(cond[2]));
        }
        lines.set(number, entry);
      }
    }
  }
}

const percent = (covered, total) => total ? (100 * covered) / total : 100;

function totals(sourceFiles) {
  let lines = 0, linesCovered = 0, branches = 0, branchesCovered = 0;
  for (const file of sourceFiles.values()) {
    for (const line of file.values()) {
      lines++;
      if (line.hits > 0) linesCovered++;
      branches += line.branches;
      branchesCovered += line.branchesCovered;
    }
  }
  return { lines: percent(linesCovered, lines), branches: percent(branchesCovered, branches) };
}

const rows = [];
let failed = false;
for (const [name, min] of Object.entries(minimums)) {
  const got = packages.has(name) ? totals(packages.get(name)) : undefined;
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
