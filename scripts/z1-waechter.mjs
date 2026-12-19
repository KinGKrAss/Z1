// Z1-Wächter: prüft, ob Z1 lebt, und meldet Ausfall. 🦁 n ❤️
// Einmal prüfen: node scripts/z1-waechter.mjs --einmal
// Dauerhaft:     node scripts/z1-waechter.mjs
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export async function pruefeGesundheit(url, fetchImpl = fetch) {
  try {
    const antwort = await fetchImpl(url, { signal: AbortSignal.timeout(5000) });
    if (!antwort.ok) return { online: false, grund: `HTTP ${antwort.status}` };
    const daten = await antwort.json().catch(() => ({}));
    return daten.status === "online"
      ? { online: true, grund: "online" }
      : { online: false, grund: `Status: ${daten.status || "unbekannt"}` };
  } catch (error) {
    return { online: false, grund: error?.cause?.code || error.message || "keine Antwort" };
  }
}

export async function alarmMelden(nachricht, { logDatei, ausfuehren = execFile } = {}) {
  const zeile = `${new Date().toISOString()} ${nachricht}\n`;
  if (logDatei) await fs.appendFile(logDatei, zeile).catch(() => {});
  // Handy-Meldung, wenn Termux:API da ist. Fehler sind okay.
  await new Promise((fertig) => {
    ausfuehren("termux-notification", ["--title", "Z1-Wächter", "--content", nachricht], () => fertig());
  });
  return zeile.trim();
}

async function main() {
  const url = process.env.Z1_HEALTH_URL || "http://127.0.0.1:3001/health";
  const logDatei = path.join(os.homedir(), "z1-waechter.log");
  const einmal = process.argv.includes("--einmal");
  let warOnline = true;
  do {
    const { online, grund } = await pruefeGesundheit(url);
    if (online) {
      console.log(`Z1 online. Herz ist Trumpf. 🦁 n ❤️`);
      if (!warOnline) await alarmMelden("Z1 ist wieder online. 🦁 n ❤️", { logDatei });
    } else {
      console.log(`Z1 antwortet nicht: ${grund}`);
      if (warOnline || einmal) await alarmMelden(`Z1-Ausfall: ${grund}`, { logDatei });
      if (einmal) process.exitCode = 1;
    }
    warOnline = online;
    if (!einmal) await new Promise((warten) => setTimeout(warten, 60_000));
  } while (!einmal);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((error) => {
    console.error(`Wächter fehlgeschlagen: ${error.message}`);
    process.exitCode = 1;
  });
}
