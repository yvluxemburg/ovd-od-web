# Bevolkingsanalyse — testdekking

Gebruik `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` en `pnpm test:e2e`. De browsertest gebruikt synthetische bronantwoorden en draait op de bestaande Chrome-projecten voor desktop, Pixel 7 en tablet. De publieke bronproeven zijn van de geautomatiseerde testdata gescheiden.

| Scenario | Controle |
| --- | --- |
| CBS-voorbeeld 80 × 0,4 en BAG-voorbeeld 80 × 5/25 | Unit vergelijkt met 32 en 16. Duplicaat in BAG verandert de uitkomst niet. |
| Afgeschermd, niet beschikbaar, gepubliceerde nul | Unit valideert de afzonderlijke toestanden en het ontbreken van een bovengrens. |
| Gedeeltelijk geraakte cellen, gaten, afstandszones | Unit controleert RD-oppervlakten met analytische referenties en een tweede geometrische implementatie voor de doorsnede. |
| Afgebroken CBS-pagina en BAG-uitval | Browser koppelt een gereduceerde CBS-respons, BAG-fout en geldige REV-respons aan een testincident. |
| CSV, rasterkwaliteit, logboek en offline geschiedenis | Browser controleert export, informatie over rasterkwaliteit en heropening van de incidentmomentopname zonder bronqueries. |
| Werkelijke bronnen | Beschikbaarheidsproeven voor CBS 100 m, CBS 500 m, BAG, REV en BRK. De DEV-smoke is onderdeel van publicatiecontrole. |

Voor volledige operationele acceptatie blijven een geografische proefreeks met onafhankelijke praktijkreferenties, langdurige performancemetingen, een update van bestaande geïnstalleerde PWA’s op fysieke toestellen en de afzonderlijke gewenste scenario’s voor grensligging, zorg, school, natuur, industrie en windwijziging nodig.
