# Änderungen

## 0.15.4 – 31.12.2026

- Behoben: Mit zwei offenen Fenstern konnte ein altes Fenster eine laufende Partie mit seinem älteren Stand überschreiben. Jetzt übernimmt das Fenster den neueren Stand und sagt es.

## 0.15.3 – 28.12.2026

- Unerwartete Fehler auf dem Server der Online-Partien werden jetzt höchstens 7 Tage gespeichert, damit sie sich finden lassen. Der Datenschutztext nennt, was dabei gespeichert wird.
- Kern auf truegames-core 0.14.2 angehoben.

## 0.15.2 – 28.12.2026

- Online-Partien: Scheitert der Start an einem Fehler im Spiel, sagt die Meldung das jetzt auch. Bisher stand dort „Ungültige Anfrage“. Freie Plätze bleiben für Gäste offen.
- Kern auf truegames-core 0.14.1 angehoben.

## 0.15.1 – 28.12.2026

- Bei einem Fehler im Spiel selbst erscheint in Online-Partien eine eigene Meldung statt „Dieser Zug geht nicht“.
- Kern auf truegames-core 0.14.0 angehoben.

## 0.15.0 – 26.12.2026

- Zurück-Taste des Handys: Sie schließt jetzt zuerst ein offenes Fenster, zum Beispiel Rückfrage, Menü der Partie oder Ergebnis. Danach führt sie eine Ebene höher.
- Kern auf truegames-core 0.13.0 angehoben.

## 0.14.2 – 26.12.2026

- Zurück-Taste des Handys: Sie führt von jeder Seite eine Ebene höher. Auf der Startseite landet sie nicht mehr auf einer alten Seite. In der TrueGames-App erscheint dort „Weiterspielen oder beenden“.

## 0.14.1 – 25.12.2026

- Gelöschte Spielstände kommen nicht mehr zurück, wenn nach „Alle Daten löschen“ ein anderes Gerät mit dem alten Stand abgleicht.

## 0.14.0 – 25.12.2026

- Spielstand im Konto: Wer angemeldet ist, hat Erfolge, Zahlen, Tagesaufgabe und eigene Formen auf allen Geräten. Die Stände werden zusammengeführt, nichts zählt doppelt. Unter „Info“ lässt sich das ausschalten; dann löscht der Server die Datei.
- Spielstand als Datei speichern und laden (Seite „Info“), auch ohne Anmeldung und in der TrueGames-App.
- „Alle Daten löschen“ löscht auch den Spielstand im Konto.
- Kern v0.10.0.

## 0.13.4 – 25.12.2026

- Zoomen: Die Stelle zwischen den Fingern bleibt dort, und das Feld lässt sich nicht mehr aus dem Bild schieben.
- Bei engen Feldern sagt das Spiel einmal, dass man mit zwei Fingern zoomen kann. Die Regeln erklären es auch.
- Formeditor: Schnelles Malen lässt keine Lücken mehr.

## 0.13.3 – 25.12.2026

- Ein Tipp auf einen Knopf direkt nach einem Wisch auf dem Feld geht nicht mehr verloren, auch im Formeditor.
- Kopfzeile: Lange Namen werden gekürzt, statt den eigenen Namen oder den Punktestand aus dem Bild zu schieben.

## 0.13.2 – 25.12.2026

- Eine laufende Partie übersteht jetzt auch ein Update, das die Regeln ändert, lokal und online.
- Kern v0.9.0.

## 0.13.1 – 25.12.2026

- Herz, Pfeil und andere Vorlagen sowie eigene Formen bleiben im Hochformat aufrecht. Nur Zufallsformen und Rechtecke drehen sich passend zum Bildschirm.
- Kern v0.8.1.

## 0.13.0 – 25.12.2026

- Tagesaufgabe: jeden Tag eine Form, für alle gleich, gegen „Kettenkenner“. Bestwert des Tages, Serie in Tagen, Ergebnis zum Teilen. Ohne Server, alles entsteht aus dem Datum.
- KI Stufe 3 sucht mit fester Knotenzahl statt nach der Uhr und zieht so auf jedem Gerät gleich. Die Stärke bleibt (79 % gegen Stufe 2).
- Start: „Regeln“ und „Info“ stehen nebeneinander.

## 0.12.0 – 24.12.2026

- Ein Stift in der Farbe der Person zeichnet jeden Strich. Tinte mit wechselnder Dicke, Papier mit Körnung und Licht.
- Größeres Feld: Die Form dreht sich passend zum Bildschirm. Im Querformat stehen Namen, Status und Knöpfe links.
- Start mit einem kleinen Feld, das sich von selbst spielt.
- Codefeld, Häkchen und Bildzeichen im Heftstil gezeichnet, ohne Emoji. Der Knopf zum Zeichnen einer Form hat jetzt einen Namen für Screenreader.

## 0.11.0 – 24.12.2026

- „Sofort spielen“ auf dem Start: ein Tipp bis zur Partie, Zufallsform gegen die zuletzt gewählte KI-Stufe. Läuft schon eine Partie, fragt das Spiel vorher.
- Neue Partie: Regeln sind eingeklappt, eine Zeile nennt die aktuelle Wahl. „Los geht's“ und Fehlermeldungen bleiben unten sichtbar.

## 0.10.0 – 24.12.2026

- Klänge: Stiftstrich, Kästchen mit steigender Tonhöhe je Kette, Sieg, Niederlage und Gleichstand. Im Browser erzeugt, ohne Dateien. Schalter „Klänge“ auf der Info-Seite und im Menü der Partie, Standard an.
- Kästchen füllen sich Zug um Zug mit Schraffur, der Punktestand hüpft, ab zwei Kästchen in Folge zählt „+2“, „+3“ … mit.
- KI-Serien laufen zügig (0,13 bis 0,26 s je Kästchen) statt im Takt der Denkpause; der Status nennt die Serie.
- Partieende: Das volle Feld bleibt 1,5 s sichtbar, die Kästchen des Siegers hüpfen, dann kommt das Ergebnis mit Stempel. „Du gewinnst!“, wenn nur eine Person am Gerät spielt.
- Vibration je Ereignis verschieden. Punktestand als Marke neben dem Namen.

## 0.9.0 – 24.12.2026

- KI „Kettenkenner“ (Stufe 3) beherrscht Ringe: Sie teilt die letzten vier Kästchen in der Mitte und behält so die Kontrolle. Mit vorgezeichnetem Rand, dem Standard, gewinnt sie jetzt 79 % statt 46 % gegen „Sammler“ (2000 bzw. 1000 Partien, 24 Kästchen), ohne Rand 88 % statt 77 %. „Rechenmeister“ bleibt mit 80 % vor ihr.
- Stärketest `npm run strength` prüft jedes Paar mit und ohne vorgezeichneten Rand und verteilt die Partien auf mehrere Threads.

## 0.8.2 – 23.12.2026

- Wischen von Punkt zu Punkt: Die Richtung ab dem Startpunkt bestimmt den Strich. Vorher gewann am Zielpunkt oft ein Nachbarstrich. Liegt dort schon ein Strich oder ist die Richtung zu schräg, setzt das Wischen nichts.
- Zwei Finger setzen auch dann keinen Strich mehr, wenn nach dem Zoomen ein Finger liegen bleibt.
- Online: Ein unbekannter oder abgelaufener Code meldet sich sofort, mit Knopf „Zum Start“. Ohne Verbindung gibt es „Noch einmal versuchen“. Ein unvollständiger Code zeigt am Eingabefeld, was fehlt.
- Neue Partie: Rückfrage, bevor sie eine laufende lokale Partie mit mindestens einem Zug ersetzt.

## 0.8.1 – 23.12.2026

- Kern 0.8.0: „Datei speichern“ im Diagnose-Band nutzt `saveFile`. In der TrueGames-App ab Version 0.7.0 öffnet sich „Speichern unter“, im Browser startet ein Download.

## 0.8.0 – 22.12.2026

- Diagnose (truegames-core 0.6.0, docs/diagnose.md): Schalter „Diagnose“ auf der Info-Seite und `?diag=1` in der Adresse. Solange sie läuft, zeigt ein Band oben die Lauf-ID mit „Datei speichern“ und „Beenden“. Einträge gehen über `/api/v1/diag` an `truegames-diag`; in der TrueGames-App zusätzlich an die App. Datenschutztext ergänzt.
- Kern v0.6.0. Service Binding `DIAG` in `wrangler.toml`.

## 0.7.2 – 22.12.2026

- Kern v0.5.2: In der TrueGames-App springt die Anmeldung jetzt per App-Link zurück in die App. Vorher öffnete sich das Spiel danach im Browser-Tab, und die Anmeldung galt nur dort.

## 0.7.1 – 22.12.2026

- Selbst-Neuladen nach einem Update: Übernimmt ein neuer Service Worker, lädt das Spiel einmal neu. Auf Startseite, „Meine Partien“, Regeln und Info sofort, sonst beim nächsten Wechsel auf eine dieser Seiten. Nie mitten in einer Partie, im Formeditor oder bei der Anmeldung. Beim Zurückkehren zur Seite prüft das Spiel auf Updates.

## 0.7.0 – 22.12.2026

- Kern v0.5.0: Benutzername aus dem TrueGames-Konto. Käsekästchen füllt damit den Namen für neue Partien und beim Beitreten vor. Man kann ihn pro Partie ändern, so wie Gäste ihren Namen eintippen.
- Startseite: „Du bist angemeldet als …“, ohne Benutzername ein Tipp zur Kontoseite. Beim Start holt das Spiel den aktuellen Namen.

## 0.6.2 – 22.12.2026

- Kern v0.4.3: Auch Partien mit Anmeldung enden nach 7 Tagen ohne Zug. Texte zur Anmeldung angepasst.

## 0.6.1 – 22.12.2026

- Anmeldung eingeschaltet: Service-Bindung an `truegames-id` und `ID_URL` in `wrangler.toml`. Secrets `SESSION_SECRET` und `TG_SALT` sind in Cloudflare gesetzt. Zum Start gibt es nur Passkeys.

## 0.6.0 – 22.12.2026

- M3a im Spiel, Kern v0.4.1: Anmeldung über `truegames-id` (Weiterleitung mit PKCE, Rücksprung `#/anmeldung`), Anmelden mit Code für die App, Abmelden, Link zur Kontoseite.
- Angemeldet: Online-Plätze gelten auf allen Geräten. Gastplätze dieses Browsers gehen beim Öffnen der Partie ans Konto über. „Meine Partien“ zeigt auch Partien von anderen Geräten. Partien nur mit Angemeldeten verfallen nicht nach 7 Tagen.
- Lobby: Hinweis auf Gast-Partie mit Knopf „Anmelden“. Datenschutzhinweis um die Anmeldung ergänzt.
- Die Anmeldung erscheint erst, wenn der Worker an `truegames-id` gebunden ist (`/api/v1/auth/config`). Bis dahin bleibt alles wie in 0.5.2.
- E2E-Test `test/e2e/auth.mjs` mit nachgebautem `truegames-id`.

## 0.5.2 – 22.12.2026

- Vorgezeichneter Rand als durchgehende Linie: gerade Stücke zusammengefasst, Ecken ohne Bruch. Die gestrichelte Umrisslinie entfällt, wenn der Rand vorgezeichnet ist.

## 0.5.1 – 22.12.2026

- Neue Option „Rand vorgezeichnet“ (Standard an): Striche am Umriss und an Löchern sind ab Start gezogen. Ein Eckkästchen braucht nur noch zwei Striche.
- Plugin 1.1.0. Gespeicherte und laufende Partien ohne diese Option spielen unverändert weiter.

## 0.5.0 – 22.12.2026

- M5 (Teil 1, ohne Anmeldung), Kern v0.3.1.
- Revanche online: Der Gastgeber legt sie an (neue oder gleiche Form), Gäste nehmen sie mit einem Tipp an und behalten ihren Platz.
- Kurzreaktionen online: 8 feste Texte, Anzeige über dem Feld.
- „Meine Partien“ (`#/partien`): lokale Partie und Online-Partien mit „Du bist dran“, „Warten auf …“, „Lobby“, „Beendet“. Verschwundene Partien fallen heraus. „Mit Code beitreten“ auf Start und in „Meine Partien“.
- Statuszeile „Du bist dran“, wenn genau ein Platz an diesem Gerät sitzt.
- Erfolge und Zahlen (`kk.v1.stats`) und die Kopie für die TrueGames-App (`truegames.progress` v1). Neue Erfolge stehen im Ergebnis. Die Datei besteht `tools/check-progress.mjs` des Katalogs.
- Datenschutzhinweis für Online-Partien im Info-Bildschirm. „Alle Daten löschen“ entfernt auch die Platz-Schlüssel.
- Härtung: Sicherheits-Header (`public/_headers`: CSP, nosniff, Referrer-Policy, Permissions-Policy, COOP).

## 0.4.0 – 22.12.2026

- M4: Online-Partien ohne Anmeldung (Kern v0.2.0). Sitzart „Einladen“; mit ihr legt „Online-Partie anlegen“ eine Partie auf dem Server an.
- Lobby mit Code und Einladungslink (Teilen oder Kopieren), Beitritt als Gast mit Namen, Gastgeber entfernt Plätze und startet. Freie Plätze übernimmt die KI Sammler.
- Online-Partie im selben Spielfeld; Anzeige bei Verbindungsabbruch, Gastgeber markiert abwesende Personen als aufgegeben. Startseite listet die letzten Online-Partien.
- Worker (`src/worker.js`), `wrangler.toml` und `tools/assemble.mjs` für Cloudflare. Kein Deploy.
- Entwicklungs-Server startet den Worker in Miniflare: Online-Partien lokal ohne Cloudflare-Konto.
- KI begrenzt in Cloudflare Workers die Suche über die Knotenzahl, weil dort `Date.now()` während einer Rechnung stillsteht.
- Tests: Online-E2E mit zwei Browsern (`npm run e2e`).

## 0.3.0 – 22.12.2026

- M3: KI-Stufen 3 (Kettenkenner) und 4 (Rechenmeister).
- Kettenkenner: zerlegt das Endspiel in Ketten und Ringe, bewertet es exakt (Berlekamp), spielt das Doppelkreuz und sucht in der sicheren Phase um die Kontrolle.
- Rechenmeister: exakte Alpha-Beta-Suche mit Transpositionstabelle bis 34 freie Striche (zwei Personen, Zugzwang), sonst exakt bis 14 (zwei Personen) bzw. 10 (mehr Personen) freie Striche.
- Stärketest (`npm run strength`, je 200 Partien): Stufe 2 gegen 1: 95 %, 3 gegen 2: 80,5 %, 4 gegen 3: 83 %. Kein Zug länger als 312 ms.

## 0.2.0 – 22.12.2026

- M2: Partien laufen über den TrueGames-Kern (`LocalRoom`).
- Sitztyp „KI“ mit Stufe 1 (Kritzler) und 2 (Sammler); die KI rechnet im Web Worker.
- Plugin für den Kern (API 1), besteht das Testkit.
- Gespeicherte Partien aus 0.1.0 werden verworfen (neues Speicherformat).

## 0.1.0 – 22.12.2026

- M1: Regeln, Feldformen (Vorlagen, Zufall, Formeditor), Spielfeld in Karopapier-Optik, Touch, Tastatur, Deutsch und Englisch.
- Lokal zu mehreren an einem Gerät spielbar, offline als PWA.
