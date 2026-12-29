import { useState } from "react";

type Result = {status:string;responded:number;requested:number;results:{provider:string;model:string;status:string;text?:string}[];error?:string};
export default function ModelEnsemblePanel(){
  const [key,setKey]=useState("");
  const [region,setRegion]=useState("");
  const [workflow,setWorkflow]=useState("peace-mediation");
  const [hazard,setHazard]=useState("other");
  const [confirmed,setConfirmed]=useState(false);
  const [busy,setBusy]=useState(false);
  const [result,setResult]=useState<Result|null>(null);
  const [error,setError]=useState("");
  async function run(){
    setBusy(true);setError("");setResult(null);setConfirmed(false);
    try {
      const response=await fetch("/api/z1/ai/ensemble",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
        body:JSON.stringify({region,workflow,hazard,confirmed:true}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(45000)});
      const value=await response.json() as Result;
      if(value.results) setResult(value);
      else if(!response.ok) setError(value.error||"HTTP "+response.status);
    } catch {setError("Verbindung fehlgeschlagen. Keine automatische Wiederholung.");}
    finally{setBusy(false);}
  }
  return <section className="space-y-3 border-t border-zinc-800 pt-4">
    <h3 className="font-bold text-cyan-200">KI-Modellvergleich</h3>
    <p className="text-sm">Zwei bis drei freigegebene Anbieter erstellen unabhängige Entwürfe. Keine Live-Recherche oder Faktenprüfung.</p>
    <label className="block text-sm">Vergleichsschlüssel<input type="password" autoComplete="off" disabled={busy} value={key} onChange={e=>{setKey(e.target.value);setResult(null);setConfirmed(false);}} className="block w-full rounded border border-zinc-600 bg-black p-2"/></label>
    <form className="space-y-2" onSubmit={e=>{e.preventDefault();if(!busy&&confirmed&&key.length>=32&&region.trim().length>=2)void run();}}>
      <label className="block text-sm">Aufgabe<select className="block w-full rounded border border-zinc-600 bg-black p-2" value={workflow} disabled={busy} onChange={e=>{setWorkflow(e.target.value);setConfirmed(false);}}>
        <option value="peace-mediation">Friedensvermittlung</option><option value="disaster-brief">Katastrophenhilfe</option><option value="civilian-guide">Zivilschutz</option>
      </select></label>
      <label className="block text-sm">Öffentliche Region<input maxLength={100} disabled={busy} value={region} onChange={e=>{setRegion(e.target.value);setConfirmed(false);}} className="block w-full rounded border border-zinc-600 bg-black p-2"/></label>
      {workflow!=="peace-mediation"&&<label className="block text-sm">Ereignis<select className="block w-full rounded border border-zinc-600 bg-black p-2" value={hazard} disabled={busy} onChange={e=>{setHazard(e.target.value);setConfirmed(false);}}>
        {Object.entries({other:"Sonstiges",earthquake:"Erdbeben",flood:"Hochwasser",storm:"Sturm",wildfire:"Waldbrand",heatwave:"Hitze",drought:"Dürre"}).map(([v,n])=><option key={v} value={v}>{n}</option>)}
      </select></label>}
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/> Ich bestätige die Übermittlung der öffentlichen Region an mehrere Anbieter. Es können API-Kosten entstehen.</label>
      <button disabled={busy||!confirmed||key.length<32||region.trim().length<2} className="rounded bg-cyan-700 px-4 py-2 disabled:opacity-40">{busy?"Vergleiche …":"Modelle vergleichen"}</button>
    </form>
    {error&&<p role="alert">{error}</p>}
    {result&&<div role="status" className="space-y-3"><p>{result.responded} von {result.requested} Anbietern haben geantwortet. Entwürfe sind keine verifizierten Fakten.</p>
      {result.results.map(item=><article key={item.provider} className="rounded border border-zinc-700 p-3"><h4 className="font-semibold">{item.provider} · {item.model}</h4>
        <p className="whitespace-pre-wrap text-sm">{item.status==="responded"?item.text:"Keine bestätigte Antwort."}</p></article>)}</div>}
  </section>;
}
