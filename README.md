# Käsekästchen

Das klassische Stift-und-Papier-Spiel in Karopapier-Optik, für beliebig viele Personen auf frei geformten Feldern. Lokal an einem Gerät gegen Freunde oder vier KI-Stufen, online per Link oder Code. Läuft offline als Web-App und in der TrueGames-App.

Status: M2 fertig: Partien laufen über den TrueGames-Kern (`LocalRoom`), lokal mit Sitzen „Hier“ und „KI“ (Stufe 1 und 2, im Web Worker). Noch ohne Online-Partien.

## Starten

```sh
npm test        # Regeln, Formen, Texte (node --test)
npm start       # Entwicklungs-Server auf http://localhost:8080/
npm run e2e     # Browser-Test mit Playwright
```

Einzige Abhängigkeit ist `truegames-core` (privates Repo, per Commit festgelegt). `npm install` braucht deshalb Lesezugriff auf `byoernn/truegames-core`. Kein Build-Schritt: Der Entwicklungs-Server liefert `public/` als Wurzel, `src/` unter `/src` und den Kern unter `/vendor/truegames-core` aus.

- Online-Teil: [truegames-core](https://github.com/byoernn/truegames-core)
- Doku: [docs/README.md](docs/README.md)
