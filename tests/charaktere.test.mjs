// Test: Luna und Zoë haben Avatar und Video in Z1. 🦁 n ❤️
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const wurzel = path.resolve(import.meta.dirname, "..");

test("Charaktere: Luna und Zoë zugeordnet", async () => {
  const daten = JSON.parse(await fs.readFile(path.join(wurzel, "data/charaktere.json"), "utf8"));
  assert.deepEqual(daten.charaktere.map((c) => c.id), ["luna", "zoe"]);
  for (const c of daten.charaktere) {
    assert.match(c.avatar, new RegExp(`assets/charaktere/${c.id}/avatar\\.webp`));
    assert.match(c.video, new RegExp(`assets/charaktere/${c.id}/video\\.mp4`));
  }
});
