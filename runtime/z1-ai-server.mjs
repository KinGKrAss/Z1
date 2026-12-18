import http from "node:http";
import { mkdir, open } from "node:fs/promises";
import path from "node:path";
import { handleZ1AiApi } from "./z1-ai-api.mjs";
import { buildGovernedProviderRequest, listGovernedProviders } from "../core/model_policy_gateway.mjs";
import { selectGovernedModel } from "../core/model_router.mjs";

async function start() {
  const token = process.env.Z1_MODEL_GATEWAY_TOKEN || "";
  if (token.trim() !== token || token.length < 32 || /\s/.test(token)) {
    throw new Error("Z1_MODEL_GATEWAY_TOKEN must be at least 32 non-whitespace characters");
  }
  const providers = listGovernedProviders();
  if (!providers.some(provider => provider.configured)) {
    throw new Error("Configure at least one provider credential and model allowlist");
  }
  for (const { provider, models } of providers) {
    for (const model of models) {
      try { buildGovernedProviderRequest({ provider, model, content: "configuration check" }); }
      catch { throw new Error(`Invalid credential or model allowlist for ${provider}`); }
    }
  }
  try { selectGovernedModel("disaster_response"); }
  catch (error) {
    if (error.code !== "no_eligible_model") throw new Error("Invalid Z1_MODEL_ROUTING_PROFILES");
  }
  const auditPath = process.env.Z1_MODEL_AUDIT_PATH;
  if (!auditPath || !path.isAbsolute(auditPath)) throw new Error("Z1_MODEL_AUDIT_PATH must be an absolute path");
  await mkdir(path.dirname(auditPath), { recursive: true, mode: 0o700 });
  const audit = await open(auditPath, "a", 0o600);
  await audit.close();
  const port = Number(process.env.Z1_API_PORT || 8080);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid Z1_API_PORT");

  const json = (res, status, body) => {
    res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(body));
  };
  const readJson = async (req, limit = 1024 * 1024) => {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > limit) throw new Error("request body too large");
      chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
  };
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      if (req.method === "GET" && url.pathname === "/health") {
        return json(res, 200, { status: "online", service: "z1-ai" });
      }
      if (await handleZ1AiApi(req, res, url, { json, readJson })) return;
      json(res, 404, { error: "not_found" });
    } catch {
      if (!res.headersSent) json(res, 400, { error: "invalid_request" });
      else res.destroy();
    }
  });
  server.listen(port, process.env.Z1_API_HOST || "0.0.0.0");
}

start().catch(error => {
  console.error(`Z1 AI startup failed: ${error.message}`);
  process.exitCode = 1;
});
