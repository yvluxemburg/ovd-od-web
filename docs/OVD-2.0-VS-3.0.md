# Vergelijking 2.0 en 3.0-dev

| Onderdeel | OvD-OD 2.0 | 3.0-dev fundament | Verificatie |
| --- | --- | --- | --- |
| Kaart en primaire processen | OpenLayers en operationele panelen | Kaart en bediening behouden | Bestaande browserregressies. |
| Omgevingsherkenning | Eén productnaam en Pages-site | DEV-badge met buildgegevens, productie-PWA met eigen identiteit | Manifesten, build-info en browsertest. |
| Opslag | IndexedDB v1 per pad | DEV hergebruikt 2.0-opslag. Productie gebruikt een aparte database. Handmatige back-up met beperkte import. | Synthetische oude browsergegevens en twee builds onder één origin. |
| Betrouwbaarheid | Geen bescherming tegen wegschrijven na mislukte startlezing | Opslagwijzigingen worden na een leesfout niet automatisch opgeslagen | App-guard en regressiecontrole. |
| Beveiliging | Cacheprefix kon meerdere projectpaden treffen | Eigen cacheprefix voor DEV, test en productie | Serviceworker en Cache Storage. |
| Deployment | Main publiceert naar één Pages-project | Main publiceert DEV. Aparte publicatie en rollback na beoordeling | GitHub-instellingen en [teststatus](REGRESSION-TEST-REPORT.md). |
| Incidentwerk | Vrije tekst voor handelingen en besluiten | Afzonderlijke acties met status en logboek, BOB en een bewerkbaar SITRAP. Vrije tekst blijft beschikbaar. | Unit voor oude dossiers en rapportage. Browserproef voor aanmaken, afronden en offline hervatten. |
| Bronhistorie | Modelweer en omgevingsanalyse zijn beschikbaar in de huidige sessie | Expliciet bewaarde historische momentopnamen per incident met modeltijd, brondekking en kaartinstellingen, ook offline | Vergelijk een historisch windresultaat vóór en na een nieuwe bronopvraag. |
| Monsterneming en overdracht | Vrije tekst en algemeen incidentrapport | Afzonderlijke monsterlocaties met logboek, kaartpunt en export. Bewerkbaar overdrachtsconcept hergebruikt de openstaande acties en beschikbare dossiergegevens. | Browserproef voor aanklikken, uitvoer en offline hervatten, plus validatie van back-ups. |
| Incidentarchief | Incidenten stonden samen in één lijst | Afzonderlijke doorzoekbare werkvoorraad en leesbaar archief met export en hervatten | Unit voor dossierbehoud, back-up en zoeken. Browserproef voor archiveren, offline herladen en hervatten. |
| Sjabloon voor incidentregistratie | Elk incident startte via een nieuw formulier | Hergebruik van type, kaartprofiel en checklist vanuit een bestaand incident. Een conceptlocatie maakt de nieuwe kaartkeuze zichtbaar. | Unit voor de velden van een nieuw dossier. Browserproef voor opnieuw kiezen, annuleren, aanmaken en behoud van de bronregistratie. |
| Analysegeometrie | Onderzoeksafstand of windsector vanuit de incidentlocatie | Zelfgetekend zoekvlak of hergebruikt cirkel- of sectorgebied. Afstanden blijven gekoppeld aan de incidentlocatie. | Bronproef voor treffers binnen de grens, punten buiten de grens, bronuitval en GeoJSON met de oorspronkelijke grens. |
| Kaarttekeningen | Tekenen, meten, exporteren en alle tekeningen wissen | Een tekening selecteren, bewerken of verwijderen. Toevoegen, wijzigen en wissen zijn omkeerbaar binnen de sessie. | Browserproef voor slepen, wissen, GeoJSON en behoud van de incidentlocatie. Unit voor ongeldige polygonen en cirkelexport. |
| Bronstatus | Beschikbaarheid stond verspreid over de kaart en afzonderlijke modules | Eén sessieoverzicht toont gevolgde opvragen en behoudt het laatste geslaagde tijdstip bij bronuitval. Objectinformatie, water en bestuurlijke bronnen onderscheiden lege antwoorden van uitval. | Browserproeven voor bronuitval, dakdetails, WMS en water. Unitproef voor afgebroken opvragen en lege antwoorden. |
| Performance | [Referenties](PERFORMANCE-BENCHMARKS.md) | Geen vergelijkende veldmeting | Geen gemeten veldwinst geclaimd. |
