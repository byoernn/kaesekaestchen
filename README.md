# Käsekästchen

Das klassische Stift-und-Papier-Spiel in Karopapier-Optik, für beliebig viele Personen auf frei geformten Feldern. Lokal an einem Gerät gegen Freunde oder vier KI-Stufen, online per Link oder Code. Läuft offline als Web-App und in der TrueGames-App.

Status: M1 (Regeln und Feld) fertig: lokal zu mehreren an einem Gerät spielbar. Noch ohne KI und ohne Online-Partien.

## Starten

```sh
npm test        # Regeln, Formen, Texte (node --test)
npm start       # Entwicklungs-Server auf http://localhost:8080/
npm run e2e     # Browser-Test mit Playwright
```

Keine Abhängigkeiten, kein Build-Schritt. Der Entwicklungs-Server liefert `public/` als Wurzel und `src/` unter `/src` aus.

- Online-Teil: [truegames-core](https://github.com/byoernn/truegames-core)
- Doku: [docs/README.md](docs/README.md)
