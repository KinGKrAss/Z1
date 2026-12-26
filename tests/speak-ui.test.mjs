import test from 'node:test';
import assert from 'node:assert/strict';
import { PEACE_POLICY_ID, ALLOWED_SCOPES, DENIED_SCOPES, validateSpeakRequest, checkSpeakScope } from '../speak-ui-policy.mjs';
test('identifies original peace policy', () => assert.equal(PEACE_POLICY_ID, 'Z1-PEACE-001'));
test('all humanitarian categories are allowed', () => {
  for (const scope of ALLOWED_SCOPES) assert.equal(checkSpeakScope(scope).allowed, true, scope);
});
test('weaponization categories are refused', () => {
  for (const scope of DENIED_SCOPES) {
    assert.deepEqual(checkSpeakScope(scope), { allowed:false, code:'Z1_PEACE_DENIED', scope });
  }
});
test('unknown scopes and invalid inputs fail closed', () => {
  for (const scope of ['unauthorized', '', null, undefined]) assert.equal(checkSpeakScope(scope).allowed, false);
});
test('text is required and cannot exceed the limit', () => {
  assert.equal(validateSpeakRequest('', 'education').code, 'Z1_SPEAK_EMPTY');
  assert.equal(validateSpeakRequest(' '.repeat(5), 'education').code, 'Z1_SPEAK_EMPTY');
  assert.equal(validateSpeakRequest('a'.repeat(1001), 'education').code, 'Z1_SPEAK_TOO_LONG');
  assert.equal(validateSpeakRequest('Hallo', 'education').allowed, true);
});
test('invalid categories deny even with otherwise valid text', () => {
  assert.equal(validateSpeakRequest('Hallo', 'attack_planning').code, 'Z1_PEACE_DENIED');
});

import {AvatarMediaSession,validateAvatarMedia} from "../avatar-media.mjs";
import {handleAvatarMemoryApi} from "../runtime/z1-avatar-memory-api.mjs";
test("Avatar media accepts bounded safe image/video types and cleans up object URLs",()=>{
  const revoked=[];let n=0;const media=new AvatarMediaSession({createObjectURL:()=>String(++n),revokeObjectURL:v=>revoked.push(v)});
  assert.equal(validateAvatarMedia({type:"image/svg+xml",size:10}),null);
  assert.equal(validateAvatarMedia({type:"video/mp4",size:65*1024*1024}),null);
  assert.throws(()=>media.set("bad",{type:"image/png",size:1}));
  media.set("luna",{type:"image/png",size:1});media.set("nyx",{type:"video/mp4",size:1});
  assert.equal(media.get("luna").kind,"image");
  media.set("luna",{type:"image/jpeg",size:1});
  assert.deepEqual(revoked,["1"]);
  media.dispose();assert.equal(media.get("luna"),null);assert.deepEqual(revoked.sort(),["1","2","3"]);
});
const route=new URL("http://localhost/api/z1/avatar/memory-search");
const token="a".repeat(32);
async function avatarSearch({provided=token,body={characterId:"luna",query:"test"},configured=token,owner="configured-owner",method="POST",excludedTokens=[]}={}){
  let loaded=0,searchArgs,result,cache;
  const handled=await handleAvatarMemoryApi({method,headers:{authorization:"Bearer "+provided}},{setHeader:(k,v)=>{if(k==="Cache-Control")cache=v;}},route,{
    token:configured,ownerId:owner,excludedTokens,readJson:async()=>body,json:(_res,status,value)=>{result={status,value};},
    getStore:async()=>{loaded++;return{search:args=>{searchArgs=args;return [{id:"id",title:"Test",content:"x".repeat(1100),sourceReference:"source",createdAt:"now",ownerId:"private",contentHash:"hash"}];}};}
  });
  return{handled,loaded,searchArgs,result,cache};
}
test("Avatar memory denies missing, reused, short or invalid dedicated authorization before reading",async()=>{
  for (const args of [{configured:""},{configured:"a"},{owner:""},{excludedTokens:[token]},{provided:"wrong"},{method:"GET"}]){
    const x=await avatarSearch(args);assert.ok(x.result.status>=400);assert.equal(x.loaded,0);assert.equal(x.cache,"no-store");
  }
});
test("Avatar memory rejects caller-selected owner and unknown character",async()=>{
  for(const body of [{characterId:"nyx",query:"test",ownerId:"other"},{characterId:"admin",query:"test"},{characterId:"zoe",query:"x"}]){
    const x=await avatarSearch({body});assert.equal(x.result.status,400);assert.equal(x.loaded,0);
  }
});
test("Avatar memory searches only configured owner and returns bounded excerpts without hashes or owner IDs",async()=>{
  const x=await avatarSearch();assert.equal(x.result.status,200);assert.deepEqual(x.searchArgs,{ownerId:"configured-owner",query:"test",limit:5});
  const item=x.result.value.results[0];assert.equal(item.excerpt.length,1000);assert.equal(item.sourceReference,"source");assert.equal("ownerId" in item,false);assert.equal("contentHash" in item,false);
});

import { CollectiveMemoryStore } from "../runtime/collective-memory-runtime.mjs";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
test("Avatar memory real store isolates other owners and unshared records", async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"z1-avatar-test-"));
  try{
    const store=await new CollectiveMemoryStore({filePath:path.join(dir,"memory.json")}).init();
    await store.add({ownerId:"one",title:"Test shared",content:"test alpha",sourceReference:"source alpha"});
    await store.add({ownerId:"two",title:"Test other",content:"test beta",sourceReference:"source beta"});
    const hidden=await store.add({ownerId:"one",title:"Test hidden",content:"test gamma",sourceReference:"source gamma"});
    store.state.items.find(item=>item.id===hidden.id).shared=false;
    let result;
    await handleAvatarMemoryApi({method:"POST",headers:{authorization:"Bearer "+token}},{setHeader(){}},route,{
      token,ownerId:"one",readJson:async()=>({characterId:"zoe",query:"test"}),json:(_res,status,value)=>{result={status,value};},getStore:async()=>store
    });
    assert.equal(result.status,200);assert.deepEqual(result.value.results.map(x=>x.title),["Test shared"]);
  }finally{await rm(dir,{recursive:true,force:true});}
});
