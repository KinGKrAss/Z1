// Test: Autostart-Datei wird geschrieben und ist ausführbar.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { autostartEinrichten } from "../scripts/z1-autostart-einrichten.mjs";

test("Autostart: Start-Datei zeigt auf Z1", async () => {
  const home = await fs.mkdtemp(path.join(os.tmpdir(), "z1-home-"));
  const datei = await autostartEinrichten({ homeDir: home, repoDir: "/home/test/Z1" });
  const inhalt = await fs.readFile(datei, "utf8");
  assert.match(inhalt, /z1-autostart\.sh/);
  const info = await fs.stat(datei);
  assert.ok(info.mode & 0o100);
});
