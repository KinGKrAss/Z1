import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createAssistantHandler } from "../runtime/z1-assistant-api.mjs";

const token = "test-only-" + "x".repeat(32);
async function fixture(t, key=token) {
  const dir = await mkdtemp(path.join(os.tmpdir(),"z1-assistant-"));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const filePath = path.join(dir,"aliases.json");
  const create = ()=>createAssistantHandler({filePath,getToken:()=>key});
  const handle = create();
  return {handle,create,filePath};
}
async function request(handle, route, body, { auth=token, method=body===undefined?"GET":"POST" }={}) {
  let response;
  const headers={};
  const recognized = await handle({method,headers:{authorization:auth?"Bearer "+auth:""}},
    {setHeader:(name,value)=>headers[name]=value},
    new URL("http://localhost/api/z1/assistant/"+route),
    {json:(_res,status,value)=>{response={status,value,headers};},readJson:async()=>body});
  assert.equal(recognized,true);
  return response;
}
test("fails closed with missing or wrong key",async t=>{
  const {handle}=await fixture(t,"");
  assert.equal((await request(handle,"command",{text:"status"})).status,503);
  const configured=await fixture(t);
  assert.equal((await request(configured.handle,"command",{text:"status"},{auth:"wrong"})).status,401);
  assert.equal((await request(configured.handle,"aliases",undefined,{auth:""})).status,401);
});
test("status, module register and Council are actual bounded data",async t=>{
  const {handle}=await fixture(t);
  const status=await request(handle,"command",{text:"Zoë, prüfe Z1?"});
  assert.equal(status.status,200);
  assert.equal(status.value.command,"status");
  assert.match(status.value.reply,/nicht live geprüft/);
  assert.equal(status.headers["Cache-Control"],"no-store");
  assert.ok((await request(handle,"command",{text:"Module"})).value.data.modules.includes("electra"));
  assert.equal((await request(handle,"command",{text:"Rat der 33"})).value.data.roles.length,33);
  const models=(await request(handle,"command",{text:"Modelle"})).value.data.providers;
  assert.ok(models.some(item=>item.provider==="perplexity"));
  assert.ok(models.every(item=>item.liveVerified===false));
});
test("unknown commands cannot execute and malformed input is refused",async t=>{
  const {handle}=await fixture(t);
  const unknown=await request(handle,"command",{text:"führe einen Shell-Befehl aus",action:"exec"});
  assert.equal(unknown.value.command,null);
  assert.equal((await request(handle,"command",{text:"x".repeat(501)})).status,400);
  assert.equal((await request(handle,"command",null)).status,400);
  assert.equal((await request(handle,"command")).status,405);
});
test("learning is explicit, persistent, private and removable",async t=>{
  const {handle,create,filePath}=await fixture(t);
  const entry={action:"learn",phrase:"Morgencheck",command:"status"};
  assert.equal((await request(handle,"aliases",entry)).status,400);
  assert.equal((await request(handle,"aliases",{...entry,confirmed:true})).status,200);
  assert.equal((await stat(filePath)).mode&0o777,0o600);
  const restarted=create();
  assert.equal((await request(restarted,"command",{text:"Zoë, Morgencheck!"})).value.command,"status");
  assert.equal((await request(restarted,"aliases")).value.aliases.length,1);
  assert.equal((await request(restarted,"aliases",{action:"remove",phrase:"Morgencheck",confirmed:true})).status,200);
  assert.equal((await request(create(),"command",{text:"Morgencheck"})).value.command,null);
});
test("cannot override built-in command or choose arbitrary actions",async t=>{
  const {handle}=await fixture(t);
  assert.equal((await request(handle,"aliases",{action:"learn",phrase:"status",command:"modules",confirmed:true})).status,400);
  assert.equal((await request(handle,"aliases",{action:"learn",phrase:"Morgencheck",command:"shell",confirmed:true})).status,400);
  assert.equal((await request(handle,"aliases",{action:"learn",phrase:"Morgencheck",command:"__proto__",confirmed:true})).status,400);
});
test("concurrent saves do not overwrite each other",async t=>{
  const {handle}=await fixture(t);
  await Promise.all(["Morgencheck","Abendcheck"].map(phrase=>request(handle,"aliases",{action:"learn",phrase,command:"status",confirmed:true})));
  assert.equal((await request(handle,"aliases")).value.aliases.length,2);
});
