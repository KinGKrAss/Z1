// Test: Windparkregister hat 17 Namen und der Import macht keine Doppelten.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { mergeRegister } from "../scripts/windpark-register-import.mjs";

const seedPath = path.join(process.cwd(), "data", "windpark-register.seed.json");

test("Register: 17 Parks, eindeutige Namen, Eigentum unverifiziert", async () => {
  const seed = JSON.parse(await fs.readFile(seedPath, "utf8"));
  assert.equal(seed.parks.length, 17);
  assert.equal(seed.vorgesehenerGesamtbestand, 20);
  assert.equal(seed.fehlendeNamen, 3);
  assert.equal(new Set(seed.parks.map((park) => park.name)).size, 17);
  assert.ok(seed.parks.every((park) => park.ownershipStatus === "user_reported_unverified"));
});

test("Import: trägt ein, behält Buchungen, keine Doppelten beim zweiten Lauf", async () => {
  const seed = JSON.parse(await fs.readFile(seedPath, "utf8"));
  const store = { schemaVersion: 1, parks: [], entries: [{ id: "buchung-1" }], auditEvents: [] };
  assert.equal(mergeRegister(store, seed), 17);
  assert.equal(mergeRegister(store, seed), 0);
  assert.equal(store.parks.length, 17);
  assert.equal(store.entries.length, 1);
});
