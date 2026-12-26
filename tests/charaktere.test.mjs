import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import {getAvatarProfile, listAvatarProfiles} from "../avatar-profiles.mjs";
const wurzel = path.resolve(import.meta.dirname, "..");

test("Alle drei Charaktere gehören zum Haus Löwenherz", async () => {
  const daten = JSON.parse(await fs.readFile(path.join(wurzel, "data/charaktere.json"), "utf8"));
  assert.equal(daten.haus, "Haus Löwenherz");
  assert.deepEqual(daten.charaktere.map(c=>c.id), ["luna","zoe","nyx"]);
  assert.deepEqual(listAvatarProfiles().map(c=>c.id), ["luna","zoe","nyx"]);
  assert.equal(new Set(daten.charaktere.map(c=>c.id)).size, 3);
  assert.match(daten.charaktere[0].beschreibung, /Silberweißes Haar/);
  for (const c of daten.charaktere) {
    const p=getAvatarProfile(c.id);
    assert.equal(p.house, daten.haus);
    assert.equal(p.name, c.name);
    assert.ok(p.character.length > 10);
    assert.ok(p.rate >= 0.8 && p.rate <= 1.2);
    assert.ok(p.pitch >= 0.8 && p.pitch <= 1.2);
    assert.ok(Object.isFrozen(p));
    assert.equal("permissions" in p, false);
    assert.equal("memory" in p, false);
    if(c.id === "nyx"){
      assert.equal(c.avatar,null); assert.equal(c.video,null);
    }else{
      assert.equal(c.avatar, `assets/charaktere/${c.id}/avatar.webp`);
      assert.equal(c.video, `assets/charaktere/${c.id}/video.mp4`);
    }
  }
});
test("Unbekannte Charaktere sind ungültig",()=> {
  for(const id of ["", "admin", "__proto__", null, 123]) assert.equal(getAvatarProfile(id),null);
});
