# Onderhoud juridische kennisbank

De index staat in `src/features/legal/knowledgeCatalog.json`. De applicatie bundelt de index voor offline gebruik. Nieuwe onderwerpen of broncorrecties vereisen een nieuwe reguliere build. De catalogus kan worden onderhouden zonder aanpassingen aan componenten of opslag.

- Gebruik voor wetgeving een permanente BWBR-verwijzing op wetten.overheid.nl. Voor een artikel of afdeling moet het anker in de officiële HTML voorkomen. Noteer in `versionFrom` de ingangsdatum van de geraadpleegde versie.
- Gebruik officiële uitleg van het Informatiepunt Leefomgeving of de Rijksoverheid. Voor plaatselijke regels verwijst het Omgevingsloket naar de relevante documenten. Een uitlegpagina heeft geen wettelijke versiedatum.
- Verifieer titel, URL, eventuele artikelankers en inhoud voordat je `verifiedOn` bijwerkt. Gebruik korte vindteksten en geef aan welke beoordeling de gebruiker bij de bron moet doen. Na 90 dagen toont de app een hercontrolebericht. Dit bericht gaat over de leeftijd van de broncontrole.
- Voeg referenties toe met een bestaande bronsleutel en houd titels, categorieën en zoektermen beknopt. De browser stuurt zoektermen en locatiegegevens niet naar bronnen. De gebruiker opent zelf de externe link.

De eerste broncontrole vond plaats op 12 december 2026. De geldigheidsdatum van de geraadpleegde wetsversie en de datum van controle zijn afzonderlijke waarden. De app volgt wijzigingen in officiële regelingen niet automatisch.
