import test from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const server = "runtime/z1-ai-server.mjs";
const token = "test-token-with-at-least-32-characters";
const baseEnv = { PATH: process.env.PATH, Z1_MODEL_GATEWAY_TOKEN: token,
  OPENAI_API_KEY: "test-key", Z1_OPENAI_MODELS: "test-model" };

test("deployment rejects missing or invalid configuration before listening", async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "z1-ai-config-"));
  const valid = { ...baseEnv, Z1_MODEL_AUDIT_PATH: path.join(tmp, "audit.jsonl") };
  try {
    for (const changes of [
      { Z1_MODEL_GATEWAY_TOKEN: "" }, { Z1_MODEL_GATEWAY_TOKEN: "short" },
      { OPENAI_API_KEY: "" }, { Z1_OPENAI_MODELS: "" },
      { Z1_OPENAI_MODELS: "../invalid" }, { Z1_MODEL_ROUTING_PROFILES: "{" },
      { Z1_MODEL_AUDIT_PATH: "" }, { Z1_MODEL_AUDIT_PATH: tmp },
      { Z1_API_PORT: "invalid" }
    ]) {
      const result = spawnSync(process.execPath, [server], { env: { ...valid, ...changes }, timeout: 5000 });
      assert.equal(result.status, 1, JSON.stringify(changes));
      assert.match(result.stderr.toString(), /startup failed/);
      assert.ok(!result.stderr.toString().includes(token));
    }
  } finally { await rm(tmp, { recursive: true, force: true }); }
});

test("deployed server enforces the AI HTTP contract and initializes audit", async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "z1-ai-http-"));
  const listener = net.createServer();
  await new Promise(resolve => listener.listen(0, "127.0.0.1", resolve));
  const port = listener.address().port;
  await new Promise(resolve => listener.close(resolve));
  const audit = path.join(tmp, "audit.jsonl");
  const child = spawn(process.execPath, [server], { env: {
    ...baseEnv, Z1_MODEL_AUDIT_PATH: audit, Z1_API_PORT: String(port), Z1_API_HOST: "127.0.0.1"
  }, stdio: "ignore" });
  const base = `http://127.0.0.1:${port}`;
  try {
    let response;
    for (let i = 0; i < 100; i++) {
      try { response = await fetch(`${base}/health`); break; }
      catch { await new Promise(resolve => setTimeout(resolve, 25)); }
    }
    assert.ok(response, "server did not start");
    assert.deepEqual(await response.json(), { status: "online", service: "z1-ai" });
    response = await fetch(`${base}/api/z1/ai/providers`);
    assert.equal(response.status, 401);
    response = await fetch(`${base}/api/z1/ai/providers`, { headers: { authorization: "Bearer " + token } });
    assert.equal(response.status, 200);
    assert.ok((await response.json()).providers.some(p => p.provider === "openai" && p.configured));
    response = await fetch(`${base}/api/z1/ai/disaster-brief`, {
      method: "POST", headers: { authorization: "Bearer " + token, "content-type": "application/json" },
      body: JSON.stringify({ provider: "auto", region: "Berlin", hazard: "flood" })
    });
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: "no_eligible_model" });
    assert.equal(await readFile(audit, "utf8"), "");
    response = await fetch(`${base}/api/z1/status`);
    assert.equal(response.status, 404);
  } finally {
    child.kill();
    await new Promise(resolve => child.once("exit", resolve));
    await rm(tmp, { recursive: true, force: true });
  }
});
