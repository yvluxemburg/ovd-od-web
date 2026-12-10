# Omgevingen

| Omgeving | Pad | Identificatie | Opslag |
| --- | --- | --- | --- |
| DEV | [OvD-OD DEV](https://yvluxemburg.github.io/ovd-od-web/) | OvD-OD DEV, bestaande manifestidentiteit, eigen DEV-iconen | Bestaande IndexedDB, legacy push-toestelcode, `ovd3-dev-*` cache |
| TEST | `/ovd-od-test/` of lokale fixture | OvD-OD TEST, eigen manifestidentiteit | Eigen testdatabase, pushsleutel en cache |
| PROD | `/ovd-od-production/` na vrijgave | OvD-OD, afzonderlijke manifestidentiteit | Eigen database, pushsleutel en cache |

De serviceworker registreert vanuit het huidige pad en begrenst zijn navigatie tot die scope. Op iOS en andere platformen hangt gelijktijdig installeren af van browser en OS. Test installatie en verwijderen vóór veldgebruik. Dezelfde Pages-origin biedt geen vertrouwelijkheidsgrens. [Beveiliging](SECURITY.md).
