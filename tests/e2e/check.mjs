// Pass/fail for the E2E scripts: each check prints ok/FAIL, and the process exits 1 if any failed.
let failed = 0;
export function check(name, ok, detail = "") {
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok || !detail ? "" : "  " + detail}`);
}
// Exits explicitly: a browser process that doesn't shut down cleanly (seen with Playwright on CI) would otherwise keep
// Node running after every check has passed, until the job's timeout cancels it. Exits once stdout is flushed.
export function finish() {
  console.log(failed ? `${failed} check(s) failed` : "all checks passed");
  const code = failed ? 1 : 0;
  process.stdout.write("", () => process.exit(code));
}
// Console errors every run expects: a missing favicon, and the messages the tests provoke on purpose.
export const expectedError = t =>
  /404|Failed to load resource/.test(t) ||
  /Html\.Raw replaces an element's children/.test(t) ||
  /Html\.RawUnsafe was blocked/.test(t) ||
  /nwui-raw/.test(t);
