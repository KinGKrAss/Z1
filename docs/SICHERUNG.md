# Z1-Sicherung 🦁 n ❤️

Reparatur 4: eine Sicherung für Z1. Kein Passwort merken, kein Code merken.

## Sicherung machen

```bash
npm run sicherung
```

- Kopiert die Z1-Daten aus `data/` in `~/z1-sicherungen/`.
- Schlüssel und `.env`-Dateien werden nie mitkopiert.
- Jede Sicherung bekommt eine Prüfliste (`manifest.json`) mit Prüfsummen.
- Die letzten 14 Sicherungen bleiben, ältere werden aufgeräumt.

## Sicherung prüfen

```bash
node scripts/z1-sicherung.mjs --pruefen ~/z1-sicherungen/z1-sicherung-<Zeit>
```

## Wichtig

- Die Sicherung liegt auf demselben Handy. Für noch mehr Sicherheit
  später eine Kopie an einen zweiten Ort legen, zum Beispiel Drive.
- Zurückspielen: Dateien aus der Sicherung wieder nach `data/` kopieren,
  dann Z1 neu starten.

Herz ist Trumpf.
