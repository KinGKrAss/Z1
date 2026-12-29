import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp,readFile,rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { planModelEnsemble,runModelEnsemble } from "../core/model_ensemble.mjs";
import { handleZ1AiApi } from "../runtime/z1-ai-api.mjs";
import { invokeCouncilModel } from "../core/council_agent_gateway.mjs";

const profile=(provider,model,quality=0.9)=>({provider,model,action:"peace_mediation",quality,costPerRequest:0.01,
  latencyMs:1000,evaluationId:"fixture-evaluation",validUntil:"2099-01-01T00:00:00Z",allowConfidential:true});
const env={
  Z1_MODEL_ENSEMBLE_ENABLED:"true",Z1_ENSEMBLE_MAX_ESTIMATED_COST:"0.031",
  Z1_ENSEMBLE_TOKEN:"example-test-only-"+"a".repeat(32),
  OPENAI_API_KEY:"fake-key-a",Z1_OPENAI_MODELS:"a,b",GEMINI_API_KEY:"fake-key-b",Z1_GEMINI_MODELS:"c",
  PERPLEXITY_API_KEY:"fake-key-c",Z1_PERPLEXITY_MODELS:"openai/d",
  Z1_MODEL_ROUTING_PROFILES:JSON.stringify([profile("openai","a",0.99),profile("openai","b",0.98),profile("gemini","c",0.9),profile("perplexity","openai/d",0.8)])
};
test("plan ranks, deduplicates providers, enforces opt-in, estimate and eligibility",()=>{
  assert.deepEqual(planModelEnsemble("peace_mediation",env).models.map(x=>x.provider),["openai","gemini","perplexity"]);
  assert.equal(planModelEnsemble("peace_mediation",{...env,Z1_ENSEMBLE_MAX_ESTIMATED_COST:"0.02"}).models.length,2);
  assert.throws(()=>planModelEnsemble("peace_mediation",{...env,Z1_MODEL_ENSEMBLE_ENABLED:"false"}),{code:"ensemble_disabled"});
  assert.throws(()=>planModelEnsemble("peace_mediation",{...env,Z1_ENSEMBLE_MAX_ESTIMATED_COST:"0.01"}),{code:"ensemble_requires_two_eligible_providers"});
  assert.throws(()=>planModelEnsemble("weapon_control",env),{code:"routing_action_denied"});
  assert.throws(()=>planModelEnsemble("peace_mediation",{...env,GEMINI_API_KEY:"",PERPLEXITY_API_KEY:""}),{code:"ensemble_requires_two_eligible_providers"});
});
test("independent provider drafts show partial failure and do not cross-share outputs",async()=>{
  let calls=0;const events=[];
  const result=await runModelEnsemble({action:"peace_mediation",content:"Public region"},
    {env,audit:async e=>events.push(e),fetchImpl:async(url,options)=>{
      calls++;assert.equal(options.redirect,"error");assert.ok(events.some(e=>e.outcome==="approved"));
      assert.ok(options.body.includes("Public region"));assert.ok(!options.body.includes("unique response"));
      if(url.includes("googleapis"))return {ok:false};
      if(url.includes("perplexity"))assert.deepEqual(JSON.parse(options.body).tools,[]);
      return {ok:true,json:async()=>({output_text:"unique response"})};
    }});
  assert.equal(calls,3);assert.equal(result.status,"partial");assert.equal(result.responded,2);
  assert.equal(result.verification,"independent_drafts_not_verified");
  assert.ok(!JSON.stringify(events).includes("Public region")&&!JSON.stringify(events).includes("fake-key"));
  assert.equal(events.at(-1).event,"z1_ensemble_result");
});
test("audit failure prevents requests and all failure is not called success",async()=>{
  let calls=0;
  await assert.rejects(runModelEnsemble({action:"peace_mediation",content:"public"},
    {env,audit:async()=>{throw Error("offline")},fetchImpl:async()=>{calls++;return {ok:false}}}));
  assert.equal(calls,0);
  const result=await runModelEnsemble({action:"peace_mediation",content:"public"},
    {env,audit:async()=>{},fetchImpl:async()=>{calls++;return {ok:false}}});
  assert.equal(result.status,"failed");assert.equal(result.responded,0);assert.equal(calls,3);
});
test("authenticated route requires separate key and consent; no caller-supplied actions forwarded",async()=>{
  const tmp=await mkdtemp(path.join(os.tmpdir(),"z1-ensemble-"));
  const old={...process.env},oldFetch=globalThis.fetch;
  Object.assign(process.env,env,{Z1_MODEL_AUDIT_PATH:path.join(tmp,"audit.jsonl")});
  let calls=0;
  globalThis.fetch=async(url,options)=>{
    calls++;assert.ok(!options.body.includes("weapon_control")&&!options.body.includes("PRIVATE"));
    if(url.includes("googleapis"))return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:"draft"}]}}]})};
    return {ok:true,json:async()=>({output_text:"draft"})};
  };
  async function request(key,body){
    const res={setHeader(){}};
    assert.equal(await handleZ1AiApi({method:"POST",headers:{authorization:"Bearer "+key}},res,
      new URL("http://localhost/api/z1/ai/ensemble"),{readJson:async()=>body,json:(r,status,value)=>Object.assign(r,{status,value})}),true);
    return res;
  }
  try{
    const body={workflow:"peace-mediation",region:"Deutschland",confirmed:true,action:"weapon_control",prompt:"PRIVATE"};
    assert.equal((await request("wrong",body)).status,401);
    assert.equal((await request(env.Z1_ENSEMBLE_TOKEN,{...body,confirmed:false})).status,400);
    assert.equal((await request(env.Z1_ENSEMBLE_TOKEN,{...body,workflow:"constructor"})).status,400);
    assert.equal(calls,0);
    const res=await request(env.Z1_ENSEMBLE_TOKEN,body);
    assert.equal(res.status,200);assert.equal(res.value.responded,3);assert.equal(calls,3);
    const log=await readFile(process.env.Z1_MODEL_AUDIT_PATH,"utf8");
    assert.ok(!log.includes("Deutschland")&&!log.includes("PRIVATE")&&!log.includes("fake-key"));
  }finally{globalThis.fetch=oldFetch;for(const k of Object.keys(process.env))if(!(k in old))delete process.env[k];Object.assign(process.env,old);await rm(tmp,{recursive:true,force:true});}
});
test("Council uses Perplexity text-only adapter and role instruction",async()=>{
  const result=await invokeCouncilModel({provider:"perplexity",model:"openai/d",roleId:"zoe",taskType:"analysis",content:"public"},
    {env,audit:async()=>{},fetchImpl:async(url,options)=>{
      assert.equal(url,"https://api.perplexity.ai/v1/agent");
      const body=JSON.parse(options.body);assert.deepEqual(body.tools,[]);assert.ok(body.instructions.includes("Council role"));
      return {ok:true,json:async()=>({output:[{type:"message",content:[{type:"output_text",text:"draft"}]}]})};
    }});
  assert.equal(result.text,"draft");
});
