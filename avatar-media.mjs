/** Local avatar media only. Object URLs are never uploaded or persisted. */
const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
const VIDEO_TYPES = new Set(["video/mp4","video/webm"]);
const MIB = 1024 * 1024;
export function validateAvatarMedia(file) {
  if (!file || !Number.isSafeInteger(file.size) || file.size < 1) return null;
  if (IMAGE_TYPES.has(file.type) && file.size <= 20 * MIB) return "image";
  if (VIDEO_TYPES.has(file.type) && file.size <= 64 * MIB) return "video";
  return null;
}
export class AvatarMediaSession {
  constructor(urlApi = URL) { this.urls = urlApi; this.media = new Map(); }
  set(characterId, file) {
    if (!["zoe","luna","nyx"].includes(characterId)) throw new Error("Unbekannter Charakter");
    const kind = validateAvatarMedia(file);
    if (!kind) throw new Error("Ungültiges Medienformat oder Datei zu groß.");
    const url = this.urls.createObjectURL(file);
    this.clear(characterId);
    const item = Object.freeze({kind,url});
    this.media.set(characterId,item);
    return item;
  }
  get(id) { return this.media.get(id) ?? null; }
  clear(id) { const item = this.media.get(id); if(item) this.urls.revokeObjectURL(item.url); this.media.delete(id); }
  dispose() { for (const id of [...this.media.keys()]) this.clear(id); }
}
