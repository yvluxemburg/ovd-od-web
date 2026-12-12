# Architectuur

De React-app begint in `src/main.tsx`. `App` coördineert de kaart- en incidentcontext. `features/map` bewaart de OpenLayers-integratie en de laagadapters. `features` bevat domeinpanelen en analyse, `services` openbare bronadapters en begrensde netwerkinteractie. De componenten volgen dezelfde kaartselectie en vaste incidentlocatie. `storage.ts` bewaart één getypeerd IndexedDB-record. `features/settings/backup.ts` valideert expliciete uitwisseling buiten de browseropslag.

`buildTargets.ts` is de getypeerde configuratie voor DEV, TEST en PROD. Vite geeft metadata aan de app en maakt de serviceworker, het manifest en de publieke bouwmetadata. DEV en TEST gebruiken standaard de versie uit `package.json`. Voor een productiekandidaat is een expliciete stabiele versie vereist. De losse OV-relay en push-worker vallen buiten de Pages-bundel. Push blijft geparkeerd.

Uitbreidingen isoleren bronopvraag, domeinlogica en weergave eerst rond bestaande interfaces. Zie [beschermde functies](FUNCTIONALITY-REGISTER.md) en [besluiten](TECHNICAL-DECISIONS.md).
