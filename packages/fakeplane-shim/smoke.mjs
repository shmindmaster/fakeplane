// Checks the fakeplane shim against the faultplane build in this repository (run `npm run build` at the root first).
// Not published: package.json "files" leaves it out.
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, "..", "..");
const dir = mkdtempSync(join(tmpdir(), "fakeplane-shim-"));
mkdirSync(join(dir, "node_modules"));
symlinkSync(repoRoot, join(dir, "node_modules", "faultplane"), "dir");
for (const f of ["package.json", "index.js", "index.d.ts", "bin"]) cpSync(join(here, f), join(dir, "shim", f), { recursive: true });

const run = (args) => execFileSync(process.execPath, [join(dir, "shim", "bin", "fakeplane.js"), ...args], { encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
const version = run(["--version"]).trim();
const help = run(["--help"]);
const api = await import(pathToFileURL(join(dir, "shim", "index.js")).href);
const fail = (m) => {
  console.error(`fakeplane shim smoke failed: ${m}`);
  process.exit(1);
};
if (!/^\d+\.\d+\.\d+/.test(version)) fail(`bad version ${version}`);
if (!help.includes("faultplane run")) fail("help does not come from faultplane");
if (api.VERSION !== version || typeof api.FakeServer !== "function") fail("index.js does not re-export faultplane");
console.log(`fakeplane shim ok: forwards to faultplane ${version}`);
