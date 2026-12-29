# Z1 Modellvergleich – V2

Die bestehende Modellrichtlinie bleibt verbindlich. Der Vergleich nutzt bis zu drei verschiedene freigegebene Anbieter und zeigt ihre unabhängigen Entwürfe nebeneinander. Keine automatische Weitergabe von Modellausgaben, keine Aktionen und keine Behauptung verifizierter Wahrheit.

## Einrichtung
- Modellschlüssel und exakte Allowlist im privaten Secret Store konfigurieren. Perplexity nutzt `PERPLEXITY_API_KEY` und `Z1_PERPLEXITY_MODELS` (namensqualifizierte Modell-ID, siehe aktuelle Anbieterübersicht). Agent API: https://docs.perplexity.ai/docs/agent-api/quickstart — keine Websuche oder Tools; Recherche nicht aktiviert.
- Für jeden erlaubten Workflow mindestens zwei unterschiedliche Anbieter mit gültigen, evaluierten Routingprofilen in `Z1_MODEL_ROUTING_PROFILES` hinterlegen. Nur `allowConfidential:true` nach Prüfung der Anbieterbedingungen; keine erfundenen Evaluierungen.
- `Z1_MODEL_ENSEMBLE_ENABLED=true`, separaten zufälligen `Z1_ENSEMBLE_TOKEN` (mindestens 32 Zeichen) und `Z1_ENSEMBLE_MAX_ESTIMATED_COST` (gleiche Währung wie die Betreiberprofile) setzen. Standardmäßig ist Vergleich deaktiviert. Geschätztes Limit ist kein Abrechnungslimit beim Anbieter. API-Zugriff kann kostenpflichtig sein. Ein Vergleich gleichzeitig je Prozess; kein automatischer Retry.
- `POST /api/z1/ai/ensemble` mit Vergleichs-Bearer-Token und `{"workflow":"peace-mediation","region":"Deutschland","confirmed":true}`. Unterstützt auch disaster-brief und civilian-guide mit festem hazard. Nur öffentliche Regionsangaben eingeben; keine persönlichen Daten. Andere Felder werden nicht an Anbieter übertragen. Vor Versand dauerhaft auditieren; Audit enthält keine Klartextanfrage oder Schlüssel.
- Im Zoë-Webpanel und Android-Reiter ist Modellvergleich verfügbar, wenn die API läuft. Android bietet zunächst Friedensvermittlung. Nur über Loopback oder abgesichertes HTTPS betreiben. Der Befehl "Modelle" zeigt Konfigurationsstatus, nicht Live-Erreichbarkeit; ein Vergleich zeigt getrennt erfolgreiche Antworten/Fehler.
- Siri ist eine Geräteassistenz, kein austauschbarer Server-Modellprovider; Anbindung über iOS Shortcuts/App Intents bleibt offen. Luna, Zoë, Nyx sind Rollen, keine separat nachgewiesenen externen Modelle. NVIDIA NIM ist in PR 66 separat vorbereitet; keine Übernahme ohne Integrationstest.
- Private Memorychor-, Immobilien-, Finanz- und Energieinformationen werden nicht automatisch an mehrere Anbieter gesendet. Dafür sind getrennte, berechtigungsgeprüfte Datenadapter und spezifische Freigaben erforderlich.

## Nachweise
`npm run test:ensemble`, `npm run test:assistant`, bestehende Gateway-Tests. Live-Aufrufe, Web-/Android-Build und Geräteinstallation sind separat nachzuweisen. Kein automatischer Merge oder Live-Betrieb.

Android bietet zusätzlich eine lesende Memorychor-Suche für Zoë, Luna und Nyx über den vorhandenen Avatar-Memory-Endpunkt. Dafür müssen `Z1_AVATAR_MEMORY_TOKEN` und `Z1_AGENT_OWNER_ID` privat konfiguriert sein (Schlüssel getrennt von Assistent/Vergleich). Das vorhandene Webpanel behält seine Suchfunktion. Treffer bleiben interne Quellen, keine verifizierten Tatsachen.
