# Bevolkingsanalyse — databronnen

| Bron | Werkende koppeling | Veldvalidatie en gebruik |
| --- | --- | --- |
| CBS 100 m via PDOK | `https://service.pdok.nl/cbs/vierkantstatistieken100m/2024/wfs/v1_0` · `vierkantstatistieken100m:vierkant_100m` | `crs28992res100m` en gedocumenteerde aantalsvelden. WMS-laag `vierkant_100m` met gepubliceerde themastijlen en themalegenda’s. |
| CBS 500 m via PDOK | `https://service.pdok.nl/cbs/vierkantstatistieken500m/2024/wfs/v1_0` · `vierkantstatistieken500m:Vierkant500M2024` | `crs28992res500m` en dezelfde aantalsvelden. WMS-laag `vierkant_500m` met stijl voor inwoneraantallen. |
| BAG-verblijfsobjecten | `https://api.pdok.nl/kadaster/bag/ogc/v2/collections/verblijfsobject/items` | `identificatie`, `gebruiksdoel`, `status`, puntgeometrie en OGC-paginering. Alleen geldige woonobjecten in gebruik gaan naar de rekenstap. |
| REV | `https://rev-portaal.nl/geoserver/wfs` · `rev_public:kgl_public` | `geometrie`, `identificatie`, `id_pand_bag`, `categorie_kwetsbaarheid` en `meest_kwetsbare_gebruiksfunctie`. |
| BRK-gemeentegebied | `https://api.pdok.nl/kadaster/brk-bestuurlijke-gebieden/ogc/v1/collections/gemeentegebied/items` | Puntselectie met geometrische controle. De gemeentegeometrie wordt begrensd vereenvoudigd. Resolutie of bronpeildatum van CBS verandert hierdoor niet. |

WFS `GetCapabilities`, RD-bbox, JSON-kenmerken, geometrie en `resultType=hits` zijn getoetst op openbare proefpunten. De CBS-legendabestanden uit de capaciteitsmetadata leverden PNG. De WMS- objectopvraag gebruikt de basislaagnaam, terwijl de getoonde kaart de bijbehorende stijl gebruikt. De geteste JSON-diensten gaven browser-CORS-toegang zonder sleutel.

Voor CBS-bevolking geldt **1 januari 2024** in deze build. CBS noemt ook een herzien 2024-bestand en publicatiejaar 2025 op de downloadpagina. De onderzochte 2025-URL’s voor WMS en WFS gaven 404. De identificatie van een CBS-jaar wordt pas aangepast nadat service, velden en geheimhoudingsregels zijn geverifieerd. De app is niet gelijk aan een realtime bevolkingsregister. [CBS-publicaties en erratum](https://www.cbs.nl/nl-nl/dossier/nederland-regionaal/geografische-data/kaart-van-100-meter-bij-100-meter-met-statistieken)

CBS via PDOK wordt met naamsvermelding gebruikt. Voor BAG, REV en BRK gelden de voorwaarden in hun eigen bronmetadata. Gevoelige persoonskenmerken, adressen van BAG-punten, REV-persoonsvelden en niet-relevante kenmerken worden niet lokaal als onderdeel van het dossier opgeslagen. [PDOK CBS 100 m](https://www.pdok.nl/ogc-apis/-/article/cbs-vierkantstatistieken-100m), [PDOK CBS 500 m](https://www.pdok.nl/ogc-apis/-/article/cbs-vierkantstatistieken-500m), [PDOK bestuurlijke gebieden](https://www.pdok.nl/ogc-apis/-/article/bestuurlijke-gebieden)
