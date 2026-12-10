# Nulmeting OvD-OD 2.0

Herstelreferentie is commit `e7a2bf6` op `main` in [ovd-od-web](https://github.com/yvluxemburg/ovd-od-web/tree/e7a2bf6). De werkboom was schoon bij aanvang. De bestaande automatische Pages-uitrol gebruikte de openbare projectsite `/ovd-od-web/`. Er was geen afzonderlijke productierepository of Git-tag.

## Technische en functionele inventaris

- React 19 en TypeScript met Vite 7 en pnpm 11. OpenLayers gebruikt Web Mercator voor de kaart, met WGS84 voor bronnen en Proj4 voor RD. Turf levert geometrische intersecties. De lay-out is één kaart met zijpaneel op grote schermen en aanraaknavigatie op kleine schermen.
- `src/config.ts` bevat de laaginventaris, catalogusmigraties en validator. De kaart kent WMTS, WMS, XYZ, OGC API Features, WFS, vector tiles, GeoJSON, KML en ArcGIS FeatureServer. Ingebouwd zijn onder meer BRT, OSM, luchtfoto, BAG, BGT, BRK, grenzen, natuur, grondwater, AHN, BRO, REV, Utrechtse lagen en ODU-asbestdaken. Daarboven staan weer, wateranalyse, OV en P2000 als afzonderlijke operationele overlays. [Bronnen en licenties](bronnen.md).
- Kaartfuncties, PDOK-zoekbalk, GPS, vaste incidentmarkering, tekeninteracties, omgevingsanalyse, juridische locatie-indicatie, meteorologie, milieuthema’s, checklists, incident, logboeken en rapportage zijn aanwezig. Het [register](FUNCTIONALITY-REGISTER.md) koppelt processen aan bronnen, code en verificatie.
- IndexedDB-versie 1 met één `state`-store en record `local` bewaart configuratie, incidenten, klachten en kaartincident. De databasenaam hangt af van het projectpad. LocalStorage bewaart alleen de push-toestelcode met een origin-brede sleutel. Er is geen SessionStorage voor applicatiegegevens. Gebieden en tijdelijke analyses leven in geheugen. De serviceworker cachet de applicatieschil, zonder externe kaartdata.
- Kwetsbare punten bij aanvang: de cache-opschoning gebruikt een projectoverstijgende prefix, opslagbeheer kan na een mislukte leesactie opnieuw vanaf lege toestand schrijven en er ontbreekt een geteste integrale back-up. De ontwikkelrepo publiceert op iedere push naar main. Legale en operationele gegevens blijven beperkt door brondekking en de openbare demo-opzet. Cloudflare-push was eerder geparkeerd.

## Technische controles

De 2.0-build liep lokaal door. TypeScript en ESLint slaagden, waarbij lokaal gegenereerde Wrangler-bundels buiten de lintcontrole zijn gehouden. De openbare npm-afhankelijkheidscontrole meldde geen bekende hoge of kritieke kwetsbaarheden op het toetsmoment. De Windows-sandbox blokkeerde een Vite/esbuild-configuratieleesactie bij Vitest. Uitkomsten van de opnieuw uitgevoerde controles staan in het [testrapport](REGRESSION-TEST-REPORT.md).

De JS-chunks van de bestaande build waren samen 1.013,55 kB en 316,69 kB gzip volgens Vite. [Performance en beeldvergelijking](PERFORMANCE-BENCHMARKS.md).
