// tools/coverage.mjs, on small Cobertura reports like coverlet's: several reports of one package are merged line by
// line, and a package below its minimum fails.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../../tools/coverage.mjs", import.meta.url));
const PACKAGE = "NetWasm.UI.Contrib.RawHtml", ANALYZERS = "NetWasm.UI.Contrib.RawHtml.Analyzers";

// lines: [number, hits] or [number, hits, covered branches, branches]. As in coverlet's reports, each line is listed
// under its method and again under its class, and the rates are the report's own.
function pkg(name, filename, lines, [lineRate, branchRate] = [1, 1]) {
  const list = `<lines>${lines.map(([n, hits, covered, all]) => all
    ? `<line number="${n}" hits="${hits}" branch="True" condition-coverage="${100 * covered / all}% (${covered}/${all})"><conditions><condition number="0" type="jump" coverage="${100 * covered / all}%" /></conditions></line>`
    : `<line number="${n}" hits="${hits}" branch="False" />`).join("")}</lines>`;
  return `<package name="${name}" line-rate="${lineRate}" branch-rate="${branchRate}" complexity="1"><classes>` +
    `<class name="C" filename="${filename}" line-rate="${lineRate}" branch-rate="${branchRate}" complexity="1">` +
    `<methods><method name="M" signature="()" line-rate="1" branch-rate="1" complexity="1">${list}</method></methods>${list}</class></classes></package>`;
}
const analyzers = pkg(ANALYZERS, "Analyzers/A.cs", [[1, 1]]);

function run(...reports) {
  const dir = mkdtempSync(join(tmpdir(), "coverage-"));
  try {
    reports.forEach(({ source = "/repo/src/", packages }, i) => {
      mkdirSync(join(dir, String(i)));
      writeFileSync(join(dir, String(i), "coverage.cobertura.xml"),
        `<?xml version="1.0"?>\n<coverage><sources><source>${source}</source></sources><packages>${packages.join("")}</packages></coverage>`);
    });
    const { GITHUB_STEP_SUMMARY, ...env } = process.env;   // not this test's table in CI's job summary
    const r = spawnSync(process.execPath, [script, dir], { encoding: "utf8", env });
    return { status: r.status, row: r.stdout.split("\n").find(l => l.startsWith(`| ${PACKAGE} |`)) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("two reports that each miss lines the other covers add up, in either order", () => {
  const a = { packages: [pkg(PACKAGE, "P/F.cs", [[1, 3], [2, 0], [3, 1, 2, 2], [4, 0, 0, 2]], [0.5, 0.5]), analyzers] };
  const b = { packages: [pkg(PACKAGE, "P/F.cs", [[1, 0], [2, 1], [3, 0, 0, 2], [4, 1, 2, 2]], [0.5, 0.5]), analyzers] };
  for (const reports of [[a, b], [b, a]]) {
    const r = run(...reports);
    assert.match(r.row, /\| 100\.00 % \(min 100\) \| 100\.00 % \(min 100\) \| ok \|/);
    assert.equal(r.status, 0);
  }
  assert.match(run(a).row, /\| 50\.00 % \(min 100\) \| 50\.00 % \(min 100\) \| \*\*below minimum\*\* \|/);
});

test("a line that no report covers stays uncovered, whichever report comes last", () => {
  const partial = { packages: [pkg(PACKAGE, "P/F.cs", [[1, 1], [2, 0]], [0.5, 1]), analyzers] };
  const less = { packages: [pkg(PACKAGE, "P/F.cs", [[1, 0], [2, 0]], [0, 1]), analyzers] };
  for (const reports of [[partial, less], [less, partial]]) {
    const r = run(...reports);
    assert.match(r.row, /\| 50\.00 % /);
    assert.equal(r.status, 1);
  }
});

test("branches: the best report of a line counts, and reports aren't added up", () => {
  const half = { packages: [pkg(PACKAGE, "P/F.cs", [[1, 1, 1, 2]], [1, 0.5]), analyzers] };
  const r = run(half, half);
  assert.match(r.row, /\| 100\.00 % \(min 100\) \| 50\.00 % \(min 100\) \| \*\*below minimum\*\*/);
  assert.equal(r.status, 1);
});

test("the same file is matched when the reports' source folders differ", () => {
  const r = run({ source: "/repo/src/", packages: [pkg(PACKAGE, "P/F.cs", [[1, 1], [2, 0]], [0.5, 1]), analyzers] },
    { source: "/repo/", packages: [pkg(PACKAGE, "src/P/F.cs", [[1, 0], [2, 1]], [0.5, 1]), analyzers] });
  assert.match(r.row, /\| 100\.00 % /);
  assert.equal(r.status, 0);
});

test("a package that is in no report fails", () => {
  const r = run({ packages: [analyzers] });
  assert.match(r.row, /missing/);
  assert.equal(r.status, 1);
});
