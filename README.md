# GameRadar – GitHub Pages

Diese Cloud-Version sammelt öffentliche Spieldaten per GitHub Actions und veröffentlicht die statische Oberfläche als GitHub-Pages-Site. Der PC kann ausgeschaltet bleiben.

## Einrichtung im eigenen GitHub-Konto

1. Neues öffentliches Repository (z. B. `gameradar`) erstellen. Öffentlich bedeutet, dass auch der Quellcode und die veröffentlichten Daten zugänglich sind.
2. Den Inhalt dieses Ordners einschließlich `.github/workflows/pages.yml` auf den Branch `main` hochladen. **Keine bestehende lokale Datenbank, Discord-Webhooks oder andere privaten Daten hochladen.**
3. Unter Settings → Pages → Build and deployment → Source `GitHub Actions` wählen.
4. Unter Actions den Workflow „GameRadar – sammeln und veröffentlichen“ öffnen und `Run workflow` auslösen. Nach erfolgreicher Ausführung zeigt GitHub die echte Pages-URL an.
5. Der Workflow ist für Minute 12 und 42 jeder Stunde vorgesehen. GitHub kann Läufe verzögern oder auslassen. Der erste Lauf baut einen neuen Katalog auf, deshalb sind keine historischen Daten vorhanden.

Die geplanten Läufe nutzen die bestehende Datenquellen- und Prioritätslogik mit einem Zeitbudget. Der Zustand wird im Actions-Cache gespeichert (kann verfallen oder verdrängt werden). Der Browser erhält nur statische JSON-Dateien, die private Watchlist bleibt lokal im Browser. Das Auslesen weiterer Spiele auf Knopfdruck, Discord-Webhooks, Änderung der serverseitigen Schwellen  erfordern ein separates Backend und sind hier noch nicht verfügbar. Spiele mit null Spielern und unbekannter Spielerzahl bleiben unterscheidbar. Aktuelle Messwerte tragen ihre tatsächlichen Zeitstempel. Ein Test mit synthetischen Daten hat Export, Suche, Watchlist, Releases und Historiendaten verifiziert. 

Achte auf die kostenlosen GitHub-Limits. Bei dauerhaft hohem Datenvolumen oder einer privaten Website kann ein eigener Server sinnvoll werden.

## GameRadar 4 – Haupt-Radar
Die Oberfläche zeigt standardmäßig Spiele mit mindestens 3.000 gleichzeitigen Spielern. Bekannte Titel ab dieser Grenze erhalten Vorrang im Sammler, vorbehaltlich der Roblox-API-Limits und Laufzeit des Jobs. Neue größere Titel werden über die Quellen gesucht; auch Rolimon’s-Titel ab 3.000 werden schrittweise in Roblox-Universe-IDs aufgelöst. Kleinere Spiele werden weiter entdeckt und stichprobenartig gemessen; bestätigte Wachstumssignale erscheinen im Frühwarnsystem. Der breite Katalog und vorhandene Messhistorien werden nicht gelöscht. Die Watchlist bleibt lokal im Browser.

## GameRadar 6 – Mediendetails und kompaktere Historie
Der Countdown zeigt sekundengenau den nächsten vorgesehenen Workflow-Termin an; die tatsächliche Veröffentlichung kann später erfolgen. Spielbeschreibungen und bis zu zehn öffentliche Vorschaubilder sowie freigegebene YouTube-Trailer werden schrittweise aus den Roblox-APIs eingesammelt, zwischengespeichert und beim Öffnen einer Spielkarte geladen. Kleinere Spiele werden seltener gemessen. Ihre regulären Verlaufsdaten werden nach zwei Tagen entfernt (Erstmessung und priorisierte Frühwarn-Titel ausgenommen); der Suchkatalog bleibt erhalten.

## GameRadar 7
Der neue Ausschlussknopf entfernt Spiele aus den persönlichen Ansichten und der Suche; sie lassen sich im Menü wiederherstellen. Die Liste liegt wie die Watchlist im Browser. Für einen **globalen Sammler-Ausschluss** kann die kopierte JSON-Liste in `excluded.json` des GitHub-Repositories übernommen werden. Die dort hinterlegten Universe-IDs werden bei neuen Messungen und beim Export übersprungen (vorhandene Daten bleiben im Cache bis zum normalen Ablauf). Eine statische Pages-Site kann keinen serverseitigen GitHub-Schreibzugriff ohne Authentifizierung anbieten.
Der Mediensammler unterstützt sowohl freigegebene YouTube-Trailer als auch Roblox-eigene GamePreviewVideo-Einträge. YouTube-Trailer werden eingebettet; für native Roblox-Videos ohne öffentlich verifizierten Stream wird ein Link zur offiziellen Spielseite angeboten.

## GameRadar 8
Geplanter Takt: 30 Minuten. Haupt-Radar wird zuerst gemessen; Hintergrundsuche und Fortnite-Abgleich haben unabhängige Zeitbudgets. Der Fortnite-Katalog wird seitenweise fortgesetzt und sein vollständiger Durchlauf separat angezeigt. Öffentliche Epic-Tageswerte ausgewählter passender Inseln werden schrittweise geladen. Historische Messlücken werden gestrichelt markiert, nicht mit erfundenen Daten aufgefüllt. Der Browser prüft alle 30 Sekunden, ob ein neuer Export verfügbar ist. GitHub Actions garantiert keinen exakten Startzeitpunkt.
