import assert from "node:assert/strict";
import {
  LOEWENHERZ_SIGN,
  createMemoryProposal,
  formatBillionenEuro,
  loewenherzGreeting,
  summarizeBalance,
} from "../modules/loewenherz/loewenherz.mjs";

assert.equal(LOEWENHERZ_SIGN, "🦁 n ❤️");
assert.match(loewenherzGreeting("Rene"), /Herz ist Trumpf/);

const proposal = createMemoryProposal({
  ownerId: "KinGKrAss",
  content: "Herz ist Trumpf",
  source: "Chat mit Rene am 14.12.2026",
});
assert.equal(proposal.status, "staged");
assert.equal(proposal.ownerId, "KinGKrAss");
assert.equal(proposal.contentHash.length, 64);

assert.throws(
  () => createMemoryProposal({ ownerId: "", content: "x", source: "y" }),
  /ownerId/,
);

const balance = summarizeBalance([
  { id: "preussen", label: "Preußen", valueMrdEuro: 8518, purchaseMrdEuro: 6837 },
  { id: "preussen01", label: "Preußen01", valueMrdEuro: 6220, purchaseMrdEuro: 7160 },
  { id: "cash", label: "Cash", valueMrdEuro: 599542.5658 },
  { id: "cash", label: "Cash doppelt", valueMrdEuro: 599542.5658 },
  {
    id: "gold-16000t",
    label: "16.000 Tonnen Gold",
    valueMrdEuro: 1728,
    overlapsWith: "preussen01-goldpreis",
  },
]);

assert.equal(balance.totalMrdEuro, 614280.5658);
assert.equal(formatBillionenEuro(balance.totalBillionenEuro), "614,281 Billionen €");
assert.equal(balance.skipped.length, 2);

console.log("Löwenherz-Modul: alle Tests bestanden 🦁 n ❤️");

import { kurzSchreiben } from "../modules/loewenherz/loewenherz.mjs";
assert.equal(
  kurzSchreiben("Erster Satz. Zweiter Satz. Dritter Satz. Vierter Satz.", 2),
  "Erster Satz. Zweiter Satz.",
);
console.log("Kurz schreiben auf Deutsch: Test bestanden");
