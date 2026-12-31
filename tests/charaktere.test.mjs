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

import { readPersonaSoul, searchPrivatePersonaMemory } from "../core/loewenherz-personas.mjs";
import { tmpdir } from "node:os";
import { handleAvatarMemoryApi } from "../runtime/z1-avatar-memory-api.mjs";

test("SOUL-Profile sind eigenständig und erlauben keine Pfadauswahl",()=>{
  assert.match(readPersonaSoul("zoe"), /Bernstein|bernstein/);
  assert.match(readPersonaSoul("luna"), /Mondkrone/);
  for(const id of ["../zoe","nyx","__proto__", undefined]) assert.equal(readPersonaSoul(id),null);
});

test("Private MEMORY bleibt rollenbegrenzt und benötigt private Dateirechte",async()=>{
  const dir=await fs.mkdtemp(path.join(tmpdir(),"z1-persona-"));
  try{
    const p=path.join(dir,"MEMORY.md");
    await fs.writeFile(p,"# MEMORY.md\n## Fakten\n- Test Windpark, Quelle: Test.\n## Geheim\n- Test Windpark versteckt.\n## Vorlieben\n- Test Deutsch.\n",{mode:0o600});
    const search=characterId=>searchPrivatePersonaMemory({filePath:p,characterId,query:"Windpark"});
    assert.equal((await search("zoe")).length,1);
    assert.equal((await search("luna")).length,1);
    assert.deepEqual(await search("nyx"),[]);
    await fs.chmod(p,0o644);
    await assert.rejects(search("zoe"),/memory_file_not_private/);
  }finally{await fs.rm(dir,{recursive:true,force:true});}
});

test("Avatar-API lädt private Erinnerung erst nach Tokenprüfung",async()=>{
  const dir=await fs.mkdtemp(path.join(tmpdir(),"z1-persona-api-"));
  try{
    const p=path.join(dir,"MEMORY.md");
    await fs.writeFile(p,"## Fakten\n- Test Windpark, Quelle: Test.\n",{mode:0o600});
    const token="test-only-token-".repeat(4);
    let status,payload,calls=0;
    const run=async(characterId,key)=>handleAvatarMemoryApi(
      {method:"POST",headers:{authorization:"Bearer "+key}},{setHeader(){}},{pathname:"/api/z1/avatar/memory-search"},
      {ownerId:"test-owner",token,privateMemoryPath:p,readJson:async()=>({characterId,query:"Windpark"}),json:(_r,s,b)=>{status=s;payload=b;},getStore:async()=>{calls++;return {search:({ownerId})=>{assert.equal(ownerId,"test-owner");return [];}};}}
    );
    await run("luna","wrong");assert.equal(status,401);assert.equal(calls,0);
    await run("luna",token);assert.equal(status,200);assert.match(payload.soul,/Mondkrone/);assert.equal(payload.results.length,1);
    await run("nyx",token);assert.equal(status,200);assert.equal(payload.soul,null);assert.deepEqual(payload.results,[]);
    await run("zoe",token);assert.equal(status,200);assert.match(payload.soul,/Zoë/);
  }finally{await fs.rm(dir,{recursive:true,force:true});}
});

test("Nyx besitzt eine separate private MEMORY ohne Rückfall auf Zoë/Luna",async()=>{
  const dir=await fs.mkdtemp(path.join(tmpdir(),"z1-nyx-memory-"));
  try{
    const shared=path.join(dir,"MEMORY.md"), nyx=path.join(dir,"Nyx-MEMORY.md");
    await fs.writeFile(shared,"## Fakten\n- Test Windpark gemeinsam.\n",{mode:0o600});
    await fs.writeFile(nyx,"## Fakten\n- Test Windpark nur Nyx.\n",{mode:0o600});
    const search=(characterId,nyxFilePath=nyx)=>searchPrivatePersonaMemory({filePath:shared,nyxFilePath,characterId,query:"Windpark"});
    assert.match((await search("nyx"))[0].excerpt,/nur Nyx/);
    for(const role of ["zoe","luna"]) assert.match((await search(role))[0].excerpt,/gemeinsam/);
    assert.deepEqual(await search("nyx",""),[]);
    await assert.rejects(search("nyx",shared),/memory_paths_must_be_distinct/);
    await fs.chmod(nyx,0o644);
    await assert.rejects(search("nyx"),/memory_file_not_private/);
    assert.match((await search("zoe"))[0].excerpt,/gemeinsam/);
  }finally{await fs.rm(dir,{recursive:true,force:true});}
});

test("Nyx API liest getrennte Datei nur mit gültigem Schlüssel", async()=>{
  const dir=await fs.mkdtemp(path.join(tmpdir(),"z1-nyx-api-"));
  try{
    const shared=path.join(dir,"MEMORY.md"),nyx=path.join(dir,"Nyx-MEMORY.md");
    await fs.writeFile(shared,"## Fakten\n- Test Windpark gemeinsam.\n",{mode:0o600});
    await fs.writeFile(nyx,"## Fakten\n- Test Windpark nur Nyx.\n",{mode:0o600});
    let status,payload,calls=0;
    const token="test-only-token-".repeat(4);
    const run=(characterId,key,privateNyxMemoryPath=nyx)=>handleAvatarMemoryApi(
      {method:"POST",headers:{authorization:"Bearer "+key}},{setHeader(){}},{pathname:"/api/z1/avatar/memory-search"},
      {ownerId:"test-owner",token,privateMemoryPath:shared,privateNyxMemoryPath,readJson:async()=>({characterId,query:"Windpark"}),json:(_r,s,b)=>{status=s;payload=b;},getStore:async()=>{calls++;return {search:({ownerId})=>{assert.equal(ownerId,"test-owner");return [];}};}}
    );
    await run("nyx","wrong");assert.equal(status,401);assert.equal(calls,0);
    await run("nyx",token);assert.equal(status,200);assert.equal(payload.results.length,1);assert.match(payload.results[0].excerpt,/nur Nyx/);
    await run("luna",token);assert.equal(status,200);assert.match(payload.results[0].excerpt,/gemeinsam/);
    await run("nyx",token,"");assert.equal(status,200);assert.deepEqual(payload.results,[]);
    await fs.chmod(nyx,0o644);await run("nyx",token);assert.equal(status,503);assert.deepEqual(payload,{error:"avatar_memory_unavailable"});
  }finally{await fs.rm(dir,{recursive:true,force:true});}
});
