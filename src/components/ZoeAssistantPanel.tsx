import { useState } from "react";
import ModelEnsemblePanel from "./ModelEnsemblePanel";

type Alias = {phrase:string;command:string};
type Reply = {reply?:string;aliases?:Alias[];data?:{roles?:{id:string;name:string;domain:string}[]};error?:string};
const options = {status:"Systemstatus",modules:"Module",council:"Rat der 33",models:"Modelle",help:"Hilfe"};

export default function ZoeAssistantPanel() {
  const [token,setToken]=useState("");
  const [text,setText]=useState("");
  const [phrase,setPhrase]=useState("");
  const [command,setCommand]=useState("status");
  const [result,setResult]=useState<Reply|null>(null);
  const [aliases,setAliases]=useState<Alias[]>([]);
  const [busy,setBusy]=useState(false);
  async function request(route:string, body?:object) {
    setBusy(true);setResult(null);
    try {
      const response=await fetch("/api/z1/assistant/"+route,{
        method:body?"POST":"GET",headers:{"Authorization":"Bearer "+token,"Content-Type":"application/json"},
        ...(body?{body:JSON.stringify(body)}:{}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)
      });
      const value=await response.json() as Reply;
      if(!response.ok) throw new Error(value.error||"HTTP "+response.status);
      if(value.aliases) setAliases(value.aliases);
      setResult(value);
    } catch(error) {setResult({reply:"Z1-Anfrage fehlgeschlagen: "+(error instanceof Error?error.message:"Verbindungsfehler")});}
    finally {setBusy(false);}
  }
  const enabled=token.length>=32&&!busy;
  return <section className="rounded-2xl border border-cyan-300/25 bg-zinc-950 p-5 text-zinc-100 space-y-4">
    <h2 className="text-xl font-bold text-cyan-200">Zoë · Z1-Assistent</h2>
    <p className="text-sm text-zinc-300">Systemabfragen und lernbare Kurzbefehle. Keine eigenständigen Systemänderungen.</p>
    <label className="block text-sm">Assistenten-Schlüssel<input type="password" autoComplete="off" value={token} disabled={busy} onChange={e=>{setToken(e.target.value);setAliases([]);setResult(null);}} className="block w-full rounded border border-zinc-600 bg-black p-2" /></label>
    <form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();if(enabled&&text.trim())void request("command",{text});}}>
      <input aria-label="Befehl" placeholder="Zoë, zeige Module" value={text} onChange={e=>setText(e.target.value)} maxLength={500} className="flex-1 rounded border border-zinc-600 bg-black p-2" />
      <button disabled={!enabled||!text.trim()} className="rounded bg-cyan-700 px-4 py-2 disabled:opacity-40">Senden</button>
    </form>
    <div className="flex flex-wrap gap-2">{Object.entries(options).map(([id,label])=><button type="button" key={id} disabled={!enabled} onClick={()=>void request("command",{text:label==="Systemstatus"?"status":label})} className="rounded border border-cyan-800 px-3 py-1 disabled:opacity-40">{label}</button>)}</div>
    <div role="status" aria-live="polite" className="text-sm">{busy?"Z1 wird abgefragt …":result?.reply}</div>
    {result?.reply&&typeof window!=="undefined"&&"speechSynthesis" in window&&<button type="button" onClick={()=>{const speech=new SpeechSynthesisUtterance(result.reply);speech.lang="de-DE";window.speechSynthesis.cancel();window.speechSynthesis.speak(speech);}} className="rounded border border-cyan-800 p-2">Vorlesen</button>}
    {result?.data?.roles&&<ul className="max-h-48 overflow-auto text-sm">{result.data.roles.map(r=><li key={r.id}>{r.name} · {r.domain}</li>)}</ul>}
    <form className="space-y-2 border-t border-zinc-800 pt-3" onSubmit={e=>{e.preventDefault();if(enabled&&phrase.trim())void request("aliases",{action:"learn",phrase,command,confirmed:true});}}>
      <h3 className="font-semibold">Kurzbefehl lernen</h3>
      <input aria-label="Eigener Kurzbefehl" value={phrase} maxLength={80} onChange={e=>setPhrase(e.target.value)} placeholder="z. B. Morgencheck" className="w-full rounded border border-zinc-600 bg-black p-2"/>
      <select aria-label="Zugeordnete Funktion" value={command} onChange={e=>setCommand(e.target.value)} className="w-full rounded border border-zinc-600 bg-black p-2">{Object.entries(options).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select>
      <button disabled={!enabled||!phrase.trim()} className="rounded bg-cyan-700 px-4 py-2 disabled:opacity-40">Kurzbefehl verbindlich speichern</button>
    </form>
    <button type="button" disabled={!enabled} onClick={()=>void request("aliases")} className="text-cyan-200 underline disabled:opacity-40">Gespeicherte Kurzbefehle laden</button>
    {aliases.map(alias=><div key={alias.phrase} className="flex flex-wrap items-center justify-between gap-2 text-sm"><span>{alias.phrase} → {options[alias.command as keyof typeof options]}</span><button type="button" disabled={!enabled} onClick={()=>void request("aliases",{action:"remove",phrase:alias.phrase,confirmed:true})} className="underline">Entfernen</button></div>)}
    <ModelEnsemblePanel />
  </section>;
}
