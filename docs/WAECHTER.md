# Z1-Wächter 🦁 n ❤️

Reparatur 5: Alarm bei Ausfall.

## Einmal prüfen

```bash
npm run waechter:einmal
```

Sagt kurz: Z1 online, oder Z1 antwortet nicht.

## Dauerhaft wachen

```bash
nohup npm run waechter > ~/z1-waechter-ausgabe.log 2>&1 &
```

- Prüft jede Minute, ob Z1 antwortet.
- Bei Ausfall: Eintrag in `~/z1-waechter.log` und Handy-Meldung,
  wenn Termux:API installiert ist.
- Meldet auch, wenn Z1 wieder online ist.
- Kein Passwort, kein Code nötig.

## Ehrlich gesagt

Der Wächter läuft auf dem Handy. Ist das Handy aus, kann er nichts
melden. Später kann ein zweiter Wächter außerhalb dazukommen.

Herz ist Trumpf.
