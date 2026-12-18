import http from "node:http";
import { timingSafeEqual } from "node:crypto";
import { handleSpeakApi } from "./z1-speak-api.mjs";
import { PEACE_POLICY } from "../core/humanitarian_policy.mjs";
import { handleZ1AiApi } from "./z1-ai-api.mjs";
import { handleZ1GpenApi } from "./z1-gpen-api.mjs";
import { handleZ1AgentApi, startAgentRuntime } from "./z1-agent-api.mjs";
import { spawn } from "node:child_process";
import path from "node:path";
import { gatewayStatus, authorize, sealMessage, openMessage } from "../core/diplomatic_family_gateway.mjs";
import { handleGoBtcPayApi } from "./gobtcpay.mjs";
import { handleZ1GitHubApi } from "./z1-github-api.mjs";
import { handleWindparkAccountingApi } from "./z1-windpark-accounting.mjs";
import { handleIbmOffersApi, Z1_MODULES_RESPONSE } from "./z1-ibm-offers-api.mjs";

const port = Number(process.env.Z1_API_PORT ?? 3001);
const host = process.env.Z1_API_HOST ?? "127.0.0.1";
const documentRoot = path.resolve(process.env.Z1_DOCUMENT_ROOT ?? path.join(process.cwd(), "data", "documents"));

function json(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}
function readJson(req, maxBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let body = "";
    let bytes = 0;
    req.on("data", (chunk) => {
      bytes += chunk.length;
      if (bytes > maxBytes) { req.destroy(); reject(new Error("request body too large")); return; }
      body += chunk.toString();
    });
    req.on("end", () => { try { resolve(body ? JSON.parse(body) : {}); } catch (error) { reject(error); } });
    req.on("error", reject);
  });
}

// Nur wir duerfen steuern: schreibende Tueren brauchen den Admin-Schluessel.
// Lesen bleibt oeffentlich. Ohne gesetzten Schluessel bleibt die Tuer zu.
function requireAdmin(req, res) {
  const token = process.env.Z1_ADMIN_TOKEN;
  if (!token) {
    json(res, 503, { error: "admin_token_not_configured", message: "Z1_ADMIN_TOKEN ist nicht gesetzt. Diese Tür bleibt geschlossen." });
    return false;
  }
  const supplied = Buffer.from(req.headers.authorization ?? "");
  const expected = Buffer.from(`Bearer ${token}`);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    json(res, 401, { error: "unauthorized" });
    return false;
  }
  return true;
}

function coreStatus() {
  return new Promise((resolve) => {
    const child = spawn("python", ["-m", "modules.bootstrap"], { env: { ...process.env, Z1_AUDIT_PATH: process.env.Z1_AUDIT_PATH ?? "data/z1_audit.jsonl" } });
    let output = "";
    child.stdout.on("data", (chunk) => { output += chunk.toString(); });
    child.on("close", () => { try { resolve({ ...JSON.parse(output), runtime: "node + python" }); } catch { resolve({ name: "Z1 Core", status: "unknown", runtime: "node + python" }); } });
    child.on("error", () => resolve({ name: "Z1 Core", status: "offline", runtime: "node + python" }));
  });
}
function resolveDocumentPath(relativePath) {
  const resolved = path.resolve(documentRoot, relativePath);
  if (resolved !== documentRoot && !resolved.startsWith(`${documentRoot}${path.sep}`)) throw new Error("document path outside configured document root");
  return resolved;
}
function validateAssetDocument(relativePath, expectedAssetId) {
  return new Promise((resolve) => {
    let target;
    try { target = resolveDocumentPath(relativePath); } catch (error) { resolve({ validation_status: "INVALID_ASSET_DOCUMENT", error: String(error) }); return; }
    const args = ["-m", "modules.gitta_asset_validation", target];
    if (expectedAssetId) args.push("--expected-asset-id", expectedAssetId);
    const child = spawn("python", args, { env: process.env });
    let output = ""; let errorOutput = "";
    child.stdout.on("data", (chunk) => { output += chunk.toString(); });
    child.stderr.on("data", (chunk) => { errorOutput += chunk.toString(); });
    child.on("close", (code) => { try { resolve({ ...JSON.parse(output), exit_code: code }); } catch { resolve({ validation_status: "EXTRACTION_FAILED", exit_code: code, error: errorOutput || "asset validator returned invalid JSON" }); } });
    child.on("error", (error) => resolve({ validation_status: "EXTRACTION_FAILED", error: String(error) }));
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
  if (handleIbmOffersApi(req, res, url, { json })) return;
  if (await handleGoBtcPayApi(req, res, url, { json, readJson })) return;
  if (await handleSpeakApi(req, res, url, { json, readJson })) return;
  if (await handleZ1AgentApi(req, res, url, { json, readJson })) return;
  if (await handleZ1AiApi(req, res, url, { json, readJson })) return;
  if (await handleZ1GpenApi(req, res, url, { json, readJson })) return;
  if (await handleZ1GitHubApi(req, res, url, { json })) return;
  if (await handleWindparkAccountingApi(req, res, url, { json, readJson })) return;
  if (req.method === "GET" && url.pathname === "/health") return json(res, 200, { status: "online", service: "z1-api", runtime: "node", node: process.version });
  if (req.method === "GET" && url.pathname === "/api/z1/peace-policy") return json(res, 200, PEACE_POLICY);
  if (req.method === "GET" && url.pathname === "/api/z1/status") return json(res, 200, await coreStatus());
  if (req.method === "GET" && url.pathname === "/api/z1/modules") return json(res, 200, Z1_MODULES_RESPONSE);
  if (req.method === "GET" && url.pathname === "/api/z1/diplomatic-family/status") return json(res, 200, gatewayStatus());
  if (req.method === "POST" && url.pathname === "/api/z1/diplomatic-family/seal") {
    if (!requireAdmin(req, res)) return;
    try {
      const body = await readJson(req);
      authorize({ principal: body.principal, recipientId: body.recipientId });
      return json(res, 200, sealMessage({ senderId: body.principal.id, recipientId: body.recipientId, body: body.message, classification: body.classification }));
    } catch (error) {
      console.error("[Z1] diplomatic-family seal failed:", error.message);
      return json(res, 403, { error: "gateway_denied" });
    }
  }
  if (req.method === "POST" && url.pathname === "/api/z1/diplomatic-family/open") {
    if (!requireAdmin(req, res)) return;
    try { const body = await readJson(req); return json(res, 200, { message: openMessage(body.envelope) }); }
    catch (error) {
      console.error("[Z1] diplomatic-family open failed:", error.message);
      return json(res, 400, { error: "invalid_envelope" });
    }
  }
  if (req.method === "POST" && url.pathname === "/api/z1/asset-validation") {
    if (!requireAdmin(req, res)) return;
    try {
      const body = await readJson(req);
      if (typeof body.path !== "string" || !body.path.trim()) return json(res, 400, { error: "path_required" });
      const result = await validateAssetDocument(body.path, typeof body.expectedAssetId === "string" ? body.expectedAssetId : undefined);
      return json(res, result.validation_status === "EXTRACTION_FAILED" ? 422 : 200, result);
    } catch (error) {
      console.error("[Z1] asset validation request failed:", error.message);
      return json(res, 400, { error: "invalid_request" });
    }
  }
  return json(res, 404, { error: "not_found" });
});
server.listen(port, host, () => {
  console.log(`[Z1 API] http://${host}:${port}`);
  void startAgentRuntime().then(enabled => {
    if (enabled) console.log("[Z1] autonomous Council worker enabled");
  }).catch(error => {
    console.error("[Z1] autonomous Council worker failed:", error.message);
    process.exitCode = 1;
  });
});
