# Ollinger Material und Lager

Entwicklungsstand auf Basis von Birkentree/materialerfassung, Commit 872c9a0. Nur mit Testdaten einsetzen, bis Teamzugang und Gerätesynchronisation abgenommen sind.

## Lokaler Test

Die ZIP-Datei entpacken und Inventur-Test.html auf dem PC in einem aktuellen Browser öffnen. Diese eigenständige Testkopie arbeitet lokal und ist vom späteren Teamstand getrennt. Bei blockiertem Browserspeicher die App über einen lokalen Webserver starten. Für den Webbetrieb ausschließlich index.html, die beiden PNG-Dateien, die CSS-, JS- und Manifest-Dateien aus dem Hauptverzeichnis nutzen.

1. Zentrallager auswählen, einen Artikel suchen und Zählen öffnen.
2. Gesamtmenge am gewählten Ort eintragen. 0 bedeutet geprüft und leer. Erneutes Speichern ersetzt den bisherigen Wert. Mehrere Fächer vorher zusammenrechnen.
3. Im Fahrzeug denselben Artikel zählen. Die CSV zeigt die Summe erst nach beiden Zählungen.
4. Über + Artikel einen neuen Artikel anlegen, danach separat zählen. Er steht auch unter Auftrag zur Verfügung.
5. Die CSV beider Orte vor einem Gerätewechsel sichern. Die Datei enthält bei offenen Konflikten den lokalen Stand. Es gibt keinen automatischen Import lokaler Testdaten.
6. Auftrag arbeitet weiterhin mit einem lokalen Entwurf und eigenen CSV-Dateien. Es erfolgt keine Lagerabbuchung. Auftragsexporte enthalten die Spalten Materialgruppe, Material, Artikelnummer, Einheit und Menge.

## Teambetrieb vorbereiten

Eine Installation ist für eine einzige Firma und eine laufende Inventur vorgesehen. Keinen weiteren Betrieb im selben Datenbestand einrichten. Je Gerät und Benutzerprofil nur einen Tab verwenden. Die Daten bleiben auch nach der Abmeldung im lokalen Browserspeicher, daher nur auf persönlichen, geschützten Geräten einsetzen.

- Auf einem leeren Supabase-Projekt erst supabase/inventory.sql, dann supabase/team.sql ausführen. Für den Teamzugang nur vom Administrator bestätigte E-Mail-Konten nutzen. Die freigegebene E-Mail-Adresse in Kleinbuchstaben und den Anzeigenamen in stock_private.installers eintragen. Keine Zugangsdaten oder Namen in Git speichern.
- Nach Anmeldung einen freigegebenen Namen wählen. Ein gemeinsamer Zugang hat einheitliche Rechte. Die Auswahl ist eine Selbstangabe. Pro Monteur und Konto bleiben Auftragsentwürfe getrennt auf diesem Gerät. Die lokale Testkopie Inventur-Test.html enthält weder Zugang noch Synchronisation.
- In config.js die Projekt-URL ohne abschließenden Schrägstrich und ausschließlich den veröffentlichbaren API-Schlüssel eintragen. Keine Passwörter oder geheimen Schlüssel einchecken. Per HTTPS ausliefern und bei Änderungen die Cache-Version in sw.js erhöhen.
- Neue Artikel und Zählungen werden nach dem Speichern und bei sichtbarer Seite alle 15 Sekunden abgeglichen. Der Server protokolliert angenommene Versionen. Bei Konflikten den Artikel nachzählen und die passende Version auswählen. Bei abgelaufener Sitzung erneut anmelden. Im Offlinebetrieb nur in einer bereits angemeldeten Sitzung weiterarbeiten.
- Vor Einsatz auf zwei Geräten mit Testkonten prüfen. Unangemeldete und nicht freigeschaltete Nutzer müssen abgewiesen werden. Auch Offlinebetrieb, konkurrierende Zählungen, einen Neustart, Entzug der Freigabe und Wiederherstellung aus Sicherungen prüfen. Den Artikelstamm zentral abstimmen, da bei paralleler Neuanlage ähnliche Artikel entstehen können.

## Optionale Fotoanalyse

Die Funktion supabase/functions/material-photo benötigt eine autorisierte Bereitstellung sowie APP_ORIGIN (exakter Ursprung der App), OPENAI_API_KEY und optional VISION_MODEL als serverseitige Secrets. Vor Aktivierung Datenschutz, Kostenlimit und serverseitige Anfragelimits einrichten. Erst nach Prüfung photo in config.js aktivieren. Nur zugeschnittene Materialausschnitte ohne Kundendaten senden. Eine Auswertung kann API-Kosten verursachen. Vorschläge vor Übernahme mit dem Etikett vergleichen. Die App übernimmt keine Mengen aus Fotos.

## Grenzen

Einkaufspreise, abgeschlossene Inventurperioden, Wareneingang, Bestandsbewegungen und automatische Bestellungen sind nicht Teil dieses Entwurfs. Vor einer produktiven Nutzung Browser-, Datenbank- und Berechtigungstests durchführen.
