# Z1 – CI-Verifikation

Für Änderungen einen separaten Branch und einen Pull Request verwenden. Keine direkten Änderungen an `main` und keine Bereitstellung im Rahmen dieser Prüfung.

## Lokale Prüfungen

Mit Node.js 22 und den erforderlichen Python-Testabhängigkeiten:

```sh
npm ci
npm run lint
npm run build
npm run test:collective-memory
npm run test:reparatur3
python -m pip install -r requirements-dev.txt
npm run test:core
```

## Abnahme auf GitHub

- Den Commit und den Pull Request auf dem vorgesehenen Branch kontrollieren.
- Die Ergebnisse von Z1 CI und Z1 Reparatur 3 Tests prüfen. Android CI ist abhängig von den geänderten Pfaden.
- Einen fehlenden, abgebrochenen oder fehlgeschlagenen Lauf nicht als bestanden werten.
- Nur tatsächlich ausgeführte Prüfungen als erfolgreich dokumentieren.
- Keine Zugangsschlüssel, privaten Erinnerungen oder personenbezogenen Testdaten einchecken.
- Keine Deployment-Workflows auslösen.

Dieser Dokumentationsentwurf dient der Überprüfung des Branch-, Commit- und Pull-Request-Zugriffs; er ändert keine Laufzeitfunktion.
