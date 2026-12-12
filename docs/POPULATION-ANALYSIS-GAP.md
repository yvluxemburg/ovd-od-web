# Bevolkingsanalyse — inventarisatie

De nulmeting is DEV.24 op commit `8f83f53`. OpenLayers verzorgde kaart, aanklikbare bronobjecten en tijdelijke geometrieën. Omgevingsanalyse kende een vast incidentpunt, buffers, windsectoren, getekende gebieden en bronstatus per selectie. Kaartbestanden konden GeoJSON-, KML- en GPX-geometrieën openen. Voor CBS-rasters en inwonerschattingsmethoden bestond nog geen implementatie. De aanwezige BAG-laag betrof panden, geen woonverblijfsobjecten.

| Behoefte | Bestaand uitgangspunt | Uitbreiding |
|---|---|---|
| Kaartbibliotheek en broninformatie | WMS, legenda, GetFeatureInfo, laagvolgorde en dekking | CBS-stijlen, minimale zoom, CBS-rasterkaart met veldnamen, resolutie en peildatum |
| Onderzoeksgebieden | Incidentpunt, buffers, aandachtsgebieden, GeoJSON/KML, geometrievalidatie | Bevolkingspaneel, concentrische afstanden, eigen rechthoek, vergelijking, gemeentegrens |
| Woonfunctie en kwetsbaarheid | BAG-panden en openbare REV-laag | BAG-verblijfsobjecten voor weging, REV-classificatie en functies als gescheiden telling |
| Incidenten en rapporten | IndexedDB, back-upvalidatie, PDF, CSV, GeoJSON, PNG, SITRAP | Afzonderlijke bevolkingsmomentopname met methodologie en geometrie |
| Externe bronuitval | Time-outs, annuleren, sessieoverzicht | CBS-paginacontrole, BAG-terugval en gescheiden onzekerheid per veld en bron |

De bronproef bevestigde bruikbare PDOK-webservices voor verslagjaar 2024. Het CBS publiceert ook 2025 als download. PDOK bood op de geteste 2025-jaarservices nog geen toegang. Zie [bronnen](POPULATION-ANALYSIS-DATASOURCES.md) voor de gevalideerde configuratie. De belangrijkste regressierisico’s zijn het verlies van bestaande kaartinstellingen, foutieve interpretatie van CBS-geheimhoudingscodes en een deelresultaat dat ten onrechte volledig lijkt. Catalogusrevisie 4 voegt de lagen inactief toe binnen de bestaande limiet. Incidenten krijgen een optioneel veld in het bestaande schema.
