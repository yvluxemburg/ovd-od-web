# Bronnen en broncontrole

Bronproeven op 7 december 2026 gebruikten een representatieve `Origin`-header, vaste openbare Utrechtse testcoördinaten en begrensde GET-verzoeken. Een succesvolle capabilities-respons bevestigt endpoint, gepubliceerde laag en CORS voor die respons. Actualiteit, dekking en individuele objecten volgen de bronmetadata en kunnen wijzigen. De app genereert geen vervangende livegegevens.

| Bron en endpoint | Verzoek of laag | Controle en voorwaarden |
| --- | --- | --- |
| [BRT Achtergrondkaart](https://www.pdok.nl/ogc-webservices/-/article/basisregistratie-topografie-achtergrondkaarten-brt-a-) · `service.pdok.nl/kadaster/brt-achtergrondkaart/wmts/v2_0` | WMTS `standaard`, `grijs`, EPSG:3857 | HTTP 200, CORS *. Kadaster, CC BY 4.0. Donker thema is een filter op grijs. |
| [BRT vector tiles](https://api.pdok.nl/kadaster/brt-achtergrondkaart/ogc/v1/tiles/WebMercatorQuad) | `tiles/WebMercatorQuad/{z}/{y}/{x}?f=mvt` | Tegel 200, CORS *. Kadaster, CC BY 4.0. Generieke presentatiestijl. |
| [PDOK luchtfoto RGB](https://www.pdok.nl/introductie/-/article/pdok-luchtfoto-rgb-open-) · `service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0` | WMTS `Actueel_ortho25` | HTTP 200, CORS *. Samenwerkingsverband Beeldmateriaal, CC BY 4.0. |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) · `tile.openstreetmap.org/{z}/{x}/{y}.png` | XYZ | Tegel 200, CORS *. ODbL voor brondata en afzonderlijk [tegelbeleid](https://operations.osmfoundation.org/policies/tiles/). Normale HTTP-cache volgens de server, geen prefetch of offline tegelbundels. |
| [BAG OGC API](https://www.kadaster.nl/zakelijk/producten/adressen-en-gebouwen/bag-ogc-api-s) · `service.pdok.nl/kadaster/bag/wms/v2_0`, `api.pdok.nl/kadaster/bag/ogc/v2/collections/pand/items` | WMS `pand`, Features `bbox,limit,f=json` | HTTP 200 en CORS * op capabilities en feature-respons. Kadaster, Public Domain Mark 1.0 voor BAG-data. |
| [BGT](https://api.pdok.nl/kadaster/bgt/ogc/v1?f=html) · `api.pdok.nl/lv/bgt/ogc/v1/collections/{collectie}/items` | `wegdeel`, `waterdeel`, Features `bbox,limit,f=json` | HTTP 200, CORS *. Kadaster LV-BGT, CC0 1.0. |
| [BRK Bestuurlijke Gebieden](https://www.pdok.nl/-/definitieve-versie-van-bestuurlijke-gebieden-2026-nu-beschikbaar) · `service.pdok.nl/kadaster/brk-bestuurlijke-gebieden/wms/v1_0` | WMS `Gemeentegebied`, `Provinciegebied` | HTTP 200, CORS *. Kadaster, zie [bronmetadata](https://www.pdok.nl/introductie/-/article/bestuurlijke-gebieden). |
| [BRK Kadastrale kaart](https://www.pdok.nl/-/vooraankondiging-services-van-digitale-kadastrale-kaart-v4-per-2-april-uit-productie) · `service.pdok.nl/kadaster/brk-kadastrale-kaart/wms/v5_0` | WMS `Perceel` | HTTP 200, CORS *. Globale ligging, bronmetadata bij PDOK. |
| [Natura 2000](https://www.pdok.nl/ogc-webservices/-/article/natura-2000) · `service.pdok.nl/rvo/natura2000/wms/v1_0` | WMS `natura2000:lnv_natura2000` | HTTP 200, CORS *. RVO via PDOK. |
| [Natura 2000 INSPIRE](https://www.pdok.nl/-/beschikbaar-bij-pdok-gewijzigde-services-natura-2000-inspire-geharmoniseerd-?redirect=%2Ftest) · `service.pdok.nl/rvo/beschermde-gebieden/natura2000/wfs/v2_0` | WFS `beschermde-gebieden:protectedsite`, EPSG:4326 met bbox-asvolgorde breedtegraad/lengtegraad | Capabilities HTTP 200 met CORS * en een succesvolle WGS84 GeoJSON-selectie. RVO via PDOK. |
| [Nationaal beschermde gebieden](https://www.pdok.nl/ogc-webservices/-/article/nationaal-beschermde-gebieden-cdda) · `service.pdok.nl/rvo/nationaal-beschermde-gebieden-cdda/wms/v1_0` | WMS `cdda` | HTTP 200, CORS *. Samengestelde kaart met o.a. NNN. Voor afzonderlijke provinciale besluitskaarten zie bronmetadata. |
| [Natuurnetwerk Nederland](https://www.pdok.nl/ogc-webservices/-/article/natuurnetwerk-nederland-nnn-) · `service.pdok.nl/provincies/natuurnetwerk-nederland/wms/v1_0` | WMS `PS.ProtectedSitesSpecialAreaOfConservation` | Capabilities HTTP 200, CORS *. Zie provinciale bronmetadata voor gebruik en details. |
| [Stiltegebieden](https://www.pdok.nl/ogc-webservices/-/article/stiltegebieden) · `service.pdok.nl/provincies/stiltegebieden/wms/v1_0` | WMS `ProtectedSitesNatureConservation` | Capabilities HTTP 200, CORS *. Provincies via PDOK. |
| [CBS Gebiedsindelingen](https://www.pdok.nl/ogc-webservices/-/article/cbs-gebiedsindelingen-kopi%C3%ABren-) · `service.pdok.nl/cbs/gebiedsindelingen/2025/wms/v1_0` | WMS `veiligheidsregio_gegeneraliseerd` | GetMap HTTP 200, CORS *. Publicatie 2025, CBS via PDOK. |
| [Grondwaterbeschermingsgebieden](https://www.pdok.nl/ogc-webservices/-/article/grondwaterbeschermingsgebieden) · `service.pdok.nl/provincies/grondwaterbeschermingsgebieden/wms/v1_0` | WMS `AM.DrinkingWaterProtectionArea` | HTTP 200, CORS *. Bevat onder meer waterwingebieden. Provincies via PDOK. |
| [Hoofdspoorwegen](https://www.pdok.nl/ogc-webservices/-/article/hoofd-spoorwegen-richtlijn-omgevingslawaai-) · `service.pdok.nl/ienw/hoofdspoorwegen-omgevingslawaai-geharmoniseerd/wms/v1_0` | WMS `TN.RailTransportNetwork.RailwayLink` | HTTP 200, CORS *. Netwerkselectie Richtlijn Omgevingslawaai, IenW. |
| [Register Externe Veiligheidsrisico’s](https://www.registerexterneveiligheid.nl/inhoud-van-programma) · `rev-portaal.nl/geoserver/wfs` | WFS `rev_public:ev_locatie_activiteiten`, `rev_public:kgl_public` | Capabilities en beide begrensde GetFeature-responsen HTTP 200, CORS *. Publieke leesdienst. Zie REV voor betekenis en gebruiksvoorwaarden. |
| [Rijkswaterstaat WaterWebservices](https://rijkswaterstaatdata.nl/waterdata/) · `geo.rijkswaterstaat.nl/services/ogc/hws/DDAPI20/ows` | WMS `locaties` | HTTP 200, CORS *. WaterWebservices-data onder CC0. Meetreeksen en actuele afvoeren via [Waterinfo](https://waterinfo.rws.nl/). |
| [PDOK Locatieserver](https://www.pdok.nl/restful-api/-/article/pdok-locatieserver) · `api.pdok.nl/bzk/locatieserver/search/v3_1/free` | `q,rows=8,fl=weergavenaam,centroide_ll` | HTTP 200, CORS *. Zie PDOK en metadata van de onderliggende registraties. |
| [Open-Meteo Forecast](https://open-meteo.com/en/docs) · `api.open-meteo.com/v1/forecast` | `current,hourly,forecast_days=2,timezone=GMT,wind_speed_unit=kmh` | HTTP 200, CORS *. CC BY 4.0 voor de data. Gratis API uitsluitend volgens de voorwaarden voor niet-commercieel gebruik. Beheer kan de koppeling uitschakelen. [Gebruiksvoorwaarden](https://open-meteo.com/en/terms) |

## Aanvullende bronnen en ontbrekende dekking

### Provincie Utrecht en ODU

De categorie **Provincie Utrecht** bevat onderstaande WMS-lagen. Voor alle vier is een GetMap in EPSG:3857 met PNG-uitvoer en CORS bevestigd. De bronmetadata vermeldt publiek domein.

| Kaartlaag | WMS-pad op `services.geodata-utrecht.nl/geoserver/` | Laag-ID |
| --- | --- | --- |
| [Grondwaterbeschermingszones](https://data.overheid.nl/dataset/82249-grondwaterbeschermingszones) | `w01_2_grondwater/wms` | `Grondwaterbeschermingszones` |
| [Bodemopbouw 2024](https://data.overheid.nl/dataset/83720-bodemkaart-2024) | `m01_2_bodem/wms` | `Bodemkaart_2024` |
| [Loodverwachtingskaart](https://data.overheid.nl/en/dataset/66452-loodverwachtingskaart) | `m01_2_bodem/wms` | `Loodverwachtingskaart` |
| [Risicogebieden grondwateroverlast](https://data.overheid.nl/dataset/75451-blauwe-agenda-risicogebieden-grondwateroverlast-huidig) | `w01_2_grondwater/wms` | `Blauwe_Agenda_Risicogebieden_grondwateroverlast_huidig` |

Onder **Kaartlagen → Asbest** staat **Asbestverdachte daken · Utrecht (ODU)**. De openbare ArcGIS FeatureServer geeft bij inzoomen de dakcontouren en broncategorieën. Een tik vraagt voor dat dak de velden op die ODU in de eigen kaart toont. GeoJSON, objectquery en CORS voor GitHub Pages zijn bevestigd. De bronmetadata vermeldt geen hergebruiklicentie. De contouren blijven buiten offline opslag en kaartbeeldexport. [ODU-kaart](https://geo.odu.nl/portal/apps/experiencebuilder/experience/?id=804f3afcc85c4f138b2a59b7c945230f) · [ArcGIS-laag](https://geo.odu.nl/arcgis/rest/services/Hosted/Asbest/FeatureServer/0)

Onder **Kaartlagen → Natuur en landschap** toont **Terreinbeheerders** de publiek bevraagbare SNL-beheerregistraties van Provincie Utrecht. Beheerpolygonen, puntbevraging, looptijden en ArcGIS-paginering zijn rechtstreeks getest. [Bron en gebruiksgrenzen](TERRAIN-MANAGEMENT.md).

Onder **Informatiebronnen** staan de officiële ODU-viewers voor bodemlocaties en dossiers, geluid, luchtkwaliteit en omgevingsveiligheid. [ODU-kaartenoverzicht](https://www.odu.nl/informatie-over/milieu-en-bedrijven/kaarten-over-milieu-en-leefomgeving/)

### Landelijke dekking

- **Luchtkwaliteit en geluid.** De app raadpleegt de openbare [Luchtmeetnet-API](https://api-docs.luchtmeetnet.nl/) voor stations, locaties en de laatste meting per gekozen stof. De geteste API-opvragen gaven HTTP 200 en CORS *. Kaarten voor geluidbelasting zijn via [RIVM](https://www.rivm.nl/cvgg/richtlijn-omgevingslawaai) en [Atlas Leefomgeving](https://www.atlasleefomgeving.nl/kaarten) bereikbaar. De kaartcatalogus bevat hoofdspoorwegen uit de richtlijn, zonder dB-contourlaag.
- **Veiligheidsregio’s.** De gecontroleerde 2026-WMS publiceerde op de testdatum geen laag voor veiligheidsregio’s. De kaart vermeldt daarom expliciet de gebruikte publicatie 2025.
- **Bodemkwaliteit, industrieterreinen en bedrijven.** Gebruik Atlas Leefomgeving, provinciale kaarten of [Omgevingsloket Regels op de kaart](https://omgevingswet.overheid.nl/regels-op-de-kaart/). Er is geen gevalideerde directe import voor deze categorieën. Een bron voor externe veiligheid dekt slechts geregistreerde risicoactiviteiten en kwetsbare locaties.
- **Objectclassificatie.** Analyse gebruikt BAG-panden, BGT-weg- en waterdelen, Natura 2000 en de openbare REV-collecties. School, kinderopvang, ziekenhuis en andere zorginstelling hebben geen aparte landelijke analysekoppeling. Een samenvallend BAG-pand of REV-object is geen bevestiging van een specifieke functie. Waterwinning en grondwaterbescherming zijn als WMS raadpleegbaar op de kaart.
- **Kabels, leidingen en vaarwegen.** Exacte volledige netinformatie is niet opgenomen. Gebruik [Kadaster KLIC](https://www.kadaster.nl/zakelijk/producten/graafwerk/klic-melding) via de daarvoor bedoelde toegang. Voor vaarweginformatie is een externe verwijzing naar Rijkswaterstaat opgenomen. BGT-waterdelen zijn een geometrische topografielaag.
- **P2000.** [Zwaailicht.nl API v1](https://zwaailicht.nl/api) biedt openbare, afgeleide meldingen met CORS en zonder sleutel. De app gebruikt `/alerts`, `/alerts/{id}`, `/alerts/{id}/incident` en `/incidents/{id}/context`. De [hergebruiksvoorwaarden](https://zwaailicht.nl/voorwaarden) vereisen per item een zichtbare bronlink en verbieden bulkverzameling zonder afspraak.
- **Overige operationele feeds.** KNMI-waarschuwingen, verkeer, spoor, scheepvaart, waterstanden en crisisinformatie zijn via externe bronlinks bereikbaar. De [KNMI Open Data API](https://developer.dataplatform.knmi.nl/open-data-api) vereist een API-key en is niet in de publieke bundle opgenomen. AIS en ADS-B hebben geen directe integratie.
- **Eigen lagen.** Geconfigureerde endpoints blijven afhankelijk van CORS, ondersteunde OGC-parameters, licentie, prestaties en de beschikbaarheid van de bron. WMTS- en WMS-metadata beschrijven eventuele schaalgrenzen en feature-info.

Een compacte HTTP/CORS-controle is reproduceerbaar met `node scripts/check-sources.mjs <URL> ...`. Voor een geschiktheidstoets op operationeel gebruik zijn actuele bronmetadata, prestatielimieten en een dekkingstoets per werkgebied nodig.
