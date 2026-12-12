# Testen

Voer `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` en `pnpm test:e2e` uit. Installeer Chromium met Playwright of stel op Windows `OVD_TEST_BROWSER=msedge` in voor bestaand Edge. De browsertests simuleren desktop, mobiele touch en tablet. Fixtures zijn synthetisch, openbare eindpunten worden afzonderlijk gecontroleerd.

De productieacceptatie gebruikt `OVD_ENVIRONMENT=production`, een stabiele `OVD_VERSION`, een volledige `OVD_COMMIT` en `OVD_TEST_PATH=/ovd-od-production/`. Test DEV en productie samen met een aparte DEV-build onder `/ovd-od-web/` en stel `OVD_TEST_OTHER_DIST` naar het productieartifact in. `tests/release.test.mjs` controleert versie, namespaces en rollbackbeslissingen. `tests/e2e/environments.spec.ts` controleert browseropslag, expliciete back-up, worker-scopes en offline naast elkaar.

Gebruik de [testuitkomsten](REGRESSION-TEST-REPORT.md) om aangetoonde resultaten te onderscheiden van toetsvoorstellen.

De workflow **Prepare stable release candidate** voert de volledige toets uit op het exacte productieartifact. Zonder **retain** blijven de resultaten bij de workflowrun. Het script `scripts/test-release-update.mjs` serveert een oud testartifact op het productiepad en wisselt daar het kandidaatartifact in. Het bewaakt beide service-workerscopes, het lokale testincident en de zichtbaarheid van de updatemelding in vier schermformaten.
