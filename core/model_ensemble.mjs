/** Independent, bounded text drafts. No automatic synthesis or sharing model outputs. */
import { randomUUID } from "node:crypto";
import { invokeGovernedModel, ModelPolicyError } from "./model_policy_gateway.mjs";
import { rankGovernedModels } from "./model_router.mjs";

export function planModelEnsemble(action, env=process.env, now=Date.now()) {
  if (env.Z1_MODEL_ENSEMBLE_ENABLED !== "true") throw new ModelPolicyError("ensemble_disabled",503);
  const maxCost = Number(env.Z1_ENSEMBLE_MAX_ESTIMATED_COST);
  if (!env.Z1_ENSEMBLE_MAX_ESTIMATED_COST?.trim() || !Number.isFinite(maxCost) || maxCost <= 0) {
    throw new ModelPolicyError("ensemble_budget_required",503);
  }
  const eligible = rankGovernedModels(action,env,now);
  const chosen = [];
  let cost = 0;
  for (const candidate of eligible) {
    if (chosen.some(p=>p.provider===candidate.provider) || cost+candidate.costPerRequest>maxCost) continue;
    chosen.push(candidate); cost+=candidate.costPerRequest;
    if (chosen.length===3) break;
  }
  if (chosen.length<2) throw new ModelPolicyError("ensemble_requires_two_eligible_providers",503);
  return {models:chosen.map(({provider,model,evaluationId})=>({provider,model,evaluationId})), estimatedCost:cost};
}

export async function runModelEnsemble({action,content}, {env=process.env,fetchImpl=globalThis.fetch,audit}={}) {
  if (typeof audit!=="function") throw new ModelPolicyError("audit_required",503);
  if (typeof content!=="string" || !content.trim() || content.length>8000) throw new ModelPolicyError("invalid_content");
  const plan=planModelEnsemble(action,env);
  const runId=randomUUID();
  await audit({event:"z1_ensemble_plan",runId,action,...plan});
  const auditRun = event => audit({...event,runId});
  const results=await Promise.all(plan.models.map(async entry=>{
    try {
      const result=await invokeGovernedModel({provider:entry.provider,model:entry.model,content, trustedAction:action},
        {env,fetchImpl,audit:auditRun});
      return {...entry,status:"responded",text:result.text.slice(0,12000)};
    } catch {
      return {...entry,status:"failed",error:"model_or_audit_unavailable"};
    }
  }));
  const responded=results.filter(item=>item.status==="responded").length;
  const status=responded===results.length?"complete":responded?"partial":"failed";
  await audit({event:"z1_ensemble_result",runId,status,responded,requested:results.length});
  return {runId,status,responded,requested:results.length,estimatedCost:plan.estimatedCost,
    results,verification:"independent_drafts_not_verified",costBasis:"operator_estimates_not_billing"};
}
