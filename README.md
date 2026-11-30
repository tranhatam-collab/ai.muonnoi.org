# ai.muonnoi.org

Mạng xã hội thảo luận và chia sẻ sự thật từ AI và công nghệ.

## Root truth (LICH30)

- **Public shell:** Cloudflare Pages static — `index.html`, `site.js`, `style.css`, `data/`
- **Live API:** `https://api.muonnoi.org` (Worker already deployed; CORS allows the Pages origin)
- Feed loads from `GET https://api.muonnoi.org/api/posts` (no in-page MOCK)

## Quarantined (not production)

- `src/` — dead Vite/React narrative stubs → see `src/QUARANTINE.md`
- `workers/api/` — incomplete draft → see `workers/api/QUARANTINE.md`  
  Full API restore from `feat/flow-mvp-backend` needs Founder GO (secrets / deploy).

## Scripts

```bash
npm run check   # validate feed.json + wrangler.json
npm run smoke   # check + curl /api/health and /api/posts
npm run serve   # local static preview (python http.server)
```
