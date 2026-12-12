# Kwaliteitscontroles en vrijgave

| Controle | Afdwinging |
| --- | --- |
| Ontwikkeling | Typecheck, lint, unit en complete browserregressie vóór Pages. |
| Kandidaat | Gevalideerde stabiele SemVer en productieconfiguratie, dependency-audit, unit, build, browseracceptatie op productiepad, isolatie en browserproef voor mislukte PWA-installatie, update en rollback. Zonder release-notities ontstaat geen vrij te geven artifact. |
| Authenticiteit | Verificatie van SHA-256 en GitHub-attestatie vanuit de vastgelegde bronworkflow op main. |
| Handmatige beoordeling | Productiejob pauzeert voor verplichte eigenaarreview. Het overzicht bevat huidige en nieuwe versie, commit, testketen, checksum, schema, worker en release-notities. |
| Na uitrol | Controleer echte versie, broncommit, manifest, werkercode en HTML op het productiepad. Bewaar een GitHub-releaseverslag na een succesvolle uitrol. |

Open vóór een eerste stabiele release zijn volledige functieacceptatie, fysieke PWA-test, end-to-end productiepublicatie en -rollback, organisatiegoedkeuring en de resterende ontwikkelfasen in het [implementatierapport](OVD-3.0-IMPLEMENTATION-REPORT.md).
