// Test: Wächter erkennt online und Ausfall.
import assert from "node:assert/strict";
import test from "node:test";
import { pruefeGesundheit } from "../scripts/z1-waechter.mjs";

test("Wächter: online wird erkannt", async () => {
  const antwort = await pruefeGesundheit("http://x/health", async () => ({
    ok: true,
    json: async () => ({ status: "online" }),
  }));
  assert.equal(antwort.online, true);
});

test("Wächter: Ausfall wird erkannt", async () => {
  const antwort = await pruefeGesundheit("http://x/health", async () => {
    throw new Error("ECONNREFUSED");
  });
  assert.equal(antwort.online, false);
});
