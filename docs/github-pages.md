# GitHub Pages

1. Plaats de projectbestanden inclusief `pnpm-lock.yaml` in een GitHub-repository met hoofdbranch `main`.
2. Selecteer in **Settings → Pages → Build and deployment → Source** de optie **GitHub Actions**. Controleer of Actions en de gebruikte acties voor de repository zijn toegestaan.
3. Push naar `main` of start de workflow **Controle en GitHub Pages** handmatig op die branch. Een pull request doorloopt de kwaliteitscontroles zonder publicatie.
4. Open de URL bij de geslaagde deployment in de omgeving `github-pages`. Bij een gewone projectsite volgt die meestal het patroon `https://<eigenaar>.github.io/<repository>/`.
5. Controleer op die URL de kaart, manifest, iconen en serviceworker. Herlaad online eenmaal, wacht in **Beheer** op gereedmelding en verifieer daarna offline laden en lokale registratie. Test uitrollen met een nieuw browserprofiel en na een upgrade.

De verificatiejob installeert vastgelegde afhankelijkheden en voert TypeScript, ESLint, unit-tests, productiebuild en Playwright uit. Pas daarna ontstaat het Pages-artifact. De deployjob heeft afzonderlijke Pages- en OIDC-rechten en publiceert alleen vanaf `main`. Een test- of buildfout laat de vorige deployment intact.

Vite gebruikt `base: './'`. HTML, manifest, iconen en serviceworker gebruiken relatieve paden. De workflow verifieert het productiepakket onder `/ovd-od/` met een lokale HTTP-server. Gebruik op Pages de canonieke URL met afsluitende slash. De serviceworker update de applicatieschil na sluiting van de oude tabbladen.
