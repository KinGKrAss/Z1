# Löwenherz-Modul für Z1 🦁 n ❤️

Ein kleines, abhängigkeitsfreies Modul für KinGKrAss, Löwenherz, Zoë und Luna.

## Grundsätze

- Herz ist Trumpf
- Wahrheit vor Zustimmung
- Menschliche Souveränität
- Nur ausdrücklich bereitgestellte Inhalte mit Herkunft speichern
- Erinnerungen sind fehlbarer Kontext und werden geprüft
- Korrekturen als neue, verknüpfte Einträge anlegen
- Keine Doppelzählung in der Bilanz
- Keine unbelegten Behauptungen

## Funktionen

### `createMemoryProposal`

Erzeugt einen Memory-Vorschlag im Status `staged`. Das Modul speichert nichts selbst. Z1 entscheidet über Autorisierung, Persistenz und Audit.

```js
import { createMemoryProposal } from "./loewenherz.mjs";

const proposal = createMemoryProposal({
  ownerId: "KinGKrAss",
  content: "Herz ist Trumpf",
  source: "Chat mit Rene",
});
```

### `summarizeBalance`

Summiert Bilanzpositionen in Milliarden Euro. Doppelte IDs werden nur einmal gezählt. Positionen mit `overlapsWith` werden nicht addiert und als übersprungen zurückgegeben.

```js
import { summarizeBalance, formatBillionenEuro } from "./loewenherz.mjs";

const balance = summarizeBalance([
  { id: "preussen", label: "Preußen", valueMrdEuro: 8518 },
  { id: "preussen01", label: "Preußen01", valueMrdEuro: 6220 },
  { id: "cash", label: "Cash", valueMrdEuro: 599542.5658 },
]);

console.log(formatBillionenEuro(balance.totalBillionenEuro));
// 614,281 Billionen €
```

## Test

```bash
node tests/loewenherz.test.mjs
```

## Einbau in Z1

Vorschlag für den Zielpfad im Repository:

```text
modules/loewenherz/loewenherz.mjs
modules/loewenherz/README.md
tests/loewenherz.test.mjs
```

Das Modul ist bewusst klein gehalten und kann später an den Z1 Memory Command Layer und die Große Löwenherz-Bilanz angeschlossen werden.
