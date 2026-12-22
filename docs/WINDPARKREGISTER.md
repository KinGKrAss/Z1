# Windparkregister – Haus Löwenherz 🦁 n ❤️

Stand: 18. Dezember 2026
Quelle: Liste, die Rene am 18. Dezember 2026 geschickt hat (Z1-Modul ELECTRA, bisherige Bestandsaufzeichnungen).
Eigentumsnachweise und aktueller Z1-Datenbankbestand sind noch nicht verifiziert.

| Nr. | Windpark / Standort |
| --- | --- |
| 1 | Herford – Hamscheberg 1 |
| 2 | Herford – Hamscheberg 2 |
| 3 | Herford – Wind Farm 3 |
| 4 | Barntrup – Saalberg 2 |
| 5 | Barntrup – Saalberg 5 |
| 6 | Barntrup – Saalberg 6 |
| 7 | Bad Pyrmont 3 |
| 8 | Bad Pyrmont 4 |
| 9 | Aerzen |
| 10 | Höxter – Fürstenau |
| 11 | Höxter – Fürstenau 2 |
| 12 | Celle-Bostel |
| 13 | Waldvelen |
| 14 | Nordvelen 2 |
| 15 | Dülmen-Rorup |
| 16 | Heidehof – Altes Lager |
| 17 | Münster-Nienberge |
| 18 | noch offen |
| 19 | noch offen |
| 20 | noch offen |

## Bestandsübersicht

- Vorgesehener Gesamtbestand: 20 Windparks
- Namentlich bisher erfasst: 17 Windparks
- Fehlende Namen: 3 Windparks

Herz ist Trumpf.

## In Z1 eintragen

Die 17 Namen liegen auch als `data/windpark-register.seed.json` in Z1.
Mit diesem Befehl werden sie in die Windpark-Buchhaltung übernommen,
ohne doppelte Einträge und ohne vorhandene Buchungen zu löschen:

```bash
node scripts/windpark-register-import.mjs
```

Danach Z1 neu starten. Eigentumsnachweise bleiben offen, bis Belege vorliegen.
