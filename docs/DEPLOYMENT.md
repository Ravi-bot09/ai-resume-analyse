# Hosting CareerAI

Use the repository root as the build context for both services. The hosted frontend and backend run independently of the local machine. No deployment or account change is part of this checkout.

## Check eligibility first

- [Vercel's Hobby terms](https://vercel.com/legal/terms) limit the free plan to personal or non-commercial use. Check plan eligibility before offering a commercial service.
- [Render Free](https://render.com/docs/free) spins down idle web services after 15 minutes. A workspace shares 750 free instance hours per calendar month. The filesystem is ephemeral. Expect a cold start, possible suspension at usage limits and no production uptime guarantee.
- [Atlas Free](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) has a 0.5 GB storage limit. Original PDFs, parsed text, notes, chunks and reports consume this allowance. Monitor capacity and arrange independent backups. Check supported regions and networking before provisioning.
- [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing) lists a free tier for Gemini 3.1 Flash-Lite. [Model limits](https://ai.google.dev/gemini-api/docs/rate-limits) depend on the project and model. Availability and quotas can change. No paid AI, object storage or vector database is required to run core features.

## 1. Database

Create a separate Atlas database and application user with the minimum required read/write permissions for that database. Use the backend service's outbound IP ranges for Atlas network access. Keep TLS enabled. Store the URI privately on Render, including the database name and URL-encoded credentials. Never reuse credentials found in Git history.

## 2. Backend

Use the included render.yaml blueprint or a Node web service. Choose Node 22.12 or later in the 22.x line and pnpm 12.29.0. Enable Corepack for the build environment. If the host lacks a compatible Corepack, install the specified pnpm version as a build tool and use pnpm directly.

| Setting | Value |
| --- | --- |
| Build | `corepack pnpm install --frozen-lockfile --prod=false && corepack pnpm build:server` |
| Start | `node server/dist/server.js` |
| Health | `/api/health` |
| NODE_ENV | `production` |
| CLIENT_URL | Exact HTTPS frontend origin, without a trailing slash |
| MONGODB_URI | Secret Atlas connection string |
| JWT_ACCESS_SECRET and JWT_REFRESH_SECRET | Two different random secrets of at least 32 characters. The blueprint generates them separately |
| TRUST_PROXY_HOPS | Match the verified trusted reverse proxy chain. The template assumes one trusted hop |
| GEMINI_DATA_POLICY | `off` until eligibility and data handling have been reviewed |

Let Render assign PORT. Production listens on all interfaces. A 503 from health means the database is unavailable. Check credentials, DNS, IP access rules and quota. The initial connection retries every ten seconds. Do not route private records to a fallback database.

## 3. Frontend

1. Select the Vercel project domain, then set that exact origin on the backend. Reserve a stable hostname for the actual app.
2. In vercel.json replace `replace-with-render-host.invalid` with the assigned backend hostname. Keep the HTTPS scheme and /api/:path* path. The reserved hostname deliberately fails until configured. Never put credentials in it.
3. Set the Vercel root to the repository root. Use Node 22.x, `corepack pnpm install --frozen-lockfile`, `corepack pnpm build:client` and output `client/dist`. Set `VITE_API_URL=/api`. Only browser-safe settings belong on the frontend.
4. Keep the [external API rewrite](https://vercel.com/docs/rewrites) ahead of the [Vite SPA fallback](https://vercel.com/docs/frameworks/frontend/vite). The browser must see the auth cookie on its own site. Pointing directly at a separate provider's domain can break SameSite cookies. Check that Set-Cookie and Cache-Control survive the proxy.
5. Verify /api/health from both domains, deep links, signup, reload, logout, a synthetic PDF and rejected cross-origin writes. Check proxy body size, cold-start timeouts and rate-limit behavior before opening access. The client times out after 95 seconds and offers a retry for failed reads. Check history before repeating a timed-out write.

## Optional integrations

**Gemini.** Review [Gemini API terms](https://ai.google.dev/gemini-api/terms), eligible regions and the applicable data processing agreement. Google restricts this API to professional or business development and places age and distribution conditions on clients. Do not expose it to minors. Serving users in the EEA, Switzerland or UK requires paid services under these terms. Unpaid services must never receive personal, sensitive or confidential information. Do not assume a free consumer-facing AI deployment is permitted.

- Leave `GEMINI_DATA_POLICY=off` to store and review data without Gemini. A key alone cannot enable AI.
- For private, eligible development tests only, use `synthetic` with `GEMINI_API_KEY` and an isolated synthetic database. Use invented test material without contact details, real employers' confidential postings or personal information. The contact-pattern check cannot detect all personal data. Never use synthetic mode with real documents.
- Use `approved` only after verifying that the actual service terms, project, billing status, consent, jurisdiction and retention practices permit the material. The setting records an operator decision and cannot verify eligibility automatically. It enables sending submitted text and selected document passages to Google. Do not enable it for real data on unpaid services. Keep AI off when uncertain.
- Override GEMINI_MODEL with a supported structured-output model if necessary. Check [model retirement dates](https://ai.google.dev/gemini-api/docs/deprecations). A 429 calls for waiting until quota is available. A 502 indicates unusable output. A 503 means the service is disabled or unavailable.

**Google login.** Register the exact HTTPS frontend callback ending in /api/auth/google/callback with Google. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_CALLBACK_URL on the API. The callback needs to travel through the same origin as the OAuth start and session request. Use a verified Google email. Existing password accounts should continue using their original login.

**Email.** Set EMAIL_API_KEY and EMAIL_FROM for an authorized [Resend sender](https://resend.com/docs/api-reference/emails/send-email). Treat recovery URLs as credentials. Avoid recording request paths containing reset tokens or OAuth parameters at the proxy. Recovery links expire in 30 minutes.

**Storage.** MongoDB holds files in the current implementation. Cloudinary, Pinecone and LangChain have no active integration. No accounts or keys for them are needed.

## Operational limits

Review retention, erasure requests, backups, abuse controls and logs before handling real applicant data. Per-process limits reset on restart. Use a coordinated limiter before scaling out. Configure trusted hops only after validating the provider topology. Avoid trusting arbitrary forwarded headers. A public deployment still needs an explicit approval and independent provider checks.
