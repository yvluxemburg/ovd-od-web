# Beveiligingsarchitectuur

[Privacybeleid en bestaande gegevensstromen](../SECURITY.md) blijven gelden. Beide openbare Pages-sites zijn uitsluitend geschikt voor openbare broninformatie en testregistraties. Twee paden op `yvluxemburg.github.io` delen browserrechten. De opslag- en serviceworker-namespaces voorkomen normale onderlinge beïnvloeding. Voor gevoelige dossiers zijn onder andere een afzonderlijke vertrouwde origin, passend identity- en dossierbeheer en organisatorische goedkeuring vereist.

Back-ups bevatten leesbare lokale data. Gebruik een door de organisatie toegestane opslaglocatie. Import vraagt keuze en bevestiging en valideert bestandsgrootte, gegevensstructuur, bronlinks en verwijzingen. De app verstuurt het back-upbestand nergens heen.

De releaseketen gebruikt per job minimale ingebouwde GitHub-rechten, attestatie, een controle vóór uitrol en eigenaarreview. Er is geen permanent uitrolgeheim tussen repositories. Zie [Releaseproces](RELEASE-PROCESS.md).
