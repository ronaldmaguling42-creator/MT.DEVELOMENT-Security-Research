# Intro

This repository hosts security research and an Indigenous cultural-knowledge
database ecosystem. The ecosystem is designed around community stewardship,
provenance, consent, and cultural access protocols.

# Indigenous database ecosystem

The API models communities and knowledge records with three sensitivity levels:
`public`, `community`, and `restricted`. Records are visible only after both
publication and granted consent, and restricted records require stewardship
access. Audit events record administrative and stewardship actions.

## Start locally

```bash
docker compose up -d postgres
npm install
cp .env.example .env
npm run migrate
npm run dev
```

PostgreSQL is available on `localhost:5432`.

## API

- `GET /health`
- `GET /communities`
- `POST /communities` - administrator only
- `GET /communities/:communityId/records`
- `POST /records` - administrator or community steward
- `GET /records/:recordId`

Authenticated requests use `Authorization: Bearer <token>`. Tokens and roles are
configured with `AUTH_TOKENS_JSON`.

Example:

```json
{"steward-token":{"role":"steward","communityId":"00000000-0000-4000-8000-000000000001"}}
```

# Contributing

At this time, this project does not accept external contributions, but we hope
to do so in the future.  Most contributions require you to agree to a
Contributor License Agreement (CLA) declaring that you have the right to, and
actually do, grant us the rights to use your contribution. For details, visit
https://cla.microsoft.com.

When you submit a pull request, a CLA-bot will automatically determine whether
you need to provide a CLA and decorate the PR appropriately (e.g., label,
comment). Simply follow the instructions provided by the bot. You will only
need to do this once across all repos using our CLA.

This project has adopted the [Microsoft Open Source Code of Conduct](https://opensource.microsoft.com/codeofconduct/).
For more information see the [Code of Conduct FAQ](https://opensource.microsoft.com/codeofconduct/faq/) or
contact [opencode@microsoft.com](mailto:opencode@microsoft.com) with any additional questions or comments.
