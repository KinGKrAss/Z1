import { validateSpeakRequest, MAX_SPEAK_CHARS, PEACE_POLICY_ID } from "./speak-ui-policy.mjs";
import { getAvatarProfile } from "./avatar-profiles.mjs";
import { AvatarMediaSession } from "./avatar-media.mjs";
import { bindAvatarMemorySearch } from "./avatar-memory-ui.mjs";
const el = id => document.getElementById(id);
const text = el("speak-text"), locale = el("voice-locale"), scope = el("scope"), custom = el("custom-scope");
const speakButton = el("speak-btn"), stopButton = el("stop-btn"), status = el("speak-status");
const auditList = el("audit-items");
const synth = window.speechSynthesis;
const choice = el("avatar-choice");
let profile = getAvatarProfile(choice.value);
let current = null, audit = [];
const media = new AvatarMediaSession();
const stage = el("avatar-stage"), image = el("avatar-image"), video = el("avatar-video");
const fileInput = el("avatar-file"), mediaStatus = el("avatar-media-status");
function setAvatarTalking(talking) {
  stage.classList.toggle("talking", talking);
  el("avatar-state").textContent = talking ? "Spricht" : "Bereit";
  if (!talking) { video.pause(); return; }
  if (!video.hidden && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const played = video.play();
    if (played) played.catch(() => { mediaStatus.textContent = "Video konnte nicht abgespielt werden."; });
  }
}
function renderMedia() {
  setAvatarTalking(false);
  image.removeAttribute("src"); video.removeAttribute("src"); video.load();
  image.hidden=true; video.hidden=true;
  const item=media.get(profile?.id);
  el("avatar-symbol").hidden=!!item;
  el("avatar-symbol").textContent=profile?.symbol ?? "○";
  if(item?.kind==="image"){image.src=item.url; image.hidden=false;}
  if(item?.kind==="video"){video.src=item.url; video.hidden=false;}
  fileInput.value="";
  mediaStatus.textContent=item ? "Lokales Medium für diese Sitzung aktiv." : "Noch kein privates Medium ausgewählt.";
}
fileInput.addEventListener("change",()=>{
  if (!profile || !fileInput.files[0]) return;
  stop();
  try { media.set(profile.id,fileInput.files[0]); renderMedia(); }
  catch(e) { mediaStatus.textContent=e.message; fileInput.value=""; }
});
el("avatar-remove").addEventListener("click",()=>{ stop(); if(profile) media.clear(profile.id); renderMedia(); });
for(const item of [image,video])item.addEventListener("error",()=>{
  if(item.hidden)return;
  if(profile)media.clear(profile.id);
  renderMedia(); mediaStatus.textContent="Medium konnte nicht gelesen werden.";
});
const memoryUi=bindAvatarMemorySearch({form:el("avatar-memory-form"), key:el("avatar-memory-key"),query:el("avatar-memory-query"),status:el("avatar-memory-status"),results:el("avatar-memory-results"),clear:el("avatar-memory-clear"),getCharacter:()=>profile?.id});
function log(event, detail = "") {
  audit.unshift({ event, detail, at: new Date().toLocaleTimeString("de-DE") });
  audit = audit.slice(0, 40);
  auditList.replaceChildren();
  for (const item of audit) {
    const li = document.createElement("li");
    const when = document.createElement("time");
    when.textContent = item.at;
    const content = document.createElement("div");
    const type = document.createElement("strong");
    type.textContent = item.event;
    const description = document.createElement("span");
    description.textContent = item.detail;
    content.append(type, description); li.append(when, content); auditList.append(li);
  }
}
function tell(message, error = false) {
  status.textContent = message;
  status.classList.toggle("error", error);
}
function busy(isBusy) {
  speakButton.disabled = isBusy;
  stopButton.disabled = !isBusy;
  choice.disabled = isBusy;
  fileInput.disabled=isBusy;
  el("avatar-remove").disabled=isBusy;
  if(!isBusy)setAvatarTalking(false);
  speakButton.textContent = isBusy ? `● ${profile.name} spricht …` : `▶ ${profile?.name ?? "Charakter"} sprechen lassen`;
}
function stop(announced = false) {
  if (!current) return;
  current = null;
  if (synth) synth.cancel();
  busy(false);
  if (announced) { log("z1_speak_stopped", "Manuell gestoppt"); tell("Sprachausgabe gestoppt."); }
}
function voiceFor(lang) {
  const voices = synth?.getVoices?.() || [];
  const local = voices.filter(v => v.localService === true);
  return local.find(v => v.lang?.toLowerCase() === lang.toLowerCase())
    || local.find(v => v.lang?.slice(0, 2).toLowerCase() === lang.slice(0, 2).toLowerCase());
}
function speak() {
  if (!profile) { tell("Unbekannter Charakter.", true); return; }
  const value = text.value;
  const action = scope.value === "custom" ? custom.value : scope.value;
  log("z1_speak_request", "Zweck: " + action + " · " + value.length + " Zeichen");
  const review = validateSpeakRequest(value, action);
  if (!review.allowed) {
    stop();
    log("z1_speak_denied", review.code);
    tell(review.code + ": Nicht freigegeben.", true);
    return;
  }
  if (!synth || !window.SpeechSynthesisUtterance) {
    log("z1_speak_error", "BROWSER_TTS_UNAVAILABLE");
    tell("Sprachausgabe wird auf diesem Gerät nicht unterstützt.", true);
    return;
  }
  stop();
  const utterance = new window.SpeechSynthesisUtterance(value);
  utterance.lang = locale.value;
  utterance.rate = profile.rate;
  utterance.pitch = profile.pitch;
  const chosenVoice = voiceFor(locale.value);
  if (!chosenVoice) { tell("Keine lokale Stimme für diese Sprache verfügbar. Bitte installiere eine Gerätestimme.", true); return; }
  utterance.voice = chosenVoice;
  current = utterance;
  busy(true);
  tell(`Sprachausgabe für ${profile.name} wird gestartet.`);
  utterance.onstart=()=>{ if (current!==utterance) return; setAvatarTalking(true); tell(`${profile.name} spricht mit der Stimme deines Geräts.`); };
  utterance.onend = () => {
    if (current !== utterance) return;
    current = null;
    busy(false);
    log("z1_speak_completed", PEACE_POLICY_ID + " · " + locale.value);
    tell("Sprachausgabe abgeschlossen.");
  };
  utterance.onerror = e => {
    if (current !== utterance) return;
    current = null;
    busy(false);
    log("z1_speak_error", String(e.error || "SPEECH_FAILED"));
    tell("Sprachausgabe fehlgeschlagen.", true);
  };
  try { synth.speak(utterance); } catch {
    current = null; busy(false);
    log("z1_speak_error", "SPEECH_FAILED");
    tell("Sprachausgabe konnte nicht gestartet werden.", true);
  }
}
function showProfile() {
  profile = getAvatarProfile(choice.value);
  el("avatar-name").textContent = profile?.name ?? "Unbekannt";
  el("avatar-character").textContent = profile ? `${profile.symbol} ${profile.house} · ${profile.character}` : "";
  text.placeholder = profile ? `Hallo, ich bin ${profile.name}. Herz ist Trumpf.` : "";
  busy(false);
  renderMedia();
  memoryUi.clear();
}
choice.addEventListener("change", () => { stop(); showProfile(); });
showProfile();
text.addEventListener("input", () => {
  el("char-count").textContent = text.value.length + " / " + MAX_SPEAK_CHARS;
});
scope.addEventListener("change", () => { el("custom-wrap").hidden = scope.value !== "custom"; });
speakButton.addEventListener("click", speak);
stopButton.addEventListener("click", () => stop(true));
el("clear-audit").addEventListener("click", () => {
  audit = [];
  const li = document.createElement("li");
  li.className = "empty";
  li.textContent = "Noch keine Ereignisse.";
  auditList.replaceChildren(li);
});
window.addEventListener("pagehide", () => { stop(); memoryUi.clear(); media.dispose(); renderMedia(); });
if (!synth || !window.SpeechSynthesisUtterance) tell("Web Speech API ist nicht verfügbar.", true);