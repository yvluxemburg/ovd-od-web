# Lokale gegevens en migratie

De bestaande DEV-site blijft de IndexedDB-database `ovd-od-demo-/ovd-od-web` gebruiken. Versie 1, store `state` en sleutel `local` blijven gelijk. De bestaande catalogusupdate blijft van toepassing. Er wordt geen record naar productie verplaatst. De productieomgeving gebruikt `ovd3-production-local` en dezelfde datastructuur.

Overbrengen verloopt via Beheer → Lokale back-up. De import valideert het bestand, voegt onbekende incidenten en klachten toe en blokkeert conflicten. Bestaande instellingen en markering blijven standaard behouden. De gebruiker kan expliciet de geïmporteerde configuratie toepassen. De back-up omvat geen pushabonnement, kaartcache of tijdelijke analyse.

De geautomatiseerde isolatieproef gebruikt synthetische gegevens volgens het 2.0-schema. Fysieke 2.0-installaties, zeer grote dossiers, onderbroken upgrades en meerdere gelijktijdige schrijvende tabs vragen aanvullende acceptatie.

DEV.2 voegt optionele velden toe aan een incident en een optionele actie-ID aan het logboek. Oude dossiers openen zonder omzetting in dezelfde database. Nieuwe back-ups valideren actievelden, verwijzingen en concepttekst. De rollback-compatibiliteitsindicator staat op 2, zodat oudere artifacts een dossier met de nieuwe werkruimte niet opnieuw beheren.

DEV.3 voegt een optionele lijst met bronmomentopnamen en verwijzingen vanuit het logboek en SITRAP toe. Bestaande dossiers hebben die velden bij opening niet nodig. Back-ups valideren de opname en de verwijzingen. Het IndexedDB-schema blijft versie 1. De rollback-compatibiliteitsindicator is verhoogd naar 3.

DEV.4 voegt optionele monsters, een koppeling tussen monster en logboek, en een overdrachtsconcept toe. De databaseversie blijft 1. De import controleert unieke monsternummers per incident, coördinaten, tijdstempels en verwijzingen. De rollback-compatibiliteitsindicator staat op 4 zodat een oudere build de nieuwe dossieronderdelen bij een productieterugrol niet onzichtbaar maakt.

DEV.34 voegt optionele testfoto’s toe. Oude dossiers blijven zonder wijziging leesbaar. De back-upimport controleert unieke foto-ID’s, datum, dimensies, JPEG-structuur en afbeeldingslimieten. De databaseversie blijft 1. Rollback-compatibiliteit 12 voorkomt terugrol naar builds die testfoto’s niet via de beheerinterface kunnen terughalen.

DEV.35 voegt optionele testdocumenten toe. Het databaseschema blijft 1. De back-upimport valideert document-ID, naam, tijdstempel, extensie, lengte en inhoud van de opgeslagen bytes. Rollback-compatibiliteit 13 bewaakt de overgang.

DEV.5 gebruikt een optionele ISO-tijdstempel om een dossier in het archief te plaatsen. Bestaande dossiers komen zonder omzetting in de werkvoorraad. Een back-up controleert de archiefdatum en houdt een gearchiveerd dossier uit de actieve kaartcontext. De databaseversie blijft 1 en de rollbackindicator gaat naar 5.

DEV.6 gebruikt het bestaande incidentformaat en typeprofielregister. Het registratieconcept blijft lokaal in de appsessie. Het nieuwe dossier krijgt eigen identificatie, locatie, status en lege registraties. De databaseversie blijft 1 en de rollbackindicator blijft 5.

DEV.7 voegt een optionele getekende grens toe aan een bewaarde omgevingsanalyse. De import valideert de grens, incidentlocatie en bijbehorende opvraagafstand. Bestaande cirkels en sectoren blijven leesbaar. De databaseversie blijft 1. De rollbackindicator gaat naar 6, zodat een oudere build de getekende grens bij export niet als cirkel weergeeft.

## Samengestelde zoekgebieden in DEV.15

De bestaande IndexedDB-structuur blijft leesbaar. Oudere momentopnamen houden hun bestaande rij hoekpunten. Samengestelde grenzen worden als Polygon of MultiPolygon in momentopnamen en back-ups opgeslagen. De markering voor rollbackcompatibiliteit is daarom verhoogd naar 7, zodat een oudere release die deze geometrieën niet kan lezen niet automatisch wordt teruggezet.

## Vastgelegde kaartobjecten in DEV.18

De databaseversie blijft 1. Nieuwe optionele kaartobjecten worden samen met hun logboekregel in het bestaande dossier opgeslagen. Bestaande dossiers hebben geen omzetting nodig. De back-up controleert het bewaartijdstip, het bevraagde kaartpunt, veldlimieten en logboekverwijzingen. Rollbackcompatibiliteit is verhoogd naar 8 omdat eerdere versies de objectselectie en relatie met het logboek niet kunnen tonen of rapporteren.

## Analysevoorstellen per incidenttype in DEV.21

De databaseversie blijft 1. De profielconfiguratie krijgt een optioneel analysevoorstel. Bestaande profielen zonder voorstel volgen hun eerdere standaardkeuzes. Configuratie-import en back-up valideren afstand, vorm en openingshoek. Rollbackcompatibiliteit is verhoogd naar 9 omdat oudere versies deze ingestelde keuzes bij uitvoering niet toepassen.

## Handmatige bronselectie in DEV.22

De databaseversie blijft 1. Bronmomentopnamen kunnen de status `skipped` bewaren voor bronnen die de gebruiker bewust overslaat. Bestaande momentopnamen worden zonder omzetting gelezen. Rollbackcompatibiliteit is verhoogd naar 10 omdat oudere versies deze status niet kunnen valideren bij back-upimport.
