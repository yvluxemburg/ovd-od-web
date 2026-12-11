# OvD-OD 3.0 · implementatiestatus

| Fase | Status | Resultaat |
| --- | --- | --- |
| 0 · Inventarisatie | Geïmplementeerd, aanvullende acceptatie open | [Nulmeting](OVD-2.0-BASELINE.md), [gap-analyse](OVD-3.0-GAP-ANALYSIS.md), [functionaliteitenregister](FUNCTIONALITY-REGISTER.md). |
| 1 · Omgevingen | Geïmplementeerd, echte productie-uitvoering open | DEV- en PROD-builds, geïsoleerde normale browseropslag, herkenbare PWA’s en aparte productierepository. Kandidaat, handmatige publicatie en rollback voorbereid. |
| 2 · Fundament | Gedeeltelijk geïmplementeerd | Getypeerde buildconfiguratie en gecontroleerde lokale uitwisseling. OpenLayers, kaartcontext en bestaande domeinmodules hergebruikt. |
| 3 · GIS | Bestaande functies behouden | Meten, tekenen en import/export behouden. Bewerking, hoogteprofiel en historische vergelijking vragen implementatie. |
| 4 · Analyse | Gedeeltelijk geïmplementeerd | Wind, water, REV, OV en P2000 blijven bruikbaar. De omgevingsanalyse ondersteunt een zelfgetekend vlak en hergebruikte cirkel- of sectorgebieden, inclusief brondekking en historische export. Juridische kennisbank en bredere officiële bronnen staan open. |
| 5 · Incidentmanagement | Gedeeltelijk geïmplementeerd | Acties, BOB, SITRAP, bronmomentopnamen, monsterneming, overdracht, een doorzoekbaar incidentarchief en hergebruik van het typeprofiel in een nieuw dossier. Bijlagen en verwijderen per dossier blijven open. |
| 6–8 · Kwaliteit en release | Gedeeltelijk geïmplementeerd | Sessieoverzicht voor kaartlagen, omgevingsanalyse, adreszoeken, weer, windkaart, lucht, watermetingen, P2000 en OV. Fysieke apparaten, prestatievergelijking, herstelscenario’s, organisatieacceptatie en volledige release candidate blijven open. |

De kaartengine, bronintegraties en applicatiecodebase zijn hergebruikt. De analyse gebruikt de al vergrendelde Turf-module voor lijnsnijpunten nu als directe afhankelijkheid. De bestaande opslag is leesbaar onder hetzelfde DEV-adres. De wijzigingen zijn voor de ontwikkelomgeving. Vertrouwelijke dossiers en geparkeerde pushdienst blijven buiten deze uitrol.

Het bronnenoverzicht verwerkt uitkomsten van bestaande opvragen. De status leeft binnen één geopende appinstantie en krijgt geen plek in de database of in incidentexports. Het dashboard vraagt geen afzonderlijke broncontroles op. De eerste opvolging kan bronstatus toevoegen aan objectbevraging, bestuurlijke locatieanalyse en waterobjectanalyses. Een onafhankelijke beschikbaarheidsmeting en permanente storingshistorie zijn nog open.

Gebruik voor release de [Quality Gates](QUALITY-GATES.md), [teststatus](REGRESSION-TEST-REPORT.md) en [bekende beperkingen](KNOWN-LIMITATIONS.md).
