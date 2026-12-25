# Käsekästchen – Spielbeschreibung

Stand: 25.12.2026 · Status: abgenommen (M0) · Schreibregeln: [schreibregeln.md](schreibregeln.md)

Käsekästchen ist das erste Spiel auf dem TrueGames CoreService. Es ist ein offline spielbares Web-Spiel in Karopapier-Optik für beliebig viele Personen auf frei geformten Feldern. Diese Datei beschreibt das Spiel. Die Architektur des Spiels steht in [architektur.md](architektur.md). Kern, Anmeldung und Protokoll beschreibt die [Architektur von truegames-core](https://github.com/byoernn/truegames-core/blob/main/docs/architektur.md).

Quellen: Ideen-Dokument „TrueGames Spielideen“ (A. Käsekästchen, Online spielen), Repo `truegames-catalog`.

## 1. Regeln, Feldformen und Optionen

Gespielt wird auf einem Feld aus Blöcken (Kästchen) auf Karopapier, das jede beliebige Form haben kann. Wer dran ist, zieht einen Strich zwischen zwei benachbarten Punkten. Wer ein oder zwei Kästchen schließt, bekommt sie und zieht noch einmal. Standardmäßig gilt Zugzwang: Man muss einen Strich setzen, und die Partie endet, wenn alle Kästchen vergeben sind. Ohne Zugzwang darf man auch aussetzen; dann endet die Partie zusätzlich, wenn alle noch spielenden Personen nacheinander einmal ausgesetzt haben.

### Regeln im Detail

1. **Reihenfolge:** reihum in Sitzreihenfolge. Wer beginnt, wird gelost (Option: Sitz 1).
2. **Striche:** Jede Rasterkante, die an mindestens ein Kästchen des Feldes grenzt, ist ein möglicher Strich. Ein Strich zählt immer für alle Kästchen, an die er grenzt: Liegt er zwischen zwei Feldkästchen, gilt er für beide und kann beide auf einmal schließen. Nur auf dem Umriss der Form oder am Rand eines Lochs grenzt er an ein einziges Feldkästchen, weil auf der anderen Seite kein Kästchen zum Feld gehört.
   **Rand vorgezeichnet** (Option, Standard an): Diese Randstriche sind ab Start gezogen und gehören niemandem. Ein Eckkästchen braucht dann nur noch zwei Striche. So kommt das Spiel schneller zum ersten Kästchen. Wunsch des Inhabers vom 22.12.2026.
3. **Extrazug:** Schließt ein Strich mindestens ein Kästchen, ist dieselbe Person sofort wieder dran.
4. **Aussetzen** (nur ohne Zugzwang): Statt eines Strichs darf man aussetzen, auch im Extrazug. Setzen alle noch spielenden Personen nacheinander einmal aus, ohne dass dazwischen ein Strich fällt, endet die Partie. Noch offene Kästchen bleiben leer.
5. **Zugzwang** (Option, Standard an): Wer dran ist, muss einen Strich setzen; Aussetzen ist nicht erlaubt. Ob man ein offenes Kästchen schließt oder liegen lässt, entscheidet man weiterhin selbst. Die Partie endet dann erst, wenn alle Kästchen vergeben sind. Das ist das klassische Käsekästchen.
6. **Kein Zeitlimit:** Die Partie wartet, bis die Person am Zug zieht oder aussetzt.
7. **Ende und Rang:** Rang nach Kästchenzahl, Gleichstand teilt den Rang.
8. **Aufgeben:** Wer aufgibt, wird übersprungen und zählt beim Aussetzen-Ende nicht mehr mit. Seine Kästchen bleiben in der Wertung („aufgegeben“). Online kann der Gastgeber einen abwesenden Sitz jederzeit als aufgegeben markieren.
9. **Rückgängig** (Option, Standard aus): Zum Üben. Lokal nimmt „Rückgängig“ Züge zurück bis zum letzten eigenen Zug, auch KI-Züge dazwischen. Online nimmt man nur den eigenen letzten Zug zurück, solange danach niemand anderes gezogen hat. Partien mit Rückgängig zählen nicht für den KI-Fortschritt.

**Wirkung des Aussetzens:** Im klassischen Spiel muss irgendwann jemand eine lange Kette öffnen. Mit Aussetzen kann das jede Person verweigern. Bleiben nur Züge übrig, die Kästchen verschenken, endet die Partie oft durch eine Runde Aussetzen: Wer vorne liegt, setzt aus, wer hinten liegt, muss etwas riskieren. Das klassische Doppelkreuz-Endspiel tritt damit seltener auf; das ist so gewollt. Darum ist Aussetzen eine Variante: Standard bleibt das klassische Spiel mit Zugzwang.

### Feldformen

Ein Feld ist eine Menge von Blöcken auf einem Raster bis 24×24. Die Blöcke müssen über Kanten zusammenhängen, Löcher sind erlaubt. Mindestens 4, höchstens 400 Kästchen.

| Weg zur Form | So funktioniert es |
| --- | --- |
| Vorlage | Quadrat, Rechteck, Kreuz, Herz, Ring mit Loch, Treppe, Hantel, Stern, Pfeil, Rahmen; auf Zielgröße skaliert |
| Zufall | Die Form wächst Block für Block vom Mittelpunkt aus, auf Wunsch spiegelsymmetrisch und mit Löchern. Würfeln, bis sie gefällt |
| Zeichnen | Blöcke auf Karopapier antippen oder überwischen, Radierer nimmt sie weg. Eigene Formen werden auf dem Gerät gespeichert |

Zielgröße: etwa 12 Kästchen pro Person (24 zu zweit, 48 zu viert, 96 zu acht, 144 zu zwölft). Ein Regler wählt klein (8 pro Person), normal (12) oder groß (18). Gezeichnete Formen behalten ihre Größe. Die Form wird auf dem Gerät und auf dem Server geprüft: zusammenhängend, Grenzen eingehalten, mindestens ein Kästchen pro Person.

### Optionen

| Option | Werte | Standard |
| --- | --- | --- |
| Form | Vorlage, Zufall, eigene Form | Zufall |
| Größe | klein, normal, groß (nicht bei eigener Form) | normal |
| Zugzwang (kein Aussetzen) | an, aus | an |
| Rand vorgezeichnet | an, aus | an |
| Rückgängig (zum Üben) | an, aus | aus |
| Erste Person | Los, Sitz 1 | Los |
| Kästchen markieren | Schraffur, Anfangsbuchstabe (pro Gerät) | Schraffur |
| Höchstzahl Personen | lokal 16, online 12 | – |

## 2. Bildschirme und Abläufe

Es gibt nur einen Weg, eine Partie anzulegen: „Neue Partie“. Jeder Sitz bekommt dort einen Typ. Gibt es mindestens einen Sitz „Einladen“, wird die Partie online angelegt, sonst läuft sie lokal ohne Netz. Spielfeld, Ergebnis und Revanche sind in beiden Fällen dieselben. Das Spiel ist eine Seite mit Hash-Routen, damit Codes nicht in Server-Logs landen.

| Bildschirm | Route | Inhalt |
| --- | --- | --- |
| Start | `#/` | Sofort spielen (Zufallsform gegen die zuletzt gewählte KI-Stufe) · Tagesaufgabe mit Bestwert und Serie · Neue Partie · Meine Partien („Du bist dran“) · Mit Code beitreten · Rätsel (ab M7) · Regeln · Info |
| Neue Partie | `#/neu` | Form (Vorlagen, Zufall, Zeichnen) mit Vorschau, Größe; darunter Sitzliste mit Farbe und Typ; Regeln eingeklappt mit Kurzfassung; „Los geht's“ bleibt unten sichtbar |
| Form zeichnen | `#/form` | Karopapier, Blöcke setzen und radieren, spiegeln, unter eigenem Namen speichern |
| Lobby (nur online) | `#/p/CODE` | Code groß, Link teilen, QR-Code (lokal erzeugt), Sitze füllen sich, Start durch Gastgeber |
| Spielfeld | `#/spiel/ID` bzw. `#/p/CODE` | Feld; oben Sitze mit Kästchenzahl und wer dran ist; Knopf „Aussetzen“ (nur ohne Zugzwang); Knopf „Rückgängig“ (nur mit Option); online Verbindungsanzeige und Kurzreaktionen |
| Ergebnis | über dem Feld | Rangliste, Revanche (gleiche Sitze, neue oder gleiche Form), Feld ansehen |
| Meine Partien | `#/partien` | laufende lokale und Online-Partien, online mit „Du bist dran“, „Warten auf …“, „Beendet“ |
| Regeln, Info | `#/regeln`, `#/info` | Regeln mit Animationen; Sprache (Deutsch, English), Anmelden und Abmelden, Konto verwalten (Link zu `truegames-id`), Altersangabe, Datenschutzhinweis, Lizenzen, Daten löschen |
| Anmeldung | `#/anmeldung` | Rücksprung von `truegames-id`; zeigt sonst „Anmelden“ und den Geräte-Code |

### Sitztypen

| Typ | Name | Wer zieht |
| --- | --- | --- |
| Hier | frei eintippbar (bis 16 Zeichen) | Mensch an diesem Gerät, auch mehrere Sitze an einem Gerät |
| KI | Stufe als Name, z. B. „KI Kettenkenner“ | lokal im Web Worker, online im Durable Object auf dem Server |
| Einladen | frei eintippbar beim Beitreten (bis 16 Zeichen) | Mensch auf einem anderen Gerät |

Vorbelegt: „Hier“ und „KI Stufe 2“. Mit + und − ändert man die Zahl der Sitze, ein Tipp auf den Typ wechselt ihn.

### Ablauf

1. Neue Partie: Form und Sitze wählen, „Los geht's“.
2. Ohne Einladen-Sitz direkt zum Spielfeld. Läuft schon eine lokale Partie mit mindestens einem Zug, fragt das Spiel vorher, ob sie ersetzt werden soll. Mit Einladen-Sitz wählt eine nicht angemeldete Person „Anmelden“ oder „Als Gast spielen“. Dann legt der Server die Partie an, die Lobby zeigt Code und Link. Start, sobald alle Einladen-Sitze belegt sind; der Gastgeber kann früher starten, leere Plätze werden dann KI.
3. Spielfeld: Wer dran ist, wird hervorgehoben, der Stift nimmt seine Farbe an. KI-Züge erscheinen mit 0,4–0,8 s Verzögerung, in einer Serie schneller.
4. Jede Partie wird nach jedem Zug gesichert (lokal im `localStorage`, online auf dem Server) und steht unter „Meine Partien“.

### Optik: Karopapier und Kuli

- Karopapier, 5-mm-Raster in Blaugrau, leichter Papierton, roter Heftrand. Punkte auf jedem zweiten Rasterkreuz, nur am Feld.
- Feldumriss leicht mit Bleistift vorgezeichnet, damit die Form sofort erkennbar ist.
- Striche als SVG-Pfade mit leichter Handzeichnung (deterministisches Zittern aus dem Strich-Index), kurze Zeichenanimation.
- Gewonnene Kästchen: Schraffur in der Farbe der Person, Winkel je Person verschieden; alternativ Anfangsbuchstabe in Handschrift.
- 12 Kuli-Farben (Blau, Rot, Grün, Schwarz, Lila, Orange, Türkis, Pink, Braun, Oliv, Grau, Gold), auf Kontrast geprüft. Ab 9 Personen oder per Einstellung zusätzlich eigenes Muster (Richtung, Kreuz, Punkte, Wellen). Mehr als 12 Personen lokal: Farben wiederholen sich mit anderem Muster.
- Freie Handschrift-Schrift (OFL), lokal als WOFF2.
- Dunkler Modus „Tafel“ nach Systemeinstellung.
- Kästchen füllen sich in 0,4 s mit Schraffur, der Punktestand hüpft. Ab zwei Kästchen in Folge steigt „+2“, „+3“ … aus dem Kästchen auf.
- Partieende: Das Feld bleibt 1,5 s sichtbar, die Kästchen des Siegers hüpfen nacheinander, der Rest verblasst kurz. Danach erscheint das Ergebnis, ein Sieg mit Stempel.
- Klänge (Schalter „Klänge“, Standard an): Stift beim Strich, gezupfter Ton beim Kästchen, je Kästchen einer Kette eine Stufe höher, eigene Tonfolge für Sieg, Niederlage und Gleichstand. Alles entsteht im Browser (`src/ui/sound.js`).
- Papier mit Licht von links oben und feiner Körnung (`public/grain.svg`). Striche bestehen aus zwei leicht versetzten Linien, so wechselt die Dicke wie bei Tinte. Ein Stift in der Farbe der Person fährt jeden neuen Strich entlang.
- Form passend drehen: Passt sie mit vertauschten Achsen mindestens 10 % größer ins Feld, zeigt das Spiel sie so. Das gilt nur für Zufallsformen, die Tagesaufgabe und Rechtecke; Vorlagen wie das Herz und eigene Formen bleiben aufrecht. Nur die Anzeige ändert sich, Strich-Nummern und Spielstand bleiben gleich. Beim Drehen des Handys wird neu entschieden.
- Querformat bis 500 px Höhe: Namen, Status und Knöpfe stehen links, das Feld nutzt die volle Höhe.
- Start: Ein kleines Feld spielt sich von selbst (`src/ui/demo.js`), bei „Weniger Bewegung“ steht es still.
- Eingabefelder, Häkchen und Bildzeichen sind im Heftstil gezeichnet (`src/ui/icons.js`), ohne Emoji.
- Rendering: SVG (bei 400 Kästchen rund 840 Striche, unkritisch).

## 3. Touch-Bedienung und Barrierefreiheit

Ein Strich wird beim Loslassen gesetzt, nicht beim Berühren: Der Finger wählt, die Vorschau leuchtet, Loslassen bestätigt.

**Gesten**

- Tippen: wählt den nächstgelegenen freien Strich, Vorschau in eigener Farbe, Loslassen setzt.
- Wischen von Punkt zu Punkt: Beginnt der Finger höchstens 0,4 Strichlängen neben einem Punkt, bestimmt nach 0,4 Strichlängen Weg die Richtung den Strich ab diesem Punkt. Über den Zielpunkt hinaus wischen ist erlaubt. Ist der Strich schon gesetzt oder die Richtung zu schräg (über etwa 35°), setzt das Wischen nichts.
- Abbrechen: Finger aus dem Feld oder weiter als 1,5 Strichlängen wegziehen, dann loslassen.
- Zwei Finger: zoomen und verschieben, setzt nie einen Strich, auch nicht mit dem Finger, der danach liegen bleibt. Die Stelle zwischen den Fingern bleibt dort, das Feld lässt sich nicht aus dem Bild schieben. Doppeltipp auf freie Fläche: Zoom zurücksetzen.
- Aussetzen (nur ohne Zugzwang) über den Knopf, mit kurzer Rückfrage, damit es nicht versehentlich passiert.

**Zielgrößen**

- Trefferzone eines Strichs ist die Raute zwischen seinen Punkten und den Mitten der angrenzenden Kästchen.
- Punktabstand unter 36 CSS-Pixel: Auf Touch-Geräten erscheint einmal pro Gerät der Hinweis auf das Zoomen. Unter 28 px schaltet sich „Zug bestätigen“ ein (Tippen wählt, Haken setzt). Die Einstellung gilt pro Gerät.

**Technik:** Pointer Events mit `touch-action: none`, läuft so auch in der Android-WebView. Vibration beim Setzen (10 ms), stärker beim Kästchen und mit der Kette, eigenes Muster am Ende; abschaltbar.

**Barrierefreiheit**

- Farbe nie einziges Merkmal: Muster, Anfangsbuchstabe, Name und Kästchenzahl in Textform.
- Tastatur: Pfeiltasten bewegen einen Strich-Cursor, Enter setzt, P setzt aus.
- Screenreader: Live-Region sagt jeden Zug an.
- `prefers-reduced-motion` schaltet Animationen ab.

## 4. KI-Stufen

Die KI ist in jeder Partie verfügbar, lokal und online, als beliebig viele Sitze. Vier Stufen; jede höhere kann alles der niedrigeren. Sie läuft lokal im Web Worker und online im Durable Object der Partie, nutzt dasselbe Regelmodul und hat 300 ms pro Zug. Sie arbeitet auf dem allgemeinen Graphen aus Strichen und Kästchen und kommt so mit jeder Feldform zurecht.

| Stufe | Name | Verhalten | Aussetzen |
| --- | --- | --- | --- |
| 1 | Kritzler | Setzt keine dritte Seite, solange es sichere Striche gibt; schließt Kästchen nur zu 50 % | ohne sichere Striche zu 50 % |
| 2 | Sammler | Wie 1, nimmt aber jedes schließbare Kästchen; muss sie öffnen, gibt sie die kürzeste Kette ab | immer, wenn kein sicherer Strich übrig ist |
| 3 | Kettenkenner | Erkennt Ketten und Ringe, spielt den Kontrollzug, wenn er sich lohnt (bei Ketten zwei, bei Ringen vier Kästchen liegen lassen), kämpft per Paritätsregel um die Kontrolle | liegt sie vorn, setzt sie aus; liegt sie hinten, öffnet sie die günstigste Kette |
| 4 | Rechenmeister | Wie 3; exakte Suche (Alpha-Beta, Transpositionstabelle): zu zweit mit Zugzwang bis 34 freie Striche, sonst bis 14 (zu zweit) bzw. 10 (mehr Personen) | normaler Zug in der Suche |

- **Mit Zugzwang** gibt es kein Aussetzen. Dann gilt das klassische Ketten-Endspiel: Irgendwer muss eine Kette öffnen, und Stufe 3 und 4 kämpfen per Doppelkreuz und Paritätsregel um die Kontrolle.
- **Mehr als zwei Personen:** Stufe 3 und 4 bewerten eigenen Gewinn minus besten Gewinn der nächsten Person; Stufe 4 rechnet dann bei höchstens 10 freien Strichen exakt.
- **Online:** Die KI rechnet im Durable Object der Partie. Laut Cloudflare darf ein Durable Object nach jeder eingehenden Nachricht bis zu 30 s CPU-Zeit nutzen, auch im Free-Plan; ein KI-Zug braucht höchstens 300 ms. Die KI zieht also auch, wenn niemand verbunden ist, und niemand kann KI-Züge fälschen.
- **Menschlich wirken:** 0,4–0,8 s Bedenkzeit; in einer Serie 0,13–0,26 s je Kästchen (nur lokal, online taktet der Server); Stufe 1 und 2 machen gelegentlich absichtlich schwächere sichere Züge.
- **Fortschritt:** höchste besiegte Stufe; zählt nur, wenn ein Mensch allein gegen mindestens eine KI spielt und Rückgängig aus ist.
- **Mit vorgezeichnetem Rand** (Standard) entstehen fast nur Ringe, auch mit Abzweigungen. Abzweigungen bewertet Stufe 3 näherungsweise: Jeder Arm zählt als Kette.
- **Stärketest:** Jede Stufe spielt 200 Partien gegen die nächstniedrigere, je einmal mit und ohne vorgezeichneten Rand (Zufallsformen mit 24 Kästchen, abwechselnder Beginn); erwartet je Paar mindestens 70 % Siege.

## 5. Online-Partien

Den Ablauf beschreibt [Architektur von truegames-core](https://github.com/byoernn/truegames-core/blob/main/docs/architektur.md), Kapitel 6. Für Käsekästchen gilt zusätzlich:

- Vor dem Verbinden fragt das Spiel den Server, ob es die Partie gibt. Bei unbekanntem oder abgelaufenem Code erscheint „Diese Partie gibt es nicht (mehr)“, ohne Verbindung „Noch einmal versuchen“.
- Online spielt man angemeldet oder als Gast. Als Gast reicht der Einladungslink, ohne Konto und ohne App. Ein Gastsitz gilt nur auf diesem Gerät.
- Kein Zeitlimit. Wer offline ist, wird nicht übersprungen. „Meine Partien“ zeigt, wo man dran ist.
- Der Gastgeber kann einen abwesenden Sitz jederzeit als aufgegeben markieren. Seine Kästchen bleiben.
- Kurzreaktionen: „Gut gespielt!“, „Oh nein!“, „Glück gehabt!“, „Hmm …“, „Schneller Zug!“, „Danke!“, „Revanche?“, „Viel Glück!“.
- Rückgängig online (nur mit Option): den eigenen letzten Zug zurücknehmen, solange danach niemand anderes gezogen hat.
- Ende-Gründe: `filled` (alle Kästchen vergeben), `allPassed` (eine Runde Aussetzen), `lastStanding` (nur noch eine Person).
- Höchstens 12 Personen online, 16 lokal.

## 6. Plugin und Daten

### Zustand

```js
{
  w: 9, h: 7,                  // umgebendes Raster
  cells: 'Base64-Bitmaske',    // welche Blöcke zum Feld gehören
  edges: [-1, 0, 2, ...],      // Besitzer je möglichem Strich (-1 = frei), nur Kanten am Feld
  boxes: [-1, 1, ...],         // Besitzer je Feld-Kästchen
  order: [0, 1, 2],            // Sitzreihenfolge
  turn: 1,                     // Sitz am Zug
  out: [],                     // ausgeschiedene Sitze
  passStreak: 0,               // Aussetzer in Folge seit dem letzten Strich
  zugzwang: true,              // Standard; false = Aussetzen erlaubt
  undo: false                  // Option Rückgängig
}
// Züge: { e: 17 } oder { pass: true }
```

### Gerät (`localStorage`)

| Schlüssel | Inhalt |
| --- | --- |
| `kk.v1.settings` | Anzeige, Ton, Vibration, Zug bestätigen, Muster, zuletzt benutzte Namen |

Namen pro Partie: Jede Person gibt für jede Partie einen Namen ein, auch Gäste über den Einladungslink. Mit Anmeldung füllt das Spiel den Benutzernamen aus dem TrueGames-Konto vor; sonst den zuletzt benutzten Namen.
| `kk.v1.local` | Laufende lokale Partien (Zustand, Zugliste) |
| `kk.v1.session` | Sitzungs-Token der Anmeldung |
| `kk.v1.guest` | Sitz-Schlüssel der eigenen Gastsitze, pro Partie-Code |
| `kk.v1.online` | Bekannte Online-Partien; beim Gastgeber dazu Stand, Zugliste und Prüfsumme |
| `kk.v1.lang` | Gewählte Sprache |
| `kk.v1.shapes` | Eigene Formen |
| `kk.v1.stats` | Höchste besiegte KI-Stufe, Zahlen, Zeitpunkte der Erfolge |
| `kk.v1.daily` | Tagesaufgabe: letzter Tag, Bestwert, Kästchen der Form, Serie |
| `kk.v1.device` | Zufällige Kennung des Geräts für die Speicherdatei |
| `kk.v1.sync` | Abgleich mit dem Konto: Pseudonym, schon abgeglichen, Kennung der Datei, ausgeschaltet |
| `kk.v1.dailyTry` | Zähler der Versuche, damit jeder als eigene Partie zählt |
| `kk.v1.puzzles` | Ab M7: gelöste Rätsel |
| `truegames.progress` | Fortschritt für die TrueGames-App |

### Speicherdatei (ab 0.14.0)

Eine JSON-Datei enthält Erfolge, Zahlen, Tagesaufgabe und eigene Formen (`src/ui/savefile.js`). Einstellungen und laufende Partien gehören nicht dazu. Auf der Seite „Info“ lässt sich die Datei speichern und laden. Wer angemeldet ist, hat dieselbe Datei im Konto. Der Kern legt sie ab, ohne den Inhalt zu lesen (`truegames-core/docs/architektur.md`, Kapitel 8.11).

- **Format:** `app: "kaesekaestchen"`, `v: 1`, dazu `file` (zufällige Kennung der Datei im Konto), `devices`, `best`, `unlocked`, `online`, `daily` und `shapes`. Ändert sich die Bedeutung eines Felds, steigt `v`. Eine ältere Version fasst eine neuere Datei nicht an.
- **Zusammenführen:** Laden ersetzt nichts, es ergänzt. Partien, Siege und Kästchen stehen in der Datei je Gerät und werden addiert. Bestwerte: der höhere. Erfolge: das frühere Datum. Formen: beide. Tagesserie: läuft weiter, wenn gestern auf dem einen und heute auf dem anderen Gerät gespielt wurde.
- **Zeitpunkt:** beim Start, nach der Anmeldung, nach jeder Partie und nach dem Zeichnen einer Form (`src/ui/sync.js`). Ohne Netz bleibt der Stand auf dem Gerät und geht später mit.
- **Ausschalten:** Der Schalter „Spielstand im Konto speichern“ löscht die Datei auf dem Server. Das Gerät behält seinen Stand. Andere Geräte merken das beim nächsten Abgleich und laden sie nicht wieder hoch, auch wenn inzwischen eine neue Datei mit anderer Kennung im Konto liegt.
- **Alle Daten löschen** löscht zuerst die Datei auf dem Server, dann das Gerät. Ohne Netz passiert nichts. Andere Geräte behalten ihren Stand.
- **Anderes Konto auf demselben Gerät:** Das Spiel fragt, ob der Stand ins neue Konto kommt.

### Fortschritt für die TrueGames-App (`truegames.progress` v1)

Das Spiel schreibt `localStorage['truegames.progress']` im Format v1. Maßgeblich sind `docs/progress.md`, `schema/progress.v1.schema.json` und `tools/check-progress.mjs` im Repo `truegames-catalog`. Die wichtigsten Regeln von dort:

- Pflicht ist nur `v: 1`. Optional sind `updatedAt`, `xp`, `level`, `levelTitle`, `achievements` (alle Erfolge, auch gesperrte, höchstens 200) und `stats` (höchstens 10).
- Texte sind `{ de, en }`, je höchstens 60 Zeichen. `unlockedAt` ist der Zeitpunkt des ersten Erreichens und liegt nie in der Zukunft.
- Höchstens 64 KB. Ist die Datei an einer Stelle falsch, ignoriert die App sie ganz.
- Die App liest nur beim Pausieren und am Ende einer Sitzung und schreibt nie selbst.

Käsekästchen nutzt kein `xp` und kein `level`, nur Erfolge und Zahlen. Es schreibt die Datei bei jedem Speichern des eigenen Spielstands neu. Den Zeitpunkt des ersten Erreichens merkt es sich in `kk.v1.stats`.

| Erfolg (`id`) | Deutsch | Englisch |
| --- | --- | --- |
| `ki_1` | Besiege den Kritzler | Beat the Scribbler |
| `ki_2` | Besiege den Sammler | Beat the Collector |
| `ki_3` | Besiege den Kettenkenner | Beat the Chain Expert |
| `ki_4` | Besiege den Rechenmeister | Beat the Calculator |
| `form_zufall` | Gewinne auf einer Zufallsform | Win on a random shape |
| `form_eigen` | Gewinne auf einer selbst gezeichneten Form | Win on a shape you drew |
| `doppelkreuz` | Gewinne mit einem Doppelkreuz | Win with a double-cross |
| `kette_10` | Schließe 10 Kästchen in einem Zug | Close 10 boxes in one turn |
| `runde_8` | Spiele eine Partie mit 8 oder mehr Personen | Play a game with 8 or more players |
| `online_1` | Spiele deine erste Online-Partie zu Ende | Finish your first online game |
| `heft_1` … `heft_4` (ab M7) | Löse alle Rätsel im Heft 1 … 4 | Solve all puzzles in book 1 … 4 |
| `tag_7` (ab M7) | Löse 7 Tagesrätsel | Solve 7 daily puzzles |

| Zahl (`stats`) | Bezeichnung de / en |
| --- | --- |
| `partien` | Partien / Games |
| `siege` | Siege / Wins |
| `kaestchen` | Kästchen gesamt / Boxes total |
| `hoechste_ki` | Höchste besiegte KI-Stufe / Highest AI beaten |
| `laengste_kette` | Längste Kette in einem Zug / Longest chain in one turn |
| `raetsel` (ab M7) | Gelöste Rätsel / Puzzles solved |
| `sterne` (ab M7) | Sterne / Stars |

Partien, in denen jemand Rückgängig benutzt hat, zählen für keinen Erfolg und keine Zahl außer `partien`. Ein Sieg zählt nur gegen andere: Sitzen alle Plätze an diesem Gerät, zählt kein Sieg. Doppelkreuz heißt: Der Zug schließt kein Kästchen, obwohl eines schließbar war, und lässt ein Kästchenpaar übrig, das die Gegenseite mit einem Strich nehmen kann. Die Erfolge für Rätsel stehen erst ab M7 in der Datei, damit Version 1 keine unerreichbaren Erfolge zeigt. Vor jedem Release prüft `tools/check-progress.mjs` eine Beispieldatei aus dem Spiel.

## 7. Repo, Katalog und Tests

### Repo `kaesekaestchen`


```
src/rules/    Regelmodul (rein): Kanten am Feld, Zug, Aussetzen, Ende
src/shapes/   Vorlagen, Zufallsgenerator, Prüfung
src/ai/       KI-Stufen, Web Worker
src/ui/       Spielfeld, Bildschirme, Formeditor, Optik
src/i18n/     de.json, en.json (alle Texte)
src/plugin/   Plugin für den Kern
src/worker.js Einstieg: Kern + Plugin
docs/         spiel.md (diese Datei), architektur.md (arc42)
public/       Assets, Schriften (WOFF2), Icons, Service Worker
test/         Regeln, Formen, KI, Plugin, E2E
```


### Katalog-Eintrag (Entwurf)

- `title`, `description`, `tags` und `saveInfo` auf Deutsch und Englisch.
- `id: kaesekaestchen`, `type: pwa`, Kategorie `denken` oder `strategie`, `orientation: any`, `durationMin: 10`, `offline: true`, `ageRating.usk: 0`, `isOwnTitle: true`, `hasDemoOrLite: false`.
- `web.allowedHosts`: nur der Spiel-Host (Seite und Server unter derselben Adresse).
- `saveInfo`: „Lokale Partien nur auf diesem Gerät. Online-Partien liegen auf dem Spielserver bis 7 Tage nach dem Ende. Mit Anmeldung liegt der Spielstand auch im Konto, abschaltbar. Anmeldung freiwillig.“
- `truegamesProgress: true`; das Spiel schreibt `truegames.progress` v1 ab Version 1 (Abschnitt 6).

### Tests

| Ebene | Was | Werkzeug |
| --- | --- | --- |
| Regeln | Zufallspartien auf Zufallsformen: jede endet, Kästchensumme stimmt, Extrazug, Ende nach Runde Aussetzen, Zugzwang verbietet Aussetzen, Schließen bleibt freiwillig | `node --test` |
| Formen | Generator und Vorlagen liefern zusammenhängende Formen in den Grenzen; Server weist ungültige Masken ab | `node --test` |
| KI | jede Stufe ≥ 70 % gegen die vorige; 300 ms auf 400 Kästchen; `solve` liefert exakte Ergebnisse | Node, Benchmarks |
| Rätsel (M7) | jedes Rätsel lösbar, höchstens 18 freie Striche, Lösung in unter 300 ms | `node --test` |
| Plugin | Konformitäts-Testkit des Kerns | `truegames-core/testkit` |
| Kern | gemischte Sitze, Beitreten, Wiedereinstieg, mehrere Sitze pro Gerät, KI-Züge im Durable Object, Markieren als aufgegeben, Rückgängig, Anmeldung, Auslagern und Wiederherstellen, `stale_seq`, Fristen per Alarm, Begrenzungen | Vitest mit Workers-Pool (Miniflare) |
| Sprachen | gleiche Schlüssel in `de.json` und `en.json`, kein fest eingebauter Text, Screenshots in beiden Sprachen | `node --test`, Playwright |
| Transporte | dieselbe Testfolge gegen `LocalRoom` und `RemoteRoom` | Vitest |
| End-to-End | lokal und online spielen, Form zeichnen, Touch-Emulation, Verbindungsabbruch | Playwright |
| Fortschritt | geschriebene `truegames.progress` besteht `tools/check-progress.mjs` | Node |
| Datenschutz | nur eigener Host, keine Cookies, Namen lokaler Partien verlassen das Gerät nicht; Namensregeln und Sperrliste | Playwright-Netzwerkprüfung, `node --test` |
| Offline | Start ohne Netz nach erstem Besuch | Playwright, Service Worker |

## 8. Meilensteine

1. **M0** Design abgenommen, offene Fragen beantwortet. Erledigt am 22.12.2026.
2. **M1** Regeln und Feld: Regelmodul mit Formen, Zugzwang, Aussetzen und Rückgängig, Formgenerator, Vorlagen, Spielfeld, Optik, Touch, Texte auf Deutsch und Englisch. Erledigt am 22.12.2026; nur Sitze „Hier“, Spielstand ohne Kern direkt im `localStorage`.
3. **M2** truegames-core v0.1 mit `LocalRoom`: Kern-Ablauf im Browser, Client-Schnittstelle, Testkit; Käsekästchen läuft lokal mit Hier- und KI-Sitzen. Erledigt am 22.12.2026; KI zunächst mit Stufe 1 (Kritzler) und 2 (Sammler).
4. **M3** KI: vier Stufen im Web Worker, Stärketests bestanden. Erledigt am 22.12.2026 (Version 0.3.0): Stufe 2 gegen 1: 95 %, 3 gegen 2: 80,5 %, 4 gegen 3: 83 %, je 200 Partien.
5. **M3a** `truegames-id`: Passkey, Google, Microsoft, Discord, GitHub, Geräte-Code, Kontoseite. Anbieter-Zugänge legt der Inhaber an.
6. **M4** Online: Worker, GameRoom, Gate, `RemoteRoom`, Lobby, KI im Durable Object. Test-Deploy auf workers.dev nur nach Freigabe. Umgesetzt am 22.12.2026 (Version 0.4.0, Kern v0.2.0) ohne Anmeldung: Spontan-Partien mit Gast-Sitzen, lokal in Miniflare getestet. Test-Deploy auf `kaesekaestchen.byoernn.workers.dev` am 22.12.2026.
7. **M5** Feinschliff: Formeditor, Meine Partien, Revanche, Anmeldung, Auslagern und Wiederherstellen, Aufräumen, Datenschutzhinweis, Härtung. Teil 1 am 22.12.2026 (Version 0.5.0): Meine Partien, Revanche online, Kurzreaktionen, Erfolge (`truegames.progress`), Datenschutzhinweis, Sicherheits-Header. Anmeldung im Spiel seit Version 0.6.0 (aktiv, sobald `truegames-id` läuft und das Spiel daran gebunden ist). Auslagern und Wiederherstellen folgen.
8. **M6** Katalogreif: PWA offline, Screenshots, Kuratierungs-Checkliste, Katalog-Eintrag.
9. **M7** Rätsel „Gewinne von hier aus“: Generator und Löser, 4 Hefte, Rätsel des Tages, eigene Rätsel (Abschnitt 9).

Danach möglich: Rätsel und Formen per Code teilen, Zufallsgegner, Rangliste.

## 9. Erstes Feature danach: Rätsel „Gewinne von hier aus“

Das Rätsel ist das erste Feature nach Version 1 (Meilenstein M7). Es zeigt eine angefangene Partie, und man soll sie gegen eine perfekt spielende KI gewinnen. Es läuft ganz offline und braucht keinen Server.

### Spielidee

- Ein Rätsel ist eine Stellung: Feldform, schon gesetzte Striche, schon vergebene Kästchen und wer am Zug ist. Man selbst ist am Zug.
- Aufgabe: „Gewinne von hier aus“ oder „Hole mindestens 7 Kästchen“. Gegner ist immer der Rechenmeister mit exakter Suche, er macht keine Fehler.
- Es gelten die normalen Regeln. Jedes Rätsel nennt, ob Zugzwang gilt; die meisten Hefte nutzen den Standard mit Zugzwang, das Meister-Heft auch Rätsel mit Aussetzen.
- Immer zu zweit: ich gegen die KI. Die Ketten-Theorie ist zu zweit eindeutig, deshalb lassen sich die Rätsel sauber prüfen.
- Scheitern ist billig: „Nochmal von vorn“ setzt die Stellung zurück. Nach dem Lösen zeigt eine Wiedergabe den Lösungsweg.

### Inhalte

| Teil | Inhalt |
| --- | --- |
| Rätselhefte | 4 Hefte mit je 15 Rätseln: Einstieg (sichere Striche, gierig nehmen), Ketten (wer öffnet was), Doppelkreuz (zwei Kästchen liegen lassen), Meister (Ringe, Aussetzen, freie Formen) |
| Rätsel des Tages | aus dem Datum erzeugt, auf allen Geräten gleich, ohne Server |
| Eigene Rätsel | aus einer laufenden Partie „Als Rätsel speichern“; das Spiel prüft, ob sie lösbar ist |
| Später | eigene Rätsel per kurzem Code mit Freunden teilen |

Die Hefte führen die Strategie Schritt für Schritt ein. Jedes Heft beginnt mit einem kurzen Erklärbild auf Karopapier.

### Erzeugen und prüfen

- Ein Node-Skript im Repo erzeugt Kandidaten: Zufallsformen oder Vorlagen, gespielt von KI-Stufen bis kurz vor Schluss.
- Der exakte Löser prüft jede Stellung. Aufgenommen wird sie nur, wenn sie gewinnbar ist und die meisten ersten Züge verlieren. Das macht das Rätsel interessant.
- Schwierigkeit aus drei Werten: Zahl der verlierenden ersten Züge, Länge des Lösungswegs, nötige Kniffe (Doppelkreuz, Aussetzen, Ring).
- Höchstens 18 freie Striche pro Rätsel. So rechnet der Rechenmeister auch auf dem Handy in unter 300 ms exakt.
- Die Hefte liegen als JSON im Spiel (unter 50 KB). Der Löser läuft beim Bau noch einmal über alle Rätsel; ein Test schlägt fehl, wenn eines nicht mehr lösbar ist.

### Bedienung

- Neuer Eintrag „Rätsel“ auf dem Startbildschirm: Hefte als Karopapier-Seiten mit Häkchen.
- Spielfeld wie gewohnt, oben steht die Aufgabe. Knöpfe: „Tipp“ markiert einen Strich, der nicht verliert. „Nochmal“ setzt zurück.
- Wertung: 3 Sterne ohne Tipp im ersten Versuch, 2 ohne Tipp, 1 mit Tipp.

### Daten und Fortschritt

- `kk.v1.puzzles`: gelöste Rätsel mit Sternen, Datum des letzten Tagesrätsels, eigene Rätsel.
- `truegames.progress`: Erfolge `heft_1` … `heft_4`, `tag_7` und die Zahlen `raetsel` und `sterne` kommen mit M7 dazu.
- Datenformat eines Rätsels: `{ id, shape: { w, h, cells }, edges, boxes, toMove, zugzwang, goal: { type: 'win' | 'atLeast', n } }`. So passt es später auch zum Teilen per Code.

### Was Version 1 dafür vorbereitet

- Das Regelmodul lädt beliebige Zwischenstände, nicht nur leere Felder.
- Stufe 4 hat eine eigene Schnittstelle `solve(state)`, die den besten Zug und das sichere Ergebnis liefert.
- Der Formgenerator und die Formprüfung sind eigenständige Module.

## 10. Tagesaufgabe

- **Aufgabe:** jeden Tag eine Form mit rund 24 Kästchen, für alle gleich, allein gegen „Kettenkenner“ mit Standardregeln. Ziel: möglichst viele Kästchen. Einstieg über „Tagesaufgabe“ auf dem Start.
- **Ohne Server:** Form, Beginn und Zufall der KI entstehen aus dem Datum (`src/ui/daily.js`). Gleiche Züge ergeben auf jedem Gerät dieselbe Partie. Dafür sucht Stufe 3 mit fester Knotenzahl; das Zeitlimit ist nur Notbremse.
- **Tag:** wechselt um Mitternacht Ortszeit. Eine Partie zählt für den Tag, an dem sie begonnen hat.
- **Versuche:** beliebig viele, der beste zählt. Aufgeben zählt nicht. Rückgängig ist aus.
- **Serie:** Tage in Folge mit einer beendeten Aufgabe. Ein ausgelassener Tag setzt sie zurück, mehr nicht: keine Erinnerungen, keine Käufe.
- **Teilen:** Text mit Tag, Bestwert, Serie und Adresse des Spiels, über das Teilen-Menü oder die Zwischenablage. Keine Namen.
- **Regel für Änderungen:** Wer Formgenerator, Zufall oder Stufe 3 ändert, ändert die Aufgabe des Tages. Geräte mit alter und neuer Version haben dann bis zum Update verschiedene Aufgaben.
