import { timingSafeEqual, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile, rename, rm } from "node:fs/promises";
import path from "node:path";
import { listGovernedProviders } from "../core/model_policy_gateway.mjs";
import { COUNCIL_33 } from "../core/council_33.mjs";
import { Z1_MODULES_RESPONSE } from "./z1-ibm-offers-api.mjs";

const commands = Object.freeze({
  status: ["status", "systemstatus", "wie geht es z1", "prüfe z1"],
  modules: ["module", "zeige module", "welche module gibt es"],
  council: ["rat der 33", "zeige den rat", "göttinnen"],
  models: ["modelle", "modellstatus", "zeige modelle"],
  help: ["hilfe", "was kannst du", "befehle"],
});
const normalize = text => text.normalize("NFKC").trim().toLocaleLowerCase("de-DE")
  .replace(/^(zoë|zoe)[,:\s]+/u, "").replace(/[?!.,]+$/u, "").replace(/\s+/gu, " ").trim();
const builtin = text => Object.keys(commands).find(key => commands[key].includes(text));
const validAlias = text => typeof text === "string" && text.length <= 100 &&
  /^[\p{L}\p{N}][\p{L}\p{N} .!?,-]{1,79}$/u.test(text.trim());
const respond = (res,json,status,body) => { json(res,status,body); return true; };
const fail = (res,json,status,error) => respond(res,json,status,{error});

export function createAssistantHandler({ filePath = process.env.Z1_ASSISTANT_ALIAS_PATH ||
  path.resolve("data/z1_assistant_aliases.json"), getToken = () => process.env.Z1_ASSISTANT_TOKEN } = {}) {
  let chain = Promise.resolve();
  const serialize = job => {
    const next = chain.then(job);
    chain = next.catch(() => {});
    return next;
  };
  async function load() {
    try {
      const data = JSON.parse(await readFile(filePath,"utf8"));
      if (!Array.isArray(data) || data.length > 100 || data.some(entry =>
        !validAlias(entry?.phrase) || !Object.hasOwn(commands,entry.command) || builtin(entry.phrase))) {
        throw new Error("invalid_alias_store");
      }
      return data;
    } catch (error) {
      if (error.code === "ENOENT") return [];
      throw error;
    }
  }
  async function save(aliases) {
    await mkdir(path.dirname(filePath), {recursive:true,mode:0o700});
    const tmp = filePath + "." + randomUUID() + ".tmp";
    try {
      await writeFile(tmp,JSON.stringify(aliases,null,2),{flag:"wx",mode:0o600});
      await rename(tmp,filePath);
    } finally { await rm(tmp,{force:true}); }
  }
  return async function handleAssistantApi(req,res,url,{json,readJson}) {
    const route = url.pathname;
    if (!["/api/z1/assistant/command","/api/z1/assistant/aliases"].includes(route)) return false;
    res.setHeader("Cache-Control","no-store");
    const key = getToken();
    if (typeof key !== "string" || key.length < 32) return fail(res,json,503,"assistant_not_configured");
    const actual = Buffer.from(req.headers.authorization || "");
    const expected = Buffer.from("Bearer " + key);
    if (actual.length !== expected.length || !timingSafeEqual(actual,expected)) return fail(res,json,401,"unauthorized");
    try {
      if (route.endsWith("/aliases") && req.method === "GET") {
        return respond(res,json,200,{aliases:await serialize(load),commands:Object.keys(commands)});
      }
      if (req.method !== "POST") return fail(res,json,405,"method_not_allowed");
      let body;
      try { body = await readJson(req,8192); } catch { return fail(res,json,400,"invalid_request"); }
      if (!body || typeof body !== "object" || Array.isArray(body)) return fail(res,json,400,"invalid_request");
      if (route.endsWith("/aliases")) {
        if (body.confirmed !== true || !validAlias(body.phrase)) return fail(res,json,400,"confirmation_or_phrase_required");
        const phrase = normalize(body.phrase);
        if (!validAlias(phrase) || builtin(phrase)) return fail(res,json,400,"reserved_phrase");
        if (body.action !== "remove" && (body.action !== "learn" || !Object.hasOwn(commands,body.command))) {
          return fail(res,json,400,"invalid_action_or_command");
        }
        const aliases = await serialize(async () => {
          const entries = (await load()).filter(entry => entry.phrase !== phrase);
          if (body.action === "learn") {
            if (entries.length >= 100) return null;
            entries.push({phrase,command:body.command,updatedAt:new Date().toISOString()});
          }
          await save(entries);
          return entries;
        });
        if (!aliases) return fail(res,json,409,"alias_limit");
        return respond(res,json,200,{aliases,reply:body.action === "learn" ? "Kurzbefehl gespeichert." : "Kurzbefehl entfernt."});
      }
      if (typeof body.text !== "string" || !body.text.trim() || body.text.length > 500) return fail(res,json,400,"invalid_text");
      const phrase = normalize(body.text);
      const aliases = await serialize(load);
      const command = builtin(phrase) || aliases.find(entry=>entry.phrase===phrase)?.command;
      let reply, data;
      switch (command) {
        case "status":
          reply = "Die Z1-API antwortet. Einzelne Anlagen, Konten und Fachmodule wurden nicht live geprüft.";
          data = {service:"z1-api",checkedAt:new Date().toISOString()}; break;
        case "modules":
          data = {modules:Z1_MODULES_RESPONSE.modules};
          reply = "Registrierte Module: " + data.modules.join(", ") + ". Dies ist kein Live-Betriebsnachweis."; break;
        case "council":
          data = {roles:COUNCIL_33.map(({id,name,domain})=>({id,name,domain}))};
          reply = "Im Council sind " + data.roles.length + " Fachrollen registriert. Das belegt keine autonomen KI-Läufe."; break;
        case "models": {
          const providers=listGovernedProviders().map(({provider,configured})=>({provider,configured,liveVerified:false}));
          data={providers};
          reply=providers.map(p=>p.provider+": "+(p.configured?"konfiguriert, nicht live geprüft":"nicht konfiguriert")).join(". "); break;
        }
        case "help":
          reply = "Sag Status, zeige Module, zeige Modelle oder zeige den Rat. Eigene Kurzbefehle kannst du ausdrücklich speichern."; break;
        default:
          reply = "Diesen Befehl kenne ich noch nicht. Sage Hilfe oder lerne einen Kurzbefehl für eine vorhandene Funktion.";
      }
      return respond(res,json,200,{command:command||null,reply,...(data?{data}:{}),mode:"allowlisted_commands"});
    } catch {
      return fail(res,json,503,"assistant_storage_unavailable");
    }
  };
}
export const handleAssistantApi = createAssistantHandler();
