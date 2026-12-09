#!/usr/bin/env node
// fakeplane was renamed to faultplane. This command runs the faultplane CLI with the same arguments.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const manifestPath = require.resolve("faultplane/package.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const bin = typeof manifest.bin === "string" ? manifest.bin : manifest.bin.faultplane;
if (!process.env.FAKEPLANE_SHIM_QUIET && process.stderr.isTTY) {
  process.stderr.write("fakeplane is now faultplane. Install it with: npm i faultplane\n");
}
await import(pathToFileURL(join(dirname(manifestPath), bin)).href);
