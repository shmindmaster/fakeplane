// faultplane was previously published as fakeplane. These tests pin the old names as working aliases.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { agentEnv } from "../src/agent.js";
import { createWorld } from "../src/backends/index.js";
import { runScenarios } from "../src/runner.js";
import { CONFIG_NAMES, loadConfig, loadScenarios } from "../src/scenario.js";
import { CONTROL_PREFIXES, FakeServer } from "../src/server.js";
import { parseTrace } from "../src/trace.js";

const root = join(import.meta.dirname, "..");
const tmp = (prefix: string) => mkdtempSync(join(tmpdir(), `faultplane-compat-${prefix}-`));

let server: FakeServer | undefined;
afterEach(async () => {
  await server?.stop();
  server = undefined;
});

describe("faultplane names with fakeplane aliases", () => {
  it("sets every FAULTPLANE_* variable and the matching FAKEPLANE_* alias", () => {
    const urls = { base: "http://h", mcp: "http://h/mcp", zendesk: "http://h/z", slack: "http://h/s", linear: "http://h/l", generic: "http://h/g" } as any;
    const env = agentEnv(urls, "s1");
    for (const name of ["URL", "MCP_URL", "ZENDESK_URL", "SLACK_URL", "LINEAR_URL", "GENERIC_URL", "SCENARIO"]) {
      expect(env[`FAULTPLANE_${name}`]).toBeTruthy();
      expect(env[`FAKEPLANE_${name}`]).toBe(env[`FAULTPLANE_${name}`]);
    }
  });

  it("serves the control API at /_faultplane and /_fakeplane", async () => {
    expect(CONTROL_PREFIXES).toEqual(["/_faultplane", "/_fakeplane"]);
    server = new FakeServer(createWorld({ seed: { zendesk: {} } }));
    const u = await server.start();
    for (const prefix of CONTROL_PREFIXES) {
      const res = await fetch(`${u.base}${prefix}/health`);
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ ok: true });
    }
    expect(await (await fetch(`${u.base}/`)).json()).toMatchObject({ name: "faultplane" });
  });

  it("returns faultplane_error with legacy_code fakeplane_error on an internal error", async () => {
    server = new FakeServer(createWorld({ seed: { zendesk: {} } }));
    const u = await server.start();
    server.world.dispatch = (() => {
      throw new Error("boom");
    }) as any;
    const res = await fetch(`${u.zendesk}/api/v2/tickets`);
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({ error: { code: "faultplane_error", legacy_code: "fakeplane_error", message: "boom" } });
  });

  it("loads faultplane.config.* first and still loads fakeplane.config.*", () => {
    expect(CONFIG_NAMES.slice(0, 3)).toEqual(["faultplane.config.yaml", "faultplane.config.yml", "faultplane.config.json"]);
    const legacy = tmp("legacy");
    writeFileSync(join(legacy, "fakeplane.config.yaml"), "agent:\n  command: legacy-agent\n");
    expect(loadConfig(undefined, legacy)?.agent).toMatchObject({ command: "legacy-agent" });
    const both = tmp("both");
    writeFileSync(join(both, "fakeplane.config.yaml"), "agent:\n  command: legacy-agent\n");
    writeFileSync(join(both, "faultplane.config.yaml"), "agent:\n  command: new-agent\n");
    expect(loadConfig(undefined, both)?.agent).toMatchObject({ command: "new-agent" });
  });

  it("labels native traces faultplane and keeps a declared fakeplane label", () => {
    const events = [{ type: "user", text: "hi" }];
    expect(parseTrace({ events }).format).toBe("faultplane");
    expect(parseTrace({ format: "fakeplane", events }).format).toBe("fakeplane");
  });

  it("sends both payload fields, both env names and both delivery headers to agents", async () => {
    const dir = tmp("agent");
    const file = join(dir, "s.yaml");
    writeFileSync(file, `turns: ["hi"]\nassert: [{ calls: "*", max: 0 }]\n`);
    const out = join(dir, "seen.json");
    const script = join(dir, "agent.mjs");
    writeFileSync(
      script,
      [
        `import { writeFileSync } from "node:fs";`,
        `let input = "";`,
        `process.stdin.on("data", (c) => (input += c));`,
        `process.stdin.on("end", () => {`,
        `  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith("FAULTPLANE_") || k.startsWith("FAKEPLANE_")));`,
        `  writeFileSync(${JSON.stringify(out)}, JSON.stringify({ p: JSON.parse(input), env }));`,
        `  process.stdout.write("ok");`,
        `});`,
      ].join("\n"),
    );
    const report = await runScenarios(loadScenarios([file]), { agent: { command: `"${process.execPath}" "${script}"` } });
    expect(report.faultplane).toBe(report.fakeplane);
    const seen = JSON.parse(readFileSync(out, "utf8"));
    expect(seen.p.faultplane).toBeTruthy();
    expect(seen.p.fakeplane).toBe(seen.p.faultplane);
    for (const name of ["URL", "MCP_URL", "SCENARIO", "TURN_INDEX", "DELIVERY_ID"]) {
      expect(seen.env[`FAULTPLANE_${name}`]).toBeTruthy();
      expect(seen.env[`FAKEPLANE_${name}`]).toBe(seen.env[`FAULTPLANE_${name}`]);
    }

    const headers: Record<string, string | string[] | undefined>[] = [];
    const agent = createServer((req, res) => {
      headers.push(req.headers);
      req.resume();
      req.on("end", () => res.end("ok"));
    });
    await new Promise<void>((r) => agent.listen(0, "127.0.0.1", () => r()));
    const port = (agent.address() as any).port;
    await runScenarios(loadScenarios([file]), { agent: { url: `http://127.0.0.1:${port}/` } });
    agent.close();
    expect(headers[0]["x-faultplane-delivery-id"]).toBeTruthy();
    expect(headers[0]["x-fakeplane-delivery-id"]).toBe(headers[0]["x-faultplane-delivery-id"]);
  });

  it("ships faultplane and fakeplane commands, and `report` reads FAKEPLANE_URL", async () => {
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
    expect(pkg.name).toBe("faultplane");
    expect(pkg.bin).toEqual({ faultplane: "dist/cli.js", fakeplane: "dist/cli.js" });

    server = new FakeServer(createWorld({ seed: { zendesk: {} } }));
    const u = await server.start();
    for (const name of ["FAULTPLANE_URL", "FAKEPLANE_URL"]) {
      const env: NodeJS.ProcessEnv = { ...process.env, NO_COLOR: "1" };
      delete env.FORCE_COLOR;
      delete env.FAULTPLANE_URL;
      delete env.FAKEPLANE_URL;
      env[name] = u.base;
      const child = spawn(process.execPath, [join(root, "dist", "cli.js"), "report", "--json"], { env });
      let stdout = "";
      child.stdout.on("data", (c) => (stdout += c));
      const code = await new Promise<number | null>((r) => child.on("close", r));
      expect(code).toBe(0);
      expect(JSON.parse(stdout)).toHaveProperty("calls");
    }
  });
});
