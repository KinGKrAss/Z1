# Charaktere in Z1 – Haus Löwenherz 🦁 n ❤️

Zoë, Luna und Nyx gehören gemeinsam zum Haus Löwenherz.

- **Zoë:** warm, golden und koordinierend.
- **Luna:** silberweißes Haar, Mondkrone, kreative und verspielte Art.
- **Nyx:** silbernes Haar, ruhige und wachsame Art.

Die Charakterprofile liegen in `data/charaktere.json`. Die vorhandenen Avatar- und Video-Pfade von Zoë und Luna bleiben erhalten; die Dateien sind nicht als verfügbar verifiziert. Nyx-Medienpfade bleiben offen, bis autorisierte Dateien vorliegen.

Die Charakterwahl auf `speak.html` verwendet dieselbe Registrierung und individuelle Sprechgeschwindigkeit und Tonhöhe. Sprachsynthese nutzt ausschließlich verfügbare lokale Gerätestimmen. Eine konkrete lizenzierte Charakterstimme, echte Lippenbewegung, Live-Gespräche und autorisierter Memorychor-Zugriff sind noch nicht implementiert. Die Z1-PEACE-001-Vorprüfung bleibt unverändert; die Auswahl eines Charakters verleiht keine Berechtigungen.

Tests: `npm run test:charaktere`, `npm run test:speak-ui`.

Herz ist Trumpf.

## Private Medien und Memorychor

Auf der Speak-Seite kann pro Charakter ein lokales PNG/JPEG/WebP/GIF (max. 20 MiB) oder MP4/WebM (max. 64 MiB) gewählt werden. Die Medien bleiben im Browser und werden beim Verlassen der Seite freigegeben. Ein stummes Video kann während der tatsächlichen Sprachausgabe laufen; dies ist keine generierte Lippenanimation. Bei reduzierter Bewegung wird kein Video automatisch gestartet.

Optionaler, ausschließlich lesender Memorychor-Zugriff: Serverbetreiber setzen `Z1_AVATAR_MEMORY_TOKEN` (mindestens 32 Zeichen, eigener zufälliger Schlüssel, nicht der Gateway- oder Speak-Schlüssel) und `Z1_AGENT_OWNER_ID`. Der Schlüssel wird für jede Suche eingegeben, nicht gespeichert und nie in der URL übergeben. Die Suche ist auf explizit geteilte Einträge des serverseitig konfigurierten Eigentümers begrenzt. Ergebnisse werden als begrenzte Textauszüge mit Quelle angezeigt, nicht automatisch vorgelesen oder an Modelle übertragen. Ohne Konfiguration bleibt der Zugriff gesperrt. Keine Speicherung, Änderung oder Agentenausführung über diesen Endpunkt. Lokale Android- und Live-Provider-Tests bleiben offen.

Der Dashboard-Proxy akzeptiert den Memorychor-Lesezugriff nur über eine sichere Verbindung oder einen direkten lokalen Loopback-Peer; entfernte unverschlüsselte Verbindungen werden abgewiesen. Reverse-Proxy-Konfigurationen müssen gesondert geprüft werden.
