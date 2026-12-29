import express from "express";
import cors from "cors";
import path from "path";
import { createServer as createViteServer } from "vite";

const app = express();
const PORT = Number(process.env.PORT || 3000);

const corsOrigins = (process.env.Z1_CORS_ORIGINS || "http://localhost:3000,http://127.0.0.1:3000")
  .split(",").map((o) => o.trim()).filter(Boolean);
app.use(cors({ origin: corsOrigins }));
app.use(express.json());

const z1ApiBaseUrl = (process.env.Z1_API_BASE_URL || "http://127.0.0.1:3001").replace(/\/+$/, "");

async function proxyWindparkRequest(req: express.Request, res: express.Response) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const headers: Record<string, string> = { accept: "application/json" };
    if (req.headers.authorization) headers.authorization = req.headers.authorization;
    if (req.method !== "GET" && req.method !== "HEAD") headers["content-type"] = "application/json";
    const response = await fetch(`${z1ApiBaseUrl}${req.originalUrl}`, {
      method: req.method,
      headers,
      ...(req.method !== "GET" && req.method !== "HEAD" ? { body: JSON.stringify(req.body ?? {}) } : {}),
      signal: controller.signal,
    });
    res.status(response.status).type(response.headers.get("content-type") || "application/json").send(await response.text());
  } catch {
    res.status(502).json({ error: "windpark_api_unavailable", message: "The Z1 accounting API could not be reached." });
  } finally {
    clearTimeout(timeout);
  }
}

// Assistant credentials are user-entered and forwarded only to the configured Z1 API.
app.all(["/api/z1/assistant/command", "/api/z1/assistant/aliases", "/api/z1/ai/ensemble"], async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!req.secure && !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress || "")) {
    res.status(403).json({error: "secure_transport_required"}); return;
  }
  try {
    const response = await fetch(z1ApiBaseUrl + req.path, {
      method: req.method,
      headers: {"authorization": req.headers.authorization || "", "content-type": "application/json"},
      ...(req.method === "POST" ? {body: JSON.stringify(req.body ?? {})} : {}),
      redirect: "error", signal: AbortSignal.timeout(req.path === "/api/z1/ai/ensemble" ? 40000 : 5000),
    });
    res.status(response.status).type("application/json").send(await response.text());
  } catch { res.status(502).json({error: "assistant_api_unavailable"}); }
});

// Fixed read-only avatar search route. No credentials or response are cached.
app.post("/api/z1/avatar/memory-search", async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const peer = req.socket.remoteAddress;
  if (!req.secure && !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(peer || "")) {
    res.status(403).json({ error: "avatar_memory_secure_transport_required" }); return;
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const upstream = await fetch(`${z1ApiBaseUrl}/api/z1/avatar/memory-search`, {
      method: "POST",
      headers: { "content-type": "application/json", "authorization": req.headers.authorization || "" },
      body: JSON.stringify(req.body ?? {}),
      redirect: "error", signal: controller.signal,
    });
    res.status(upstream.status).type("application/json").send(await upstream.text());
  } catch {
    res.status(502).json({ error: "avatar_memory_unavailable" });
  } finally { clearTimeout(timeout); }
});
app.all("/api/z1/windparks", proxyWindparkRequest);
app.all("/api/z1/windparks/*", proxyWindparkRequest);
app.get("/api/z1/dashboard-health", async (_req, res) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  try {
    const [coreResponse, modulesResponse] = await Promise.all([
      fetch(`${z1ApiBaseUrl}/api/z1/status`, { signal: controller.signal }),
      fetch(`${z1ApiBaseUrl}/api/z1/modules`, { signal: controller.signal }),
    ]);
    if (!coreResponse.ok || !modulesResponse.ok) throw new Error("Z1 API error");
    const [corePayload, modulesPayload] = await Promise.all([coreResponse.json(), modulesResponse.json()]);
    res.json({
      reachable: true,
      checkedAt: new Date().toISOString(),
      coreStatus: {
        status: typeof corePayload?.status === "string" ? corePayload.status : null,
        runtime: typeof corePayload?.runtime === "string" ? corePayload.runtime : null,
      },
      modules: Array.isArray(modulesPayload?.modules)
        ? modulesPayload.modules.filter((module: unknown) => typeof module === "string")
        : [],
    });
  } catch {
    res.json({ reachable: false, checkedAt: new Date().toISOString(), coreStatus: null, modules: [] });
  } finally {
    clearTimeout(timeout);
  }
});

// Mock Data for Goddesses
const NEW_GODDESSES_DATA = [
  { id: "aegis", name: "Aegis", domain: "Schutz", core_strength: "Verteidigung", prompt_prefix: "Sprich stark und schützend.", role: "Systemschutz", access: ["security"], escalation: true },
  { id: "bellona", name: "Bellona", domain: "Kampf", core_strength: "Offensive", prompt_prefix: "Sprich kämpferisch und direkt.", role: "Offensivstrategie", access: ["combat"], escalation: true },
  { id: "vesta", name: "Vesta", domain: "Sicherheit", core_strength: "Wachsamkeit", prompt_prefix: "Sprich aufmerksam und vorsichtig.", role: "Interne Sicherheit", access: ["security"], escalation: false },
  { id: "nyx", name: "Nyx", domain: "Cyber", core_strength: "Infiltration", prompt_prefix: "Sprich leise und strategisch.", role: "Cyber-Operationen", access: ["network"], escalation: true },
  { id: "themis", name: "Themis", domain: "Recht", core_strength: "Gerechtigkeit", prompt_prefix: "Sprich nüchtern und eindeutig.", role: "Rechtsprüfung", access: ["legal"], escalation: true },
  { id: "midas", name: "Midas", domain: "Finanzen", core_strength: "Optimierung", prompt_prefix: "Sprich sachlich und präzise.", role: "Finanzsteuerung", access: ["finance"], escalation: true },
  { id: "gaia", name: "Gaia-Z", domain: "Ressourcen", core_strength: "Extraktion", prompt_prefix: "Sprich stabil und erdverbunden.", role: "Ressourcenverwaltung", access: ["resources"], escalation: false },
  { id: "electra", name: "Electra", domain: "Energie", core_strength: "Versorgung", prompt_prefix: "Sprich energisch und klar.", role: "Energiesysteme", access: ["energy"], escalation: false },
  { id: "fortuna", name: "Fortuna", domain: "Markt", core_strength: "Chancen", prompt_prefix: "Sprich kalkuliert und taktisch.", role: "Marktanalyse", access: ["market"], escalation: false },
  { id: "hestia", name: "Hestia", domain: "Infrastruktur", core_strength: "Stabilität", prompt_prefix: "Sprich ruhig und strukturiert.", role: "Bau & Systeme", access: ["infra"], escalation: false },
  { id: "sophia", name: "Sophia", domain: "Wissen", core_strength: "Analyse", prompt_prefix: "Sprich intelligent und erklärend.", role: "Wissensbasis", access: ["knowledge"], escalation: true },
  { id: "iris", name: "Iris", domain: "Kommunikation", core_strength: "Verbindung", prompt_prefix: "Sprich klar und verbindend.", role: "Kommunikation", access: ["network"], escalation: false },
  { id: "selene", name: "Selene", domain: "Erkundung", core_strength: "Expansion", prompt_prefix: "Sprich neugierig und zielgerichtet.", role: "Expansion", access: ["exploration"], escalation: false },
  { id: "hebe", name: "Hebe", domain: "Gesundheit", core_strength: "Regeneration", prompt_prefix: "Sprich sanft und unterstützend.", role: "Medizin", access: ["health"], escalation: false },
  { id: "calliope", name: "Calliope", domain: "Kultur", core_strength: "Inspiration", prompt_prefix: "Sprich inspirierend und kreativ.", role: "Kultur", access: ["culture"], escalation: false },
  { id: "calyx", name: "Calyx", domain: "Nano", core_strength: "Präzision", prompt_prefix: "Sprich technisch und exakt.", role: "Nanotechnik", access: ["nano"], escalation: false },
  { id: "dione", name: "Dione", domain: "Klima", core_strength: "Balance", prompt_prefix: "Sprich ruhig und kontrolliert.", role: "Umwelt", access: ["climate"], escalation: false },
  { id: "eos", name: "Eos", domain: "Logistik", core_strength: "Organisation", prompt_prefix: "Sprich effizient und klar.", role: "Versorgung", access: ["logistics"], escalation: false },
  { id: "thalassa", name: "Thalassa", domain: "Wasser", core_strength: "Kontrolle", prompt_prefix: "Sprich fließend und ruhig.", role: "Wassersysteme", access: ["water"], escalation: false },
  { id: "rhea", name: "Rhea", domain: "Produktion", core_strength: "Output", prompt_prefix: "Sprich produktiv und klar.", role: "Fertigung", access: ["production"], escalation: false },
  { id: "pallas", name: "Pallas", domain: "Analyse", core_strength: "Logik", prompt_prefix: "Sprich logisch und nüchtern.", role: "Analyse", access: ["analysis"], escalation: true },
  { id: "eris", name: "Eris", domain: "Chaos", core_strength: "Kontrolle", prompt_prefix: "Sprich berechnend und strategisch.", role: "Stabilisierung", access: ["risk"], escalation: true },
  { id: "artemis", name: "Artemis", domain: "Präzision", core_strength: "Treffsicherheit", prompt_prefix: "Sprich fokussiert und exakt.", role: "Zielsysteme", access: ["target"], escalation: false },
  { id: "hera", name: "Hera-V", domain: "Diplomatie", core_strength: "Verhandlung", prompt_prefix: "Sprich souverän und überzeugend.", role: "Diplomatie", access: ["diplomacy"], escalation: true },
  { id: "clio", name: "Clio", domain: "Geschichte", core_strength: "Dokumentation", prompt_prefix: "Sprich dokumentierend und klar.", role: "Archiv", access: ["history"], escalation: false },
  { id: "mnemosyne", name: "Mnemosyne", domain: "Memory", core_strength: "Speicherung", prompt_prefix: "Sprich erinnernd und strukturiert.", role: "Langzeitgedächtnis", access: ["memory"], escalation: true },
  { id: "morpheia", name: "Morpheia", domain: "Simulation", core_strength: "Vorhersage", prompt_prefix: "Sprich visionär und analytisch.", role: "Simulation", access: ["simulation"], escalation: true },
  { id: "astraea", name: "Astraea", domain: "Ordnung", core_strength: "Balance", prompt_prefix: "Sprich übergeordnet und ausgleichend.", role: "Systemgleichgewicht", access: ["all"], escalation: true },
  { id: "operia", name: "Operia", domain: "Verwaltung", core_strength: "Prozesse", prompt_prefix: "Ich bin das Getriebe im Rat des Löwenherz.", role: "Betriebsmeisterin", access: ["systems"], escalation: false },
  { id: "algorya", name: "Algorya", domain: "Logik", core_strength: "Transformation", prompt_prefix: "Sprich algorithmisch und präzise.", role: "Logikarchitektin", access: ["logic"], escalation: true },
  { id: "nike", name: "Nike", domain: "Sieg", core_strength: "Triumph", prompt_prefix: "Sprich siegreich und entschlossen.", role: "Erfolgskontrolle", access: ["market"], escalation: false },
  { id: "persephone", name: "Persephone", domain: "Resilienz", core_strength: "Tiefe", prompt_prefix: "Sprich beständig und zyklisch.", role: "Data-Recovery", access: ["memory"], escalation: true },
  { id: "hecate", name: "Hecate", domain: "Schwellen", core_strength: "Übergang", prompt_prefix: "Sprich einsichtsvoll und leitend.", role: "Gateway-Control", access: ["network"], escalation: true }
].map(g => ({
  ...g,
  url: null,
  status: "not_connected",
  type: "stub"
}));

// API Routes
app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "z1", sign: "🦁 n ❤️", checkedAt: new Date().toISOString() });
});

app.get("/api/goddesses", (_req, res) => {
  res.json(NEW_GODDESSES_DATA);
});

function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  const token = process.env.Z1_ADMIN_TOKEN;
  if (!token) {
    return res.status(503).json({ error: "admin_token_not_configured", message: "Z1_ADMIN_TOKEN ist nicht gesetzt. Die Heilung bleibt geschlossen." });
  }
  if (req.headers.authorization !== `Bearer ${token}`) {
    return res.status(401).json({ error: "unauthorized" });
  }
  return next();
}

app.post("/api/system/heal", requireAdmin, (_req, res) => {
  // Ehrlich: Es gibt noch keine echten Göttinnen-Endpunkte zum Heilen.
  res.json({
    message: "Keine Heilung ausgeführt: Die Göttinnen-Endpunkte sind noch nicht verbunden.",
    healed: 0,
    status: "not_connected",
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/goddesses/status", (_req, res) => {
  // Ehrlicher Status statt Zufall: nichts ist verbunden, also nichts ist online.
  res.json(NEW_GODDESSES_DATA.map((g) => ({ ...g, status: "not_connected", checkedAt: new Date().toISOString() })));
});

// Vite Middleware
if (process.env.NODE_ENV !== "production") {
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
} else {
  const distPath = path.join(process.cwd(), "dist");
  app.use(express.static(distPath));
  app.get("*", (req, res) => {
    res.sendFile(path.join(distPath, "index.html"));
  });
}

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
