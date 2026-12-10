# OvD-OD 3.0 · implementatiestatus

| Fase | Status | Resultaat |
| --- | --- | --- |
| 0 · Inventarisatie | Geïmplementeerd, aanvullende acceptatie open | [Nulmeting](OVD-2.0-BASELINE.md), [gap-analyse](OVD-3.0-GAP-ANALYSIS.md), [functionaliteitenregister](FUNCTIONALITY-REGISTER.md). |
| 1 · Omgevingen | Geïmplementeerd, echte productie-uitvoering open | DEV- en PROD-builds, geïsoleerde normale browseropslag, herkenbare PWA’s en aparte productierepository. Kandidaat, handmatige publicatie en rollback voorbereid. |
| 2 · Fundament | Gedeeltelijk geïmplementeerd | Getypeerde buildconfiguratie en gecontroleerde lokale uitwisseling. OpenLayers, kaartcontext en bestaande domeinmodules hergebruikt. |
| 3 · GIS | Bestaande functies behouden | Meten, tekenen en import/export behouden. Bewerking, hoogteprofiel en historische vergelijking vragen implementatie. |
| 4 · Analyse | Bestaande functies behouden; uitbreidingen open | Wind, water, REV, OV, P2000 en omgevingsanalyse blijven bruikbaar. Juridische kennisbank en bredere officiële bronnen ontbreken. |
| 5 · Incidentmanagement | Gedeeltelijk geïmplementeerd | Acties met eigenaar, prioriteit, deadline, status en gekoppelde logboekregels. BOB, bewerkbaar SITRAP, actie-export en opname in het incidentrapport toegevoegd. Uitgebreide bronmomentopnamen, monsterneming, bijlagen en overdracht als apart rapport blijven open. |
| 6–8 · Kwaliteit en release | Gedeeltelijk of nog niet uitgevoerd | Fysieke apparaten, prestatievergelijking, herstelscenario’s, organisatieacceptatie en volledige release candidate blijven open. |

Geen bestaande kaartengine, bronintegratie of applicatiecodebase vervangen. Geen nieuwe pakketafhankelijkheid. De bestaande opslag is leesbaar onder hetzelfde DEV-adres. Geen productie-release aangevraagd of uitgevoerd. Vertrouwelijke dossiers en geparkeerde pushdienst blijven buiten deze uitrol.

De volgende stap is gestructureerde opslag van bronmomentopnamen en analysegegevens bij het incident, gevolgd door monsterneming en een aparte overdrachtsrapportage. Gebruik voor release de [Quality Gates](QUALITY-GATES.md), [teststatus](REGRESSION-TEST-REPORT.md) en [bekende beperkingen](KNOWN-LIMITATIONS.md).
