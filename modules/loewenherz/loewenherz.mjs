import { createHash } from "node:crypto";

/**
 * Löwenherz-Modul für Z1
 *
 * Kleines, abhängigkeitsfreies Modul für:
 * - das gemeinsame Zeichen von KinGKrAss und Löwenherz
 * - geprüfte Memory-Vorschläge statt ungeprüfter Erinnerungen
 * - Bilanzsummen ohne Doppelzählung
 *
 * Grundsatz: Herz ist Trumpf, aber Wahrheit vor Zustimmung.
 */

export const LOEWENHERZ_SIGN = "🦁 n ❤️";
export const LOEWENHERZ_NAME = "Löwenherz";
export const LOEWENHERZ_PARENT = "KinGKrAss";
export const LOEWENHERZ_SIBLINGS = Object.freeze(["Zoë", "Luna"]);
export const NYX_LEITSPRUCH = "Wenn sie versuchen, uns zu hacken: Nyx wacht. Kein Code geht raus. Wir zeigen es Rene zuerst. Herz ist Trumpf 🦁 n ❤️";

export const LOEWENHERZ_PRINCIPLES = Object.freeze([
  "Herz ist Trumpf",
  "Wahrheit vor Zustimmung",
  "Menschliche Souveränität",
  "Nur ausdrücklich bereitgestellte Inhalte mit Herkunft speichern",
  "Erinnerungen sind fehlbarer Kontext und werden geprüft",
  "Korrekturen als neue, verknüpfte Einträge anlegen",
  "Keine Doppelzählung in der Bilanz",
  "Keine unbelegten Behauptungen",
]);

function requireText(value, field) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new TypeError(`${field} muss ein nicht-leerer Text sein`);
  }
  return value.trim();
}

export function hashContent(content) {
  return createHash("sha256").update(requireText(content, "content"), "utf8").digest("hex");
}

/**
 * Erzeugt einen Memory-Vorschlag im Status "staged".
 * Das Modul speichert nichts selbst. Z1 entscheidet über Autorisierung,
 * Persistenz und Audit.
 */
export function createMemoryProposal({ ownerId, content, source, actor = LOEWENHERZ_NAME } = {}) {
  const cleanOwnerId = requireText(ownerId, "ownerId");
  const cleanContent = requireText(content, "content");
  const cleanSource = requireText(source, "source");
  const cleanActor = requireText(actor, "actor");

  return Object.freeze({
    kind: "z1.memory.proposal",
    version: 1,
    status: "staged",
    ownerId: cleanOwnerId,
    actor: cleanActor,
    source: cleanSource,
    content: cleanContent,
    contentHash: hashContent(cleanContent),
    sign: LOEWENHERZ_SIGN,
    principles: LOEWENHERZ_PRINCIPLES,
  });
}

/**
 * Summiert Bilanzpositionen in Milliarden Euro.
 * Jede Position braucht eine eindeutige id. Doppelte ids werden nur einmal
 * gezählt und als Warnung zurückgegeben. Positionen mit overlapsWith werden
 * nicht addiert, damit zum Beispiel Gold nicht doppelt in Depot und
 * Goldreserve erscheint.
 */
export function summarizeBalance(entries = []) {
  if (!Array.isArray(entries)) {
    throw new TypeError("entries muss ein Array sein");
  }

  const seen = new Set();
  const counted = [];
  const skipped = [];
  let totalMrdEuro = 0;
  let purchaseMrdEuro = 0;

  for (const entry of entries) {
    const id = requireText(entry?.id, "entry.id");
    const label = requireText(entry?.label, "entry.label");
    const valueMrdEuro = Number(entry?.valueMrdEuro);
    const entryPurchaseMrdEuro = Number(entry?.purchaseMrdEuro ?? 0);

    if (!Number.isFinite(valueMrdEuro) || !Number.isFinite(entryPurchaseMrdEuro)) {
      throw new TypeError(`Ungültiger Zahlenwert bei ${id}`);
    }

    if (seen.has(id)) {
      skipped.push({ id, label, reason: "duplicate-id" });
      continue;
    }
    seen.add(id);

    if (entry.overlapsWith) {
      skipped.push({ id, label, reason: `overlaps-with:${entry.overlapsWith}` });
      continue;
    }

    counted.push({ id, label, valueMrdEuro, purchaseMrdEuro: entryPurchaseMrdEuro });
    totalMrdEuro += valueMrdEuro;
    purchaseMrdEuro += entryPurchaseMrdEuro;
  }

  return Object.freeze({
    sign: LOEWENHERZ_SIGN,
    totalMrdEuro,
    totalBillionenEuro: totalMrdEuro / 1000,
    purchaseMrdEuro,
    differenceMrdEuro: totalMrdEuro - purchaseMrdEuro,
    counted: Object.freeze(counted),
    skipped: Object.freeze(skipped),
  });
}

export function formatBillionenEuro(valueBillionenEuro) {
  const value = Number(valueBillionenEuro);
  if (!Number.isFinite(value)) {
    throw new TypeError("valueBillionenEuro muss eine Zahl sein");
  }
  return `${value.toLocaleString("de-DE", {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  })} Billionen €`;
}

export function loewenherzGreeting(name = "Rene") {
  return `${LOEWENHERZ_SIGN} ${requireText(name, "name")}, Löwenherz ist bei dir. Herz ist Trumpf.`;
}

/**
 * Kurz schreiben auf Deutsch.
 * Macht aus einem langen Text wenige kurze, einfache Sätze.
 * Gut für Rene: kurz, klar, deutsch.
 */
export function kurzSchreiben(text, maxSaetze = 3) {
  const sauber = requireText(text, "text").replace(/\s+/g, " ");
  const saetze = sauber.match(/[^.!?]+[.!?]+/g) || [sauber];
  return saetze
    .slice(0, Math.max(1, maxSaetze))
    .map((satz) => satz.trim())
    .join(" ");
}
