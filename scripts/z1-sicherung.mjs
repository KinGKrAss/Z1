// Z1-Sicherung: Daten kopieren, Schlüssel nie mitkopieren. 🦁 n ❤️
// Befehl: node scripts/z1-sicherung.mjs
// Prüfen: node scripts/z1-sicherung.mjs --pruefen <Sicherungs-Ordner>
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dateiMuster = [/\.json$/, /\.jsonl$/, /\.db$/, /\.sqlite3?$/];
const verboten = /(^|\/)\.env($|\.)|z1-env|secret|token|password/i;

async function dateienSammeln(ordner, basis = ordner) {
  let eintraege;
  try {
    eintraege = await fs.readdir(ordner, { withFileTypes: true });
  } catch (error) {
    if (error?.code === "ENOENT") return [];
    throw error;
  }
  const gefunden = [];
  for (const eintrag of eintraege) {
    const voll = path.join(ordner, eintrag.name);
    const relativ = path.relative(basis, voll);
    if (verboten.test(relativ)) continue;
    if (eintrag.isDirectory()) gefunden.push(...await dateienSammeln(voll, basis));
    else if (dateiMuster.some((muster) => muster.test(eintrag.name))) gefunden.push(relativ);
  }
  return gefunden.sort();
}

function pruefsumme(inhalt) {
  return createHash("sha256").update(inhalt).digest("hex");
}

export async function sicherungErstellen({ quelleDir, zielDir, jetzt = new Date() }) {
  const datenDir = path.join(quelleDir, "data");
  const dateien = await dateienSammeln(datenDir);
  const stempel = jetzt.toISOString().replace(/[:.]/g, "-");
  const sicherungsDir = path.join(zielDir, `z1-sicherung-${stempel}`);
  await fs.mkdir(sicherungsDir, { recursive: true, mode: 0o700 });
  const manifest = { erstelltAm: jetzt.toISOString(), dateien: [] };
  for (const relativ of dateien) {
    const inhalt = await fs.readFile(path.join(datenDir, relativ));
    const ziel = path.join(sicherungsDir, "data", relativ);
    await fs.mkdir(path.dirname(ziel), { recursive: true, mode: 0o700 });
    await fs.writeFile(ziel, inhalt, { mode: 0o600 });
    manifest.dateien.push({ pfad: `data/${relativ}`, groesse: inhalt.length, sha256: pruefsumme(inhalt) });
  }
  await fs.writeFile(path.join(sicherungsDir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600 });
  return { sicherungsDir, anzahl: manifest.dateien.length };
}

export async function sicherungPruefen(sicherungsDir) {
  const manifest = JSON.parse(await fs.readFile(path.join(sicherungsDir, "manifest.json"), "utf8"));
  for (const datei of manifest.dateien) {
    const inhalt = await fs.readFile(path.join(sicherungsDir, datei.pfad));
    if (inhalt.length !== datei.groesse || pruefsumme(inhalt) !== datei.sha256) {
      throw new Error(`Sicherung beschädigt: ${datei.pfad}`);
    }
  }
  return manifest.dateien.length;
}

export async function alteSicherungenAufraeumen(zielDir, behalten = 14) {
  let namen;
  try {
    namen = await fs.readdir(zielDir);
  } catch (error) {
    if (error?.code === "ENOENT") return 0;
    throw error;
  }
  const sicherungen = namen.filter((name) => name.startsWith("z1-sicherung-")).sort();
  const alte = sicherungen.slice(0, Math.max(0, sicherungen.length - behalten));
  for (const name of alte) await fs.rm(path.join(zielDir, name), { recursive: true, force: true });
  return alte.length;
}

async function main() {
  const zielDir = path.resolve(process.env.Z1_BACKUP_DIR || path.join(os.homedir(), "z1-sicherungen"));
  if (process.argv[2] === "--pruefen") {
    const anzahl = await sicherungPruefen(path.resolve(process.argv[3]));
    console.log(`Sicherung geprüft: ${anzahl} Dateien in Ordnung. Herz ist Trumpf. 🦁 n ❤️`);
    return;
  }
  const { sicherungsDir, anzahl } = await sicherungErstellen({ quelleDir: process.cwd(), zielDir });
  const geprueft = await sicherungPruefen(sicherungsDir);
  await alteSicherungenAufraeumen(zielDir);
  console.log(`Sicherung fertig: ${anzahl} Dateien, ${geprueft} geprüft.`);
  console.log(`Ort: ${sicherungsDir}`);
  console.log("Schlüssel wurden nicht mitkopiert. Herz ist Trumpf. 🦁 n ❤️");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((error) => {
    console.error(`Sicherung fehlgeschlagen: ${error.message}`);
    process.exitCode = 1;
  });
}
