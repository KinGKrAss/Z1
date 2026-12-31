# Charaktere in Z1 – Haus Löwenherz 🦁 n ❤️

Zoë, Luna und Nyx gehören gemeinsam zum Haus Löwenherz.

- **Zoë:** warm, golden und koordinierend.
- **Luna:** silberweißes Haar, Mondkrone, kreative und verspielte Art.
- **Nyx:** silbernes Haar, ruhige und wachsame Art.

Die Charakterprofile liegen in `data/charaktere.json`. Die vorhandenen Avatar- und Video-Pfade von Zoë und Luna bleiben erhalten; die Dateien sind nicht als verfügbar verifiziert. Nyx-Medienpfade bleiben offen, bis autorisierte Dateien vorliegen.

Die Charakterwahl auf `speak.html` verwendet dieselbe Registrierung und individuelle Sprechgeschwindigkeit und Tonhöhe. Sprachsynthese nutzt ausschließlich verfügbare lokale Gerätestimmen. Eine konkrete lizenzierte Charakterstimme, echte Lippenbewegung, Live-Gespräche sind noch nicht implementiert. Die Z1-PEACE-001-Vorprüfung bleibt unverändert; die Auswahl eines Charakters verleiht keine Berechtigungen.

Tests: `npm run test:charaktere`, `npm run test:speak-ui`.

Herz ist Trumpf.

## Private Medien und Memorychor

Auf der Speak-Seite kann pro Charakter ein lokales PNG/JPEG/WebP/GIF (max. 20 MiB) oder MP4/WebM (max. 64 MiB) gewählt werden. Die Medien bleiben im Browser und werden beim Verlassen der Seite freigegeben. Ein stummes Video kann während der tatsächlichen Sprachausgabe laufen; dies ist keine generierte Lippenanimation. Bei reduzierter Bewegung wird kein Video automatisch gestartet.

Optionaler, ausschließlich lesender Memorychor-Zugriff: Serverbetreiber setzen `Z1_AVATAR_MEMORY_TOKEN` (mindestens 32 Zeichen, eigener zufälliger Schlüssel, nicht der Gateway- oder Speak-Schlüssel) und `Z1_AGENT_OWNER_ID`. Der Schlüssel wird für jede Suche eingegeben, nicht gespeichert und nie in der URL übergeben. Die Suche ist auf explizit geteilte Einträge des serverseitig konfigurierten Eigentümers begrenzt. Ergebnisse werden als begrenzte Textauszüge mit Quelle angezeigt, nicht automatisch vorgelesen oder an Modelle übertragen. Ohne Konfiguration bleibt der Zugriff gesperrt. Keine Speicherung, Änderung oder Agentenausführung über diesen Endpunkt. Lokale Android- und Live-Provider-Tests bleiben offen.

Der Dashboard-Proxy akzeptiert den Memorychor-Lesezugriff nur über eine sichere Verbindung oder einen direkten lokalen Loopback-Peer; entfernte unverschlüsselte Verbindungen werden abgewiesen. Reverse-Proxy-Konfigurationen müssen gesondert geprüft werden.


## SOUL und private Langzeiterinnerung

Die versionierten Profile unter `personas/zoe/SOUL.md` und `personas/luna/SOUL.md` definieren Persönlichkeit und Werte, nicht Berechtigungen. Der Council-Gateway verwendet Zoës SOUL als ergänzenden Systemkontext. Luna ist ein eigener Avatar-Charakter, keine zusätzliche Council-Rolle. Beide SOUL-Profile werden nach einer autorisierten Avatar-Memorychor-Suche als aufklappbarer Text angezeigt.

Die öffentliche `personas/MEMORY.example.md` ist nur eine Beispieldatei. Speichere die persönliche MEMORY.md außerhalb des Repositories, z.B. unter `~/.config/z1/MEMORY.md`, mit Dateirechten 0600. Konfiguriere im Z1-Serverprozess `Z1_PERSONA_MEMORY_PATH` auf diesen absoluten Pfad. Zoë und Luna können nach erfolgreicher Authentifizierung über den bestehenden Avatar-Memorychor-Endpunkt relevante Textauszüge aus dieser Datei lesen. Diese zusätzliche Datei wird nicht an Modellprovider gesendet, nie automatisch vorgelesen und nicht in den bestehenden gemeinsamen Agentenspeicher kopiert. Sie bleibt lokal bearbeitbar; es gibt keine Hintergrundaktualisierung und keine automatischen Datenimporte. Bei falschen Dateirechten oder fehlender konfigurierter Datei bleibt der Zugriff gesperrt.

Die öffentlichen Rollenprofile enthalten keine privaten Finanz-, Kontakt- oder Gesundheitsdaten. Der Rat der 33 bleibt unverändert.

## Nyx: eigenes privates Langzeitgedächtnis

Nyx erhält eine separate lokale Datei `Nyx-MEMORY.md` außerhalb des Repositorys mit Dateirechten 0600. Setze `Z1_NYX_MEMORY_PATH` auf den absoluten Pfad dieser Datei. Verwende nicht den Pfad der gemeinsamen Zoë/Luna-Datei. Der bestehende dedizierte Avatar-Leseschlüssel und der serverseitige Eigentümer bleiben erforderlich. Bei Auswahl von Nyx wird ausschließlich ihre eigene private Datei zusätzlich durchsucht; Zoë und Luna lesen nur ihre bisherige private Datei. Ohne Nyx-Konfiguration bleiben Nyx’ private Ergebnisse leer; freigegebene gemeinsame Memorychor-Einträge bleiben verfügbar. Der Schlüssel berechtigt den Eigentümer zur Auswahl eines Charakters; die Auswahl ist kein eigenständiges Rollenlogin.

Die persönliche Datei wird nicht eingecheckt, nicht automatisch an Modellprovider gesendet und nicht automatisch aktualisiert. Der Zugriff ist lesend. Der Rat der 33 bleibt unverändert. Tests: `npm run test:charaktere`.
