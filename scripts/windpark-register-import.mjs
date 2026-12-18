// Windparkregister in die Z1-Windpark-Buchhaltung eintragen.
// Ohne doppelte Einträge, vorhandene Buchungen bleiben erhalten. 🦁 n ❤️
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function mergeRegister(store, seed) {
  if (store?.schemaVersion !== 1 || !Array.isArray(store.parks) || !Array.isArray(store.entries)) {
    throw new Error("invalid_store_shape");
  }
  if (!Array.isArray(seed?.parks)) throw new Error("invalid_seed_shape");
  store.auditEvents ??= [];
  const known = new Set(store.parks.map((park) => park.name.trim().toLowerCase()));
  let added = 0;
  for (const park of seed.parks) {
    if (known.has(park.name.trim().toLowerCase())) continue;
    store.parks.push({ ...park });
    store.auditEvents.push({
      id: `register-import-${park.id}`,
      action: "park.created",
      targetType: "park",
      targetId: park.id,
      actor: "windparkregister_import",
      createdAt: new Date().toISOString(),
    });
    known.add(park.name.trim().toLowerCase());
    added += 1;
  }
  return added;
}

async function main() {
  const seedPath = path.resolve(process.env.Z1_WINDPARK_SEED_FILE || path.join(process.cwd(), "data", "windpark-register.seed.json"));
  const storePath = path.resolve(process.env.Z1_WINDPARK_DATA_FILE || path.join(process.cwd(), "data", "windpark-accounting.json"));
  const seed = JSON.parse(await fs.readFile(seedPath, "utf8"));
  let store;
  try {
    store = JSON.parse(await fs.readFile(storePath, "utf8"));
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
    store = { schemaVersion: 1, parks: [], entries: [], auditEvents: [] };
  }
  const added = mergeRegister(store, seed);
  await fs.mkdir(path.dirname(storePath), { recursive: true });
  const temporaryPath = `${storePath}.${process.pid}.tmp`;
  await fs.writeFile(temporaryPath, `${JSON.stringify(store, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
  await fs.rename(temporaryPath, storePath);
  console.log(`Windparkregister eingetragen: ${added} neu, ${store.parks.length} Parks gesamt. Herz ist Trumpf. 🦁 n ❤️`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((error) => {
    console.error(`Import fehlgeschlagen: ${error.message}`);
    process.exitCode = 1;
  });
}
