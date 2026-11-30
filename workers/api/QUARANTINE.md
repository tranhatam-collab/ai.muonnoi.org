# QUARANTINE — incomplete Worker API draft

`workers/api/src/{index,router,env}.ts` are **scaffold / narrative stubs** in this checkout.

They are **not** the deployed API source of truth for LICH30 follow-up.

## Live API

- Base: `https://api.muonnoi.org`
- Health: `GET /api/health` → `{ ok: true, service: "ai-muonnoi-api", ... }`
- Posts: `GET /api/posts` → `{ ok: true, data: [...], next_cursor }`

Restoring a full `workers/api` tree from `feat/flow-mvp-backend` requires Founder GO (secrets / D1 / deploy). Do not treat this draft as deployable.
