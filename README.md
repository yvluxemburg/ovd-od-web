# OvD-OD 3.0 · ontwikkeling

Nederlandstalige PWA voor de operationele omgevingskaart en lokale demonstratieregistratie. De applicatie opent rond Utrecht. Actuele status en resterend werk staan in het [implementatierapport](docs/OVD-3.0-IMPLEMENTATION-REPORT.md).

## Lokaal starten

Vereisten: Node.js 24 en pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open de URL die Vite toont. Test de productie-PWA en een repositorypad met:

```sh
pnpm build
node scripts/preview.mjs
```

Open daarna `http://127.0.0.1:4173/ovd-od/`. De serviceworker wordt alleen in productiebuilds geregistreerd. Locatievoorzieningen en installatie zijn afhankelijk van de browser en vereisen HTTPS of localhost.

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm exec playwright install chromium
pnpm test:e2e
```

Op Windows is een geïnstalleerde Edge bruikbaar met `$env:OVD_TEST_BROWSER='msedge'` voorafgaand aan de browserchecks.

## Publiceren

[OvD-OD DEV](https://yvluxemburg.github.io/ovd-od-web/) volgt de ontwikkelbranch main. De afzonderlijke [productierepository](https://github.com/yvluxemburg/ovd-od-production) publiceert een gecontroleerd artifact na handmatige goedkeuring. Zie het [releaseproces](docs/RELEASE-PROCESS.md) en de [omgevingen](docs/ENVIRONMENTS.md).

## Documentatie

- [2.0-nulmeting](docs/OVD-2.0-BASELINE.md), [beschermd register](docs/FUNCTIONALITY-REGISTER.md) en [gap-analyse](docs/OVD-3.0-GAP-ANALYSIS.md)
- [Architectuur](docs/ARCHITECTURE.md), [testen](docs/TESTING.md) en [migratie](docs/DATA-MIGRATION-REPORT.md)

- [Gebruikershandleiding en functies](docs/gebruik.md)
- [Beheer en architectuur](docs/beheer.md)
- [Databronnen, endpoints, licenties en dekking](docs/bronnen.md)
- [Operationele analyse, nieuwe kaartlagen en ontwikkelfasen](docs/operationele-uitbreiding.md)
- [Android-migratie en uitbreidingen](docs/migratie.md)
- [Acceptatie en beperkingen](docs/acceptatie.md)
- [Privacy en beveiliging](SECURITY.md)
- [Changelog](CHANGELOG.md)

Gebruik uitsluitend fictieve testregistraties. Kaart- en weerinformatie worden, indien beschikbaar, rechtstreeks bij de echte bron opgehaald.
