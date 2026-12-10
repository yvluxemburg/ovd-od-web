# Deployment

De bestaande repository [ovd-od-web](https://github.com/yvluxemburg/ovd-od-web) bouwt en publiceert DEV via de bestaande Pages-workflow. De code, verzamelde documentatie, tests en workflowtemplates leven hier. De [productierepository](https://github.com/yvluxemburg/ovd-od-production) publiceert handmatig vanuit een goedgekeurd artifact. Deploymenttemplates staan centraal onder `deployment/production` en worden bij beheerwijzigingen gecontroleerd naar die bestemming gekopieerd.

Productie is ingesteld op Pages via GitHub Actions en HTTPS. De `main`-branch is beschermd tegen force-pushes en verwijdering, ook voor beheerders. Alleen `main` mag naar de productiebestemming deployen. Voor de eerste expliciete vrijgave blijft de productiesite zonder applicatie. Zie [omgevingen](ENVIRONMENTS.md), [checklist](PRODUCTION-CHECKLIST.md) en [rollback](ROLLBACK-STRATEGY.md).
