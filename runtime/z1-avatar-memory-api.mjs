import { readPersonaSoul, searchPrivatePersonaMemory } from "../core/loewenherz-personas.mjs";
import { timingSafeEqual } from "node:crypto";
const ROUTE="/api/z1/avatar/memory-search";
const CHARACTERS=new Set(["zoe","luna","nyx"]);
function accepts(header,token){
  if(typeof token!=="string"||token.length<32||typeof header!=="string"||!header.startsWith("Bearer "))return false;
  const a=Buffer.from(header.slice(7)),b=Buffer.from(token);
  return a.length===b.length&&timingSafeEqual(a,b);
}
/** Only the dedicated token may read shared, owner-scoped excerpts. No writes or agent execution. */
export async function handleAvatarMemoryApi(req,res,url,{readJson,json,getStore,ownerId,token,excludedTokens=[],privateMemoryPath,privateNyxMemoryPath}){
  if(url.pathname!==ROUTE)return false;
  res.setHeader("Cache-Control","no-store");
  const reply=(status,body)=>{json(res,status,body);return true;};
  if(req.method!=="POST")return reply(405,{error:"method_not_allowed"});
  if(typeof ownerId!=="string"||!ownerId.trim()||typeof token!=="string"||token.length<32||excludedTokens.includes(token))
    return reply(503,{error:"avatar_memory_not_configured"});
  if(!accepts(req.headers.authorization,token))return reply(401,{error:"unauthorized"});
  let body;
  try{body=await readJson(req);}catch{return reply(400,{error:"invalid_request"});}
  if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).some(k=>!["characterId","query"].includes(k))||!CHARACTERS.has(body.characterId)||typeof body.query!=="string"||body.query.trim().length<2||body.query.length>200)
    return reply(400,{error:"invalid_request"});
  try{
    const store=await getStore();
    const items=store.search({ownerId,query:body.query.trim(),limit:5});
    const privateResults=await searchPrivatePersonaMemory({filePath:privateMemoryPath,nyxFilePath:privateNyxMemoryPath,characterId:body.characterId,query:body.query.trim()});
    return reply(200,{characterId:body.characterId,soul:readPersonaSoul(body.characterId),results:[...privateResults,...items.map(item=>({id:item.id,title:item.title,sourceReference:item.sourceReference,excerpt:item.content.slice(0,1000),createdAt:item.createdAt}))].slice(0,5)});
  }catch{return reply(503,{error:"avatar_memory_unavailable"});}
}
