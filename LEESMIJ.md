# Pizza Helper

De Discord-bot van Pizza Delivery Chaos.

**Starten:** dubbelklik op `start.bat` en laat het zwarte venster open. Sluit je het venster, dan gaat de bot offline.

| Bestand | Wat het doet |
| --- | --- |
| `src/index.js` | Start de bot en stuurt acties door |
| `src/config.js` | Alle instellingen: kanalen, rollen, kleuren |
| `src/permissions.js` | Wie mag wat |
| `src/welcome.js` | Welkomstbericht en de rol Courier |
| `src/tickets.js` | Tickets: openen, oppakken, sluiten, heropenen |
| `src/ticketlog.js` | Verslag van elk gesloten ticket voor staff |
| `src/commands.js` | De commando's met `/` |
| `src/selfroles.js` | Knoppen waarmee leden zelf rollen kiezen |
| `src/faq.js` | Vragen en antwoorden, hier pas je ze aan |
| `src/roblox.js` | De link naar de game |
| `src/giveaways.js` | Giveaways starten, eindigen en opnieuw loten |
| `src/polls.js` | Polls plaatsen |
| `src/boosts.js` | Bedankje in #boosts met wie er boost |
| `src/levels.js` | Levels voor typen en voice, met eigen rollen |
| `src/version.js` | `/version`: laat zien welke versie draait |
| `src/store.js` | Bewaart giveaways en de link in `data.json` |
| `.env` | Je geheime token. Deel dit bestand met niemand |

## Bijwerken

De bot draait bij Sparked Host. Bij elke start haalt die de nieuwste versie van GitHub op. Na een aanpassing hoef je dus alleen op **Restart** te klikken.

De token staat alleen in `.env` op de server en nooit op GitHub.
