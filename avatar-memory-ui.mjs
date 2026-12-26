/** Same-origin, user-triggered, read-only search. Never store keys or speak results automatically. */
export function bindAvatarMemorySearch({form,key,query,status,results,clear,getCharacter}) {
  let controller=null;
  function reset() { controller?.abort(); controller=null; key.value=""; query.value=""; results.replaceChildren(); status.textContent=""; }
  clear.addEventListener("click",reset);
  form.addEventListener("submit",async e=>{
    e.preventDefault();
    controller?.abort();
    const token=key.value; key.value="";
    results.replaceChildren();
    if(!window.isSecureContext){status.textContent="Nur über HTTPS oder auf dem lokalen Gerät verfügbar.";return;}
    const characterId=getCharacter();
    if(!characterId||!token){status.textContent="Charakter und separater Leseschlüssel erforderlich.";return;}
    const search=query.value.trim();
    const request=new AbortController(); controller=request;
    const timeout=setTimeout(()=>request.abort(),8000);
    status.textContent="Suche läuft …";
    try {
      const response=await fetch("/api/z1/avatar/memory-search",{method:"POST",headers:{"Content-Type":"application/json","Authorization":`Bearer ${token}`},body:JSON.stringify({characterId,query:search}),credentials:"same-origin",cache:"no-store",redirect:"error",signal:request.signal});
      if(controller!==request)return;
      if(!response.ok){status.textContent=response.status===401?"Leseschlüssel nicht akzeptiert.":response.status===503?"Memorychor-Suche nicht eingerichtet.":"Suche nicht verfügbar.";return;}
      const data=await response.json(); if(controller!==request)return;
      if(!Array.isArray(data.results))throw Error("invalid_response");
      if(typeof data.soul==="string"){
        const li=document.createElement("li"), details=document.createElement("details"), summary=document.createElement("summary"), profile=document.createElement("pre");
        summary.textContent="SOUL.md – Persönlichkeit"; profile.textContent=data.soul; profile.style.whiteSpace="pre-wrap"; details.append(summary,profile); li.append(details); results.append(li);
      }
      for(const row of data.results){
        const li=document.createElement("li"),title=document.createElement("strong"),excerpt=document.createElement("p"),source=document.createElement("small");
        title.textContent=row.title; excerpt.textContent=row.excerpt; source.textContent="Quelle: "+row.sourceReference;
        li.append(title,excerpt,source); results.append(li);
      }
      status.textContent=data.results.length ? `${data.results.length} Ergebnis(se) · nicht automatisch vorgelesen` : "Keine freigegebenen Treffer.";
    }catch{if(controller===request)status.textContent="Suche abgebrochen oder nicht verfügbar.";}
    finally{clearTimeout(timeout);if(controller===request)controller=null;}
  });
  return {clear:reset};
}
