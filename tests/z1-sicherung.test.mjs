// Test: Sicherung kopiert Daten, keine Schlüssel, Prüfung findet Schäden.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { sicherungErstellen, sicherungPruefen } from "../scripts/z1-sicherung.mjs";

test("Sicherung: Daten ja, Schlüssel nein, Prüfung grün", async () => {
  const quelle = await fs.mkdtemp(path.join(os.tmpdir(), "z1-quelle-"));
  const ziel = await fs.mkdtemp(path.join(os.tmpdir(), "z1-ziel-"));
  await fs.mkdir(path.join(quelle, "data"), { recursive: true });
  await fs.writeFile(path.join(quelle, "data", "windpark-accounting.json"), '{"parks":17}\n');
  await fs.writeFile(path.join(quelle, "data", ".env"), "GEHEIM=1\n");
  const { sicherungsDir, anzahl } = await sicherungErstellen({ quelleDir: quelle, zielDir: ziel });
  assert.equal(anzahl, 1);
  assert.equal(await sicherungPruefen(sicherungsDir), 1);
  await assert.rejects(fs.readFile(path.join(sicherungsDir, "data", ".env")));
});

test("Prüfung: beschädigte Datei wird gefunden", async () => {
  const quelle = await fs.mkdtemp(path.join(os.tmpdir(), "z1-quelle-"));
  const ziel = await fs.mkdtemp(path.join(os.tmpdir(), "z1-ziel-"));
  await fs.mkdir(path.join(quelle, "data"), { recursive: true });
  await fs.writeFile(path.join(quelle, "data", "daten.json"), '{"a":1}\n');
  const { sicherungsDir } = await sicherungErstellen({ quelleDir: quelle, zielDir: ziel });
  await fs.writeFile(path.join(sicherungsDir, "data", "daten.json"), '{"a":2}\n');
  await assert.rejects(sicherungPruefen(sicherungsDir), /beschädigt/);
});
