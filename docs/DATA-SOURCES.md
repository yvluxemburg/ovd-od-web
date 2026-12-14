# Databronnen

[Actuele laaginventaris, service-URL’s, beperkingen en licenties](bronnen.md) bevat de bestaande catalogus en afzonderlijke bronopvragen. De technische bronlocaties staan in `src/config.ts`, `src/services` en de operationele domeinmodules.

Nieuw bronwerk begint met controle van daadwerkelijke URL, laagnaam of collectie, CORS, gebruiksrechten, actualiteit en responstype. Alleen beschikbare bronantwoorden tellen mee. [Achtergrond per operationeel thema](operationele-uitbreiding.md).

**Terreinbeheerders in Utrecht** gebruikt de [provinciale SNL-kaartservice, laag 1](https://gis.provincie-utrecht.nl/server/rest/services/Natuur/n01_2_2_natuur_beheer/MapServer/1) en de [PDOK-provinciegrens](https://www.pdok.nl/ogc-apis/-/article/bestuurlijke-gebieden). Zie [broncontrole, velden en dekking](TERRAIN-MANAGEMENT.md).

De juridische kennisbank gebruikt uitsluitend [Wetten.overheid.nl](https://wetten.overheid.nl/), het [Informatiepunt Leefomgeving](https://iplo.nl/), het [Omgevingsloket](https://omgevingswet.overheid.nl/regels-op-de-kaart/) en de [Rijksoverheid](https://www.rijksoverheid.nl/). Het zijn verwijzingen voor de gebruiker. De app voert geen juridische API-opvraag uit. Zie [onderhoud en broncontrole](LEGAL-KNOWLEDGE.md).

## P2000 per provincie

De landelijke kaart begint met de recentste openbare alarmeringen uit `/api/v1/alerts`. Voor een gekozen provincie haalt de app één provinciegrens op bij PDOK en zoekt maximaal acht pagina’s via de openbare `/api/v1/search` binnen de afgelopen 48 uur. De app beperkt elk zoekgebied tot maximaal 50 km rond een afgeleid middelpunt en volgt alleen passende paginering van de aanbieder. Voor de provincie-indeling vergelijkt de app de broncoördinaten met de provinciegrens. Een gefilterde provincie krijgt nieuwere kaartpunten uit de landelijke live-feed voor zover die binnen dezelfde grens vallen. De selectie is begrensd en telt hoogstens 120 kaartmeldingen per geladen provincie. Meldingen zonder bruikbare coördinaten tellen in de provincie niet mee. De bronwaarden voor locaties zijn indicatief. [Zwaailicht.nl API en limieten](https://zwaailicht.nl/api), [Voorwaarden voor hergebruik](https://zwaailicht.nl/voorwaarden), [PDOK bestuurlijke gebieden](https://www.pdok.nl/ogc-apis/-/article/bestuurlijke-gebieden)

## Objectinformatie op de kaart

- **BAG en BRK.** Openbare Utrechtse proefpunten retourneerden voor de BAG-WMS onder meer `bouwjaar`, `gebruiksdoel` en `status`, en voor de BRK-WMS `kadastraleGrootteWaarde`, `soortGrootteWaarde`, `sectie` en `perceelnummer`. De geregistreerde perceeloppervlakte komt rechtstreeks uit de BRK. De BAG toont de geleverde gebruiksoppervlakten van verblijfsobjecten. [BAG-webdiensten bij PDOK](https://www.pdok.nl/ogc-webservices/-/article/basisregistratie-adressen-en-gebouwen-ba-1), [Kadastrale kaart bij het Kadaster](https://www.kadaster.nl/zakelijk/producten/eigendom/kadastrale-kaart)
- **Andere WMS-bronnen.** Ook de JSON-puntbevraging bij PDOK, Provincie Utrecht, Rijkswaterstaat en de REV-aandachtslaag is op openbare proefpunten gecontroleerd. De browser ontvangt per locatie een afzonderlijk bronantwoord. Sommige proeven gaven een geldige lege selectie. Een antwoord op één testpunt bevestigt geen landelijke objectdekking. Bij AHN worden ongeldige rastercellen overgeslagen en wordt een geleverde hoogte in meter NAP weergegeven. [WMS bij PDOK](https://www.pdok.nl/wms), [AHN](https://www.ahn.nl/dataroom), [Kaartservices REV](https://www.registerexterneveiligheid.nl/kaartbeelden)
- **Vectoren.** Objectkenmerken komen uit reeds geladen kaartobjecten. BAG en BGT via OGC API Features en de openbare REV-collecties voor risicovolle activiteiten en kwetsbare locaties zijn met proefopvragen gecontroleerd. De REV-presentatie gebruikt een selectie van relevante velden en vermeldt geen namen van exploitanten of aanvragers.
- **Beperkingen.** WMTS en gewone rastertegels, zoals luchtfoto en OSM-achtergrond, bevatten geen bevraagbare objectgegevens in deze app. Eigen WMS-lagen vereisen JSON-`GetFeatureInfo` en CORS. Vectortegels kunnen alleen eigenschappen tonen die de aanbieder in de tegel heeft opgenomen. Een kaarttik vraagt maximaal drie objecten per actieve WMS-laag op en verstuurt de geselecteerde kaartpositie. Incidenttekst en logboek blijven lokaal.

## Historische luchtfotovergelijking

De vergelijkingskaart gebruikt uitsluitend de RGB-WMTS van PDOK. De app laadt de twee gekozen lagen rechtstreeks via de geverifieerde GoogleMapsCompatible-matrix. De beschikbare jaargangen lopen van 2016 tot en met 2026, met een afzonderlijke actuele laag. De jaargangen 2021 en 2026 gebruiken de gepubliceerde hogeresolutielagen. De actuele laag kan samenvallen met een specifieke jaargang. Verifieer voor datering van een lokaal beeld zo nodig de bronmetadata. Tegels worden pas bij gebruik aangevraagd en volgen de normale browsercache. [PDOK-dienst en metadata](https://www.pdok.nl/ogc-webservices/-/article/pdok-luchtfoto-rgb-open-), [Licentie CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

## Hoogteprofiel

Het profiel bevraagt het actuele AHN-maaiveldraster (`dtm_05m`) bij PDOK via WMS 1.3.0 `GetFeatureInfo`, JSON met `value_list` en RD New. Een openbare proef in Utrecht gaf een numerieke waarde in meter NAP en een permissieve CORS-header. Op uitdrukkelijk verzoek gaat voor ieder steekproefpunt alleen het benodigde RD-venster naar PDOK. Er gaan maximaal vier verzoeken tegelijk en 21 in totaal. De geopende app houdt het resultaat tijdelijk in het geheugen. Grafiek en CSV geven bronvermelding. De actuele dienst kan kaartbladen met verschillende inwindata en AHN-versies bevatten. [PDOK-webdienst](https://www.pdok.nl/ogc-webservices/-/article/actueel-hoogtebestand-nederland-ahn), [AHN5-hergebruik](https://www.ahn.nl/eerste-deel-van-ahn-5-is-beschikbaar), [AHN6-licentie](https://www.ahn.nl/eerste-deel-ahn-6-beschikbaar).

## Bronnen voor de uitgebreide omgevingsanalyse

- **Bevolking** gebruikt de CBS-vierkantstatistieken, met de bestaande RD-berekening en BAG-weging waar bruikbaar. De dekking wordt per cijfer getoond. [Databronnen bevolkingsanalyse](POPULATION-ANALYSIS-DATASOURCES.md)
- **BAG-verblijfsobjecten** gebruikt het openbare OGC-eindpunt. De app telt unieke verblijfsobjecten in gebruik binnen het zoekgebied en splitst uit naar alle opgegeven gebruiksdoelen. Een gebruiksdoel telt per locatie eenmaal. [Kadaster BAG OGC API](https://www.kadaster.nl/zakelijk/producten/adressen-en-gebouwen/bag-ogc-api-s)
- **Grondwaterbeschermingszones** gebruikt `w01_2_grondwater:Grondwaterbeschermingszones` via de WFS van Provincie Utrecht, met de velden `TYPE` en `WINNING`. Deze analysebron heeft provinciale dekking. De landelijke INSPIRE-laag blijft als kaartlaag beschikbaar. [Provinciale metadata met WFS](https://data.overheid.nl/dataset/82249-grondwaterbeschermingszones)
- **Asbestdaken** gebruikt de openbare ODU-inventarisatie en de daadwerkelijk gepubliceerde waarden van `cat_dak`. Het aantal bevestigde asbestdaken is onbekend. [ODU-kaartmetadata](https://geo.odu.nl/portal/home/item.html?id=bd1f9011a1904859a7e96e21e9907801) · [IPLO](https://iplo.nl/thema/asbest/asbestdaken/kaarten-asbestverdachte-daken/)
- **Kadastrale percelen en provinciale bodemvlakken** gebruiken de openbare WFS-versies van de bestaande kaartlagen. Een bodemkaart of loodverwachtingskaart geeft gebiedskenmerken en verwachtingen.

De analyse begrenst verzoeken geografisch. Een endpoint kan een deelresultaat opleveren door een bronlimiet, pagineringslimiet of uitval tijdens een paginareeks. Kaartlagen zonder aangesloten ruimtelijke gegevensdienst staan als alleen kaartweergave bij de brondekking.

## Historisch modelweer en KNMI

Historische voltooide modeluren komen bij Open-Meteo uit `/v1/forecast` met `past_days=7`, UTC en afgeronde locatiecoördinaten. Uren met ontbrekende waarden en uren vanaf het lopende modeluur worden overgeslagen. Een browserproef bij Utrecht leverde 192 bronuren met CORS, waarvan de app maximaal 168 voltooide uren verwerkt. [Open-Meteo Forecast API](https://open-meteo.com/en/docs)

De openbare KNMI-datacatalogus documenteert CAP en JSON met een API-sleutel. De Nederlandse MeteoAlarm Atom-feed antwoordde zonder CORS-header voor GitHub Pages. De app biedt daarom rechtstreekse links naar de officiële KNMI-waarschuwingen, neerslagradar en stationsmetingen. [KNMI-waarschuwingsdataset](https://dataplatform.knmi.nl/dataset/knmi-public-weather-warnings-1-0) · [MeteoAlarm-feeds](https://feeds.meteoalarm.org/)
