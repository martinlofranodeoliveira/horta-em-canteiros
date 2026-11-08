import { readFileSync, existsSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
const status = readFileSync("/proc/self/status", "utf8");
assert.equal(BigInt("0x" + status.match(/^CapEff:\s*(\w+)/m)[1]), 0n);
assert.equal(status.match(/^NoNewPrivs:\s*(\d+)/m)[1], "1");
assert.equal(existsSync("/home/martin"), false);
console.log(
  JSON.stringify({
    sandbox: { cap_eff: 0, no_new_privs: 1, real_home_visible: false },
  }),
);
function run(args) {
  const r = spawnSync(process.execPath, args, {
    encoding: "utf8",
    timeout: 150000,
    maxBuffer: 8 * 1024 * 1024,
  });
  process.stdout.write(r.stdout ?? "");
  process.stderr.write(r.stderr ?? "");
  if (r.error) throw r.error;
  assert.equal(r.status, 0, "Child check failed");
  return r.stdout;
}
const tests = readdirSync("tests")
  .filter((n) => /\.test\.js$/.test(n))
  .sort();
assert.ok(tests.length >= 2, "Engine and interface suites required");
const tap = run([
  "--test",
  "--test-concurrency=1",
  "--test-reporter=tap",
  ...tests.map((n) => "tests/" + n),
]);
const summary = (key) =>
  Number(tap.match(new RegExp("^# " + key + " (\\d+)$", "m"))?.[1]);
const count = summary("tests");
assert.ok(Number.isSafeInteger(count) && count > 0);
for (const key of ["fail", "cancelled", "skipped", "todo"])
  assert.equal(summary(key), 0, "Unexpected " + key);
assert.equal(summary("pass"), count);
console.log(
  "HORTA_PUBLIC_TESTS=" +
    JSON.stringify({
      node_records: count,
      pass: count,
      fail: 0,
      skipped: 0,
      includes_parent_groups: true,
    }),
);
run(["scripts/build.mjs", "--output", "/output/site"]);
for (const n of ["LICENSE", "THIRD_PARTY_NOTICES.md"])
  assert.deepEqual(readFileSync("/output/site/" + n), readFileSync(n));
const html = readFileSync("/output/site/index.html", "utf8");
assert.ok(html.includes("seeda43a1f6c"));
for (const n of ["src/main.js", "src/styles.css", "favicon.svg"])
  assert.ok(html.includes("./" + n) && existsSync("/output/site/" + n));
console.log("Static build, public tests and offline source isolation passed.");
