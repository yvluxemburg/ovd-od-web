# Gap-analyse

| Gebied | Status bij start | Incrementele vervolgstap |
| --- | --- | --- |
| Kaartengine, GPS, zoeken, kaartlaagbeheer en ODU | Bestaand en voldoende voor beschermde processen | Hergebruik. Uitbreiden met gestructureerde selectie, geometriebewerking en kaartvergelijking. |
| Opslag, offline en publicatie | Bestaand maar onvoldoende voor twee omgevingen | Behoud legacy DEV-record. Isoleer PROD, namespace caches en test één artifactpromotie. |
| Beheer en profielen | Gedeeltelijk | Configureerbare kaartlagen, checklists en branding behouden. Herstel van de kaartweergave na profielactivering is beschikbaar. Verdere profielconfigureerbaarheid staat open. |
| Analyse en locatiecontext | Gedeeltelijk | De analyse gebruikt de vaste incidentlocatie met een getekend vlak, cirkel, sector of geïmporteerd zoekgebied. Import ondersteunt gaten en losse deelvlakken. |
| Meteorologie | Gedeeltelijk en deels extern geblokkeerd | Modelwind behouden. Alleen geverifieerde station-, radar- en historiegegevens aansluiten. |
| Water, externe veiligheid en mobiliteit | Gedeeltelijk en deels extern geblokkeerd | Beheer en bestaande feeds gescheiden houden. Hydrologische routes vereisen geschikte netwerkgegevens. |
| Juridische kennisbank | Ontbrekend | DEV.19 bevat een doorzoekbare juridische vindwijzer met officiële wetgeving en toelichting, verificatiedatum en versiedatum bij controle. Periodieke bronhercontrole blijft nodig. |
| Incidentmanagement en rapportage | Gedeeltelijk | BOB, acties, SITRAP, momentopnamen, monsterneming en overdracht zitten in de bestaande werkruimte. Het archief ondersteunt terugzoeken, raadplegen, exporteren en terugzetten. Een nieuw dossier kan starten vanuit het profiel van een bestaand incident. Bijlagen staan open. |
| Bronnenmonitoring | Gedeeltelijk | Hergebruik kaartstatus en begrensde fetch. Deel metingen per bron en bewaar het verschil tussen uitval en nul. |
| Beveiligde operationele gegevens | Extern geblokkeerd | Openbare Pages blijft demo. Gevoelige dossiers vragen afzonderlijke organisatiegoedkeuring, isolatie en passend systeem. |
