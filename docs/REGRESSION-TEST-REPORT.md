# Regressietestrapport

| Nulmeting 2.0 | Uitkomst |
| --- | --- |
| TypeScript, lint en build | Geslaagd. ESLint negeerde lokaal gegenereerde Wrangler-bundels. |
| Unit- en adaptertests | 14 geslaagd. Windows-sandbox blokkeerde de eerste start van esbuild. Herhaling met passende toegang geslaagd. |
| Browser | 50 van de 51 geslaagd. De mobiele Luchtmeetnet-test liep lokaal tegen de suite-time-out bij het aanklikken van het stationsoverzicht. Desktop en tablet slaagden. Deze fout bestond vóór de wijzigingen. |
| Dependency-audit | Geen hoge of kritieke kwetsbaarheid gerapporteerd door de geraadpleegde npm-audit. |

De [Quality Gates](QUALITY-GATES.md) houden fysieke apparaattests, acceptatie van release, test van gepubliceerde rollback en alle verplichte niet-uitgevoerde controles open.
