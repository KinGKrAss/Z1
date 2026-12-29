# Zoë-Assistent – V1

Eigenständige, JARVIS-inspirierte Bedienung in Z1 (keine Filmfigur oder Stimmenkopie). V1 ist ein deterministischer Befehlsassistent, kein frei trainiertes Sprachmodell.

## Betrieb

1. Setze einen separaten zufälligen Schlüssel mit mindestens 32 Zeichen als Z1_ASSISTANT_TOKEN in der privaten Laufzeitumgebung (niemals committen).
2. Starte die Z1-API mit `npm run z1:api`. Das Web-Dashboard mit `npm run dev` nutzt den konfigurierten Z1_API_BASE_URL.
3. Im Web-Dashboard unter dem Zoë-Avatar oder in der Android-App im Reiter Zoë-Assistent den Schlüssel eingeben. Auf Android: API-Adresse wie http://127.0.0.1:3001 für eine lokal laufende API im Debug-Build; für entfernte Server HTTPS. Release erlaubt kein Klartext-HTTP.
4. Zum Beispiel „Zoë, prüfe Z1“, „zeige Module“, „Rat der 33“ oder „Hilfe“ eingeben. Android kann über die installierte Spracherkennung diktieren; der erkannte Text wird vor der Übermittlung angezeigt. Der System-Sprachdienst liest Antworten auf Knopfdruck vor; Spracherkennung kann abhängig vom Gerät einen externen Dienst nutzen.
5. „Morgencheck“ explizit mit „Status“ verknüpfen und speichern. Die Verknüpfung gilt nach einem Neustart weiter und ist in beiden Oberflächen abrufbar und löschbar.

## Sicherheit und Grenzen

Nur die vier fest definierten lesenden Befehle sind verfügbar. Keine Shell, keine Geräte- oder Finanzsteuerung, kein Agentenstart, keine automatische Rechteänderung. Der Schlüssel ist ein eigenständiges Single-Owner-Secret, kein allgemeines Z1-Admin-Token. Die private Aliasdatei (Z1_ASSISTANT_ALIAS_PATH, voreingestellt data/z1_assistant_aliases.json) bleibt außerhalb Git. Ein API-Prozess pro Datei; keine Mehrbenutzerfreigabe. Die Aliasdatei ist nicht verschlüsselt, daher keine vertraulichen Inhalte als Alias speichern. Aliase sind keine Systemanweisungen. Es werden keine freien Gespräche aufgezeichnet. Keine permanente Mikrofonüberwachung. Registrierte Module/Rollen sind keine Live-Statusbestätigung.

Web-Proxy akzeptiert lokal oder über direktes HTTPS; bei Reverse Proxy muss die vertrauenswürdige TLS-Konfiguration separat geprüft werden. Der Schlüssel wird in beiden Oberflächen nur im Arbeitsspeicher gehalten. 

## Tests

`npm run test:assistant` prüft Authentisierung, erlaubte Befehle, explizite Lernaktion, Persistenz, Löschung und Ablehnung von freien Anweisungen. Android-Gerätetest, Web-Build und produktive Bereitstellung separat nachweisen. Spätere Ausbaustufen: freier Dialog über den bestehenden regelgebundenen Modell-Gateway, Memorychor-Integration und freigabepflichtige Aufgabenplanung.
