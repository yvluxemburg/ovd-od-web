# Beschermde functionaliteiten

Dit register is het functionele contract voor de doorontwikkeling. **K** betekent kritisch en **B** beschermd. Bewaar bestaande interacties, gegevens en exportformaten. De codepaden zijn relatief aan de ontwikkelrepository.

| ID | Belang en proces | Werking, implementatie en bron | Risico of beperking | Verificatie en beoogde wijziging |
| --- | --- | --- | --- | --- |
| MAP-01 | K · Openen, pannen, zoomen, roteren | `features/map/MapPanel`, OpenLayers, BRT/PDOK en OSM | Laagprioriteiten, mobiel kaartvlak | Desktop/touch-E2E. Kaartengine behouden. |
| MAP-02 | K · Laag schakelen, volgorde en dekking | `LayerPanel`, `layers`, `config`. Acht informatielagen, favorieten, profiel, eigen services en legenda | Serviceformats en CORS verschillen | E2E kaartlagen en profielen. Bronmetadata verdiepen. |
| MAP-03 | K · Objectinformatie | Klikbare ODU-daken en OV/P2000/omgevingspunten. Kaarttools voor vectoren en WMS GetFeatureInfo | Alleen bevraagbare data. ODU-polygonen tonen indicatieve bronstatus | E2E dak en markers. Kaartobjecten gestructureerd opnemen. |
| MAP-04 | K · Zoeken en GPS | `SearchBox`, PDOK-suggesties, RD/WGS84. GPS aan/volgen en nauwkeurigheid in `MapPanel` | Alleen opt-in, browserrecht en nauwkeurigheid wisselen | E2E adressuggesties, GPS-herpoging. |
| GIS-01 | K · Meten, tekenen en zoeken | `geometry`, Draw, gebiedssectoren en Turf-intersecties. GeoJSON/KML, PNG en export | Tijdelijke tekeningen. Bronlagen kunnen export beperken | Unit RD, afstand en sector. Later bewerken en importuitbreiding. |
| ANA-01 | K · Omgevingsanalyse | `environment`, `summarizeEnvironment`, PDOK, REV en OSM. Vast incidentpunt, richting, kleurmarkers en bronmeldingen | Gegevenslimieten, brondekking | E2E sector, markers, bronproblemen. Opvraagstatus per bron. |
| WEER-01 | K · Weer en windkaart | Open-Meteo model, puntgegevens, verwachtingen, richting en deeltjes | Geen verspreidingsberekening of officiële waarschuwing | Unit tijd/wind, E2E windkaart. Model apart houden van metingen. |
| WATER-01 | K · Water en ketenpartners | `waterAuthority`, `waterIncident`, `water`, `boundaries`. PDOK, Rijkswaterstaat en CBS/RIVM | Geen automatische hydrologische route of definitieve bevoegdheid | E2E watervlak, dekking, beheer en metingen. |
| BRON-01 | B · Lucht, externe links en mobiliteit | Luchtmeetnet, OV-relay en P2000. Interne aansluitingen ontbreken | Bronactualiteit, referentiedekking en gebruiksvoorwaarden | E2E Luchtmeetnet, OV en P2000. Monitor per bestaande adapter. |
| INC-01 | K · Starten, hervatten en vastleggen | `IncidentPanel`, `IncidentOverview`, `storage`, lokaal. Meerdere incidenten en afzonderlijk onderzoekspunt | Zelfde browserprofiel, geen formeel dossier | E2E incident, markering en heropenen. Later BOB, acties, SITRAP. |
| INC-02 | K · Logboek, correctie en klacht | `IncidentPanel`, `ComplaintPanel`, lokale categorieën/checklists | Lokaal wijzigbaar | E2E logboek en klacht, later extra historie. |
| INC-03 | K · Acties, BOB en SITRAP | `IncidentWorkspace`, `incidentWork`, hetzelfde lokale incident en logboek. Actiewijziging en log worden samen opgeslagen. | Concept is een handmatig te controleren momenttekst. Openbare demo blijft beperkt tot testregistraties. | Unit voor actiestatus, bronvelden en back-up. Browserproef met offline herladen en conceptbevestiging. |
| UIT-01 | K · Rapport, export en import | `reports`, `SettingsPanel`, `MapPanel`. PDF via afdruk, CSV, JSON, GeoJSON, kaartbeeld en configuratie | Bronrechten en browserafdruk; import beschermt schema | Unit CSV/config en E2E PDF/JSON. Back-up en verdere uitvoer toevoegen. |
| CFG-01 | K · Branding en instellingen | `SettingsPanel`, `config`; eigen naam, logo, thema en profielen | Gebruikers kunnen catalogus aanpassen | Unit import en catalogusmigratie, E2E behoud branding. |
| OFF-01 | K · Opslag, PWA, offline | `storage`, `App`, `vite.config`; IndexedDB, serviceworker en manifest | Eén plaatselijke dataset per projectpad, cacheprefix was te breed | E2E offline; upgraden en twee scopes apart testen. |
| DEP-01 | K · Uitrol | `.github/workflows/pages.yml` publiceert na checks op main | Fout kan dev blokkeren, één publicatiebestemming | DEV-route behouden. Afzonderlijke handmatige release en rollback. |

Kaartlagenlijst en openbare koppelingen staan per bron in [bronnen](bronnen.md). Voor de bestaande tests vormen `tests/core.test.ts`, `tests/push.test.mjs` en `tests/e2e/operations.spec.ts` de regressiegrens. Productierijpheid per ontwikkelstap staat in het [implementatierapport](OVD-3.0-IMPLEMENTATION-REPORT.md).
