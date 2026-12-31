import { readFileSync } from "node:fs";
import path from "node:path";
import { open } from "node:fs/promises";

const souls = new Map([
  ["zoe", new URL("../personas/zoe/SOUL.md", import.meta.url)],
  ["luna", new URL("../personas/luna/SOUL.md", import.meta.url)]
]);

// Nur geprüfte, versionierte Charaktertexte; keine benutzerbestimmten Pfade.
export function readPersonaSoul(characterId) {
  const file = souls.get(characterId);
  return file ? readFileSync(file, "utf8") : null;
}

const allowed = new Set(["Fakten", "Vorlieben", "Verpflichtungen", "Detailakten"]);
const tokens = value => new Set(value.normalize("NFKC").toLocaleLowerCase("de-DE").match(/[\p{L}\p{N}]{3,}/gu) || []);

// Nur eine serverseitig konfigurierte, lokale Datei. Keine Modellübertragung.
export async function searchPrivatePersonaMemory({filePath, nyxFilePath, characterId, query, limit=5}) {
  // Nyx hat eine separate Datei und fällt niemals auf Zoë/Lunas Datei zurück.
  if (characterId === "nyx") {
    if (!nyxFilePath) return [];
    if (filePath && path.resolve(filePath) === path.resolve(nyxFilePath)) throw Error("memory_paths_must_be_distinct");
    filePath = nyxFilePath;
  } else if (!souls.has(characterId) || !filePath) return [];
  if (!path.isAbsolute(filePath)) throw Error("memory_path_not_absolute");
  if (typeof query !== "string" || !Number.isInteger(limit) || limit < 1 || limit > 5) throw Error("invalid_memory_search");
  const file = await open(filePath, "r");
  let raw;
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > 65536 || (stat.mode & 0o077) !== 0) throw Error("memory_file_not_private");
    const buffer = Buffer.alloc(65537);
    const { bytesRead } = await file.read(buffer, 0, buffer.length, 0);
    if (bytesRead > 65536) throw Error("memory_file_too_large");
    raw = buffer.subarray(0,bytesRead).toString("utf8");
  } finally { await file.close(); }
  const terms = tokens(query);
  if (!terms.size) return [];
  let section = "";
  const matches = [];
  for (const [index,line] of raw.split(/\r?\n/).entries()) {
    if (line.startsWith("#")) { section = line.startsWith("## ") ? line.slice(3).trim() : ""; continue; }
    if (!allowed.has(section) || !line.startsWith("- ")) continue;
    const excerpt = line.slice(2,1002);
    const match = tokens(excerpt);
    const score = [...terms].filter(term=>match.has(term)).length;
    if (score) matches.push({id:`private-memory-${index+1}`,title:section,excerpt,sourceReference:(characterId === "nyx" ? "Private Nyx-MEMORY.md" : "Private MEMORY.md")+" · Zeile "+(index+1),score});
  }
  return matches.sort((a,b)=>b.score-a.score).slice(0,limit).map(({score,...item})=>item);
}
