# Änderungen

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
