import registry from "./data/charaktere.json" with { type: "json" };

/** Presentation settings only: selecting a character never authorizes tools or memory. */
const profiles = Object.freeze(registry.charaktere.map(c => Object.freeze({
  id: c.id, name: c.name, symbol: c.symbol, character: c.charakter,
  house: registry.haus, rate: c.stimme.rate, pitch: c.stimme.pitch
})));
export function listAvatarProfiles() { return profiles; }
export function getAvatarProfile(id) {
  return typeof id === "string" ? profiles.find(c => c.id === id) ?? null : null;
}
