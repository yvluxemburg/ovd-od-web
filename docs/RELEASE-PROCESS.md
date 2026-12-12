# Releaseproces

1. Ontwikkel via een gecontroleerde branch in **ovd-od-web**. Voeg voor een complete stabiele release `docs/releases/VERSIE.md` toe met wijzigingen, bekende beperkingen, tests, privacy, migraties en herstel.
2. Start **Prepare stable release candidate** handmatig op **main**. De workflow test de gebouwde PWA op het productiepad en bewaart het geattesteerde artifact met SHA-256 bij de workflowrun. Laat **retain** uit voor een technische vrijgaveproef. Schakel **retain** in wanneer het artifact ook als vrijgeefbare GitHub-prerelease in de bronrepo moet worden bewaard.
3. Na expliciete vrijgave start een bevoegd beheerder **Deploy stable release to production** in **ovd-od-production**. Kies de stabiele versie. Vink **first_release** alleen aan als de productiesite leeg is.
4. Controleer het GitHub-rapport en keur de wachtende **github-pages**-deployment als aangewezen eigenaar goed. De job publiceert het gecontroleerde artifact en controleert de live site. Bij succes ontstaat de unieke productierelease met checksum, schema, worker en broncommit.

De betrokken GitHub-omgevingen gebruiken geen sleutels uit de applicatie. De productieworkflow haalt een ondertekend openbaar artifact op, terwijl de uiteindelijke bestanden zelfstandig op productie worden gehost. [GitHub Pages-workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
