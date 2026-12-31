# Käsekästchen – Architektur

Stand: 22.12.2026 · Status: M3a im Spiel umgesetzt (Version 0.6.0, Kern v0.4.1), Anmeldung aktiv seit 0.6.1, läuft auf `kaesekaestchen.byoernn.workers.dev` · Gliederung: arc42 · Schreibregeln: [schreibregeln.md](schreibregeln.md)

Käsekästchen nutzt den TrueGames CoreService. Diese Datei beschreibt nur, was das Spiel selbst baut. Alles Gemeinsame steht in der [Architektur von truegames-core](https://github.com/byoernn/truegames-core/blob/main/docs/architektur.md). Regeln, Bildschirme, KI und Inhalte stehen in [spiel.md](spiel.md).

## 1. Einführung und Ziele

Käsekästchen ist ein offline spielbares Web-Spiel in Karopapier-Optik für beliebig viele Personen auf frei geformten Feldern. Es ist das erste Spiel auf dem Kern und prüft ihn.

| Priorität | Ziel |
| --- | --- |
| 1 | Sicher ab 13, kein Tracking, keine Fremd-Hosts |
| 2 | Läuft offline als PWA, lokal ohne Anmeldung |
| 3 | Gute Touch-Bedienung auch bei 400 Kästchen |
| 4 | Vier KI-Stufen, die sich deutlich unterscheiden |
| 5 | Deutsch und Englisch ab Version 1 |

## 2. Randbedingungen

- Alle Randbedingungen von `truegames-core` gelten, siehe dort Kapitel 2.
- Das Spiel bindet eine feste Kernversion über den Git-Tag ein (`#v0.1.0`). Versionen und Tags folgen dem Schema in `truegames-core/docs/versionen.md`.
- Der Katalog-Eintrag in `truegames-catalog` braucht einen eigenen Host: `kaesekaestchen.byoernn.workers.dev`.

## 3. Kontextabgrenzung

| Nachbar | Schnittstelle |
| --- | --- |
| `truegames-core` | Plugin-API 1, Client-Bibliothek, Server-Bausteine |
| `truegames-id` | Anmeldung über den Kern |
| `truegames-diag` | Diagnose-Einträge über `/api/v1/diag` und Service Binding `DIAG` (truegames-core/docs/diagnose.md) |
| TrueGames-App | Zeigt das Spiel in der WebView, liest `truegames.progress` |
| `truegames-catalog` | Katalog-Eintrag |

## 4. Lösungsstrategie

- Ein reines Regelmodul (`src/rules`) dient Spielfeld, KI und Plugin. Es gibt nur eine Quelle für die Regeln.
- Das Spielfeld zeichnet SVG mit Pointer Events.
- Die KI läuft lokal im Web Worker und online über `plugin.ai` im Durable Object.
- Lokale und Online-Partien laufen über `createRoom` des Kerns.

## 5. Bausteinsicht

| Baustein | Ordner | Aufgabe |
| --- | --- | --- |
| Regelmodul | `src/rules/` | Kanten am Feld, Zug, Aussetzen, Rückgängig, Ende; lädt beliebige Zwischenstände |
| Formen | `src/shapes/` | Vorlagen, Zufallsgenerator, Prüfung |
| KI | `src/ai/` | Vier Stufen, `solve(state)` für Rätsel, Web Worker |
| Oberfläche | `src/ui/` | Spielfeld, Bildschirme, Formeditor, Optik |
| Texte | `src/i18n/` | `de.json`, `en.json` |
| Plugin | `src/plugin/` | Plugin für den Kern |
| Worker | `src/worker.js` | Kern plus Plugin |
| Assets | `public/` | Schriften (WOFF2), Icons, Service Worker (cache-first; nach einem Update lädt `app.js` einmal neu, nur auf Seiten ohne laufenden Zustand). Er übernimmt eine Version nur, wenn jede Datei zu ihrem Fingerabdruck passt. `tools/assemble.mjs` schreibt die Fingerabdrücke in `dist/sw.js` (Regel: `truegames-core/docs/versionen.md`) |

Zustand und Speicher auf dem Gerät: siehe [spiel.md](spiel.md), Kapitel 6.

## 6. Laufzeitsicht

Die Abläufe für Anmeldung, Partie, Zug und Wiedereinstieg stehen in `truegames-core`, Kapitel 6. Das Spiel ergänzt:

1. Wenn ein Strich gesetzt wird, prüft das Regelmodul den Zug auf dem Gerät und zeichnet ihn sofort.
2. Online bestätigt der Server den Zug mit `moved`.
3. Wenn ein KI-Sitz dran ist, wartet die Oberfläche 0,4 bis 0,8 s (in einer Serie 0,13 bis 0,26 s) und zeichnet dann den KI-Zug.

Zwei Fenster: `known` in `src/ui/app.js` hält den gespeicherten Text der lokalen Partie, den dieses Fenster zuletzt gelesen oder geschrieben hat. Weicht der Speicher davon ab, hat ein anderes Fenster gespeichert. Dann schreibt dieses Fenster nicht. Es übernimmt die neuere Partie und sagt es. Im Hintergrund pausiert die KI. Prüfung: `test/e2e/fenster.mjs`.

## 7. Verteilungssicht

- Worker `kaesekaestchen` unter `kaesekaestchen.byoernn.workers.dev`, mit `GameRoom`, `Gate` und Service Bindings zu `truegames-id` und `truegames-diag`.
- `wrangler.toml` und `src/worker.js` wie in `truegames-core`, Kapitel 7.
- Workers Logs speichert unerwartete Fehler des Servers höchstens 7 Tage (`truegames-core`, `docs/betrieb.md`).
- Deploy über Cloudflare Workers Builds. Achtung: nur auf ausdrückliche Anweisung des Inhabers.

## 8. Querschnittliche Konzepte

- Sprachen, Datenschutz, Ab 13 und Missbrauchsschutz: wie in `truegames-core`, Kapitel 8.
- Barrierefreiheit und Touch: [spiel.md](spiel.md), Kapitel 3.
- Fortschritt für die TrueGames-App: [spiel.md](spiel.md), Kapitel 6.
- Zurück-Taste: `createNavigation()` aus dem Kern (Kapitel 8.12). Ansichten wechseln nur über `nav.go()`, nie über `location.hash = …`. Fenster mit der Klasse `overlay` liegen auch im Verlauf, „Zurück“ schließt sie. Test: `test/e2e/back.mjs`.
- Diagnose: `createDiag()` aus dem Kern, Schalter auf der Info-Seite oder `?diag=1`, Band mit Lauf-ID, Ende nach 24 Stunden. Regeln und Datenschutz: truegames-core/docs/diagnose.md.

## 9. Architekturentscheidungen

| Nr. | Datum | Entscheidung | Begründung |
| --- | --- | --- | --- |
| K1 | 22.12.2026 | Freie Feldformen aus Blöcken | Mehr Abwechslung in der Strategie |
| K2 | 22.12.2026 | Zugzwang als Standard, Aussetzen als Option | Klassisches Spiel als Standard |
| K3 | 22.12.2026 | Rückgängig als Option, Standard aus | Zum Üben |
| K4 | 22.12.2026 | SVG statt Canvas | 840 Striche bei 400 Kästchen sind unkritisch; einfacher barrierefrei |
| K6 | 22.12.2026 | Kein Build-Schritt: ES-Module direkt im Browser, Entwicklungs-Server `tools/serve.mjs` | Keine Abhängigkeiten, Regelmodul läuft unverändert in Browser, Worker und Node |
| K7 | 22.12.2026 | Schrift Patrick Hand (OFL 1.1), lokal als WOFF2 | Handschrift-Optik ohne Fremd-Host |
| K8 | 22.12.2026 | Version in `version.txt`; die Action `release.yml` legt Tag und Release an | Einheitliches Schema aller TrueGames-Repos; Tags entstehen nie von Hand |
| K9 | 22.12.2026 | Kern ohne Build über `/vendor/truegames-core/` | Der Browser lädt die ES-Module des Kerns direkt; der KI-Worker des Kerns lädt das Plugin über `pluginUrl` |
| K17 | 22.12.2026 | Anmeldung erscheint nur, wenn `/api/v1/auth/config` `enabled` meldet | Das Spiel läuft ohne `truegames-id` weiter; die Bindung im Worker schaltet die Anmeldung ein |
| K18 | 22.12.2026 | Gastplätze gehen beim Öffnen einer Partie automatisch ans Konto über (`claimAll`) | Keine Frage an die Person; ein Gastplatz gehört ohnehin dem Browser, der ihn hält |
| K15 | 22.12.2026 | Erfolge im Client aus beobachteten Zügen (`src/ui/progress.js`), nicht aus der Zugliste | Online kennt der Client nur die Sicht, nicht die Zugliste. Der Beobachter liegt pro Partie in `kk.v1.track`. |
| K16 | 22.12.2026 | Revanche online legt der Client des Gastgebers an; der alte Raum verteilt nur den Code | Kein Durable Object muss ein anderes anlegen; gleiche Begrenzungen im Gate wie jede neue Partie |
| K12 | 22.12.2026 | Cloudflare-Dateien ohne Bündeln: `tools/assemble.mjs` kopiert `public/`, `src/` und den Kern nach `dist/` (gleiche Pfade wie der Entwicklungs-Server) | Bleibt bei K6 (kein Build). Nur der Worker wird von Wrangler gebündelt. |
| K19 | 25.12.2026 | Speicherdatei im Konto: Format und Zusammenführen im Spiel, Ablage im Kern | Wunsch des Inhabers; dieselbe Datei dient dem Download. Zähler je Gerät, damit nichts doppelt zählt |
| K13 | 22.12.2026 | Online lokal über Miniflare im Entwicklungs-Server (`/api/*` und WebSocket weitergeleitet) | Online-Tests ohne Cloudflare-Konto und ohne Deploy |
| K14 | 22.12.2026 | KI in Workers: Knoten-Obergrenze statt Zeitbudget (tiefe Suche 3000, Paritätssuche 40 Knoten pro ms Budget) | `Date.now()` steht in Workers während einer Rechnung still. Ohne Grenze könnte ein KI-Zug das CPU-Limit sprengen. |
| K10 | 22.12.2026 | KI-Stufe 4: exakte Suche mit Beschneidung (nur Schließen oder Doppelkreuz, wenn schließbar) und exaktem Ketten-Blatt | Prüfung gegen die volle exakte Suche: in allen Testständen gleicher Wert; bis 34 freie Striche unter 300 ms |
| K11 | 22.12.2026 | Stärketest als Werkzeug (`npm run strength`), in `npm test` nur die Kurzfassung | Stufe 4 rechnet bis zu 300 ms je Zug; die 1200 Partien laufen auf mehreren Threads |
| K19 | 22.12.2026 | Diagnose nur über den Kern (`createDiag`), ohne eigene Erfassung im Spiel | Gleiche Schwärzung und gleiches Format wie alle TrueGames-Spiele |
| K5 | 22.12.2026 | Rätsel „Gewinne von hier aus“ als erstes Feature nach Version 1 | Wunsch des Inhabers |

## 10. Qualitätsanforderungen

Siehe Tests in [spiel.md](spiel.md), Kapitel 7.

## 11. Risiken und technische Schulden

| Risiko | Gegenmaßnahme |
| --- | --- |
| Kern-Repo öffentlich (seit 22.12.2026) | Jeder kann den Kern lesen | Keine Geheimnisse im Repo; Lizenz bleibt `UNLICENSED`. Workers Builds installiert den Kern ohne Zugangsdaten. |
| Der Kern ist noch nicht gebaut | M2 baut den Kern mit `LocalRoom` zuerst; das Spiel läuft lokal, bevor es online geht |
| KI-Stufe 4 zu langsam auf alten Handys | Zeitbudget 300 ms; bricht die Suche ab, zieht Stufe 3 mit der Restzeit |
| Stufe 3 und 4 bewerten Abzweigungen nur genähert | Stärketest; exakte Suche übernimmt im Endspiel |

## 12. Glossar

Allgemeine Begriffe stehen im Glossar von `truegames-core`. Begriffe des Spiels:

| Begriff | Bedeutung |
| --- | --- |
| Kästchen | Ein Block des Feldes |
| Strich | Eine Rasterkante am Feld, die eine Person setzt |
| Feld | Menge der Kästchen einer Partie, frei geformt |
| Extrazug | Weiterer Zug nach dem Schließen eines Kästchens |
| Aussetzen | Kein Strich in diesem Zug, nur ohne Zugzwang |
| Zugzwang | Option: Man muss einen Strich setzen |
| Kette | Folge von Kästchen, die nacheinander schließbar sind |
| Doppelkreuz | Zwei Kästchen am Kettenende liegen lassen, um die Kontrolle zu behalten |
