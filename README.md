# CareerAI · AI Career Coach & Interview Copilot

CareerAI organizes resumes, job comparisons, interview practice and study plans in a private workspace. The overview shows saved activity and the latest results, with empty states for new accounts.

## Run on Windows

If [the app](http://127.0.0.1:5182) opens and [the API health check](http://127.0.0.1:5182/api/health) reports a connected database, you can use it immediately. The commands below are for starting services that are stopped. Running them again detects active local services and leaves them in place. Do not delete MongoDB lock files or bypass Vite's project lock.

Use Node.js 22.12 or later in the 22.x series and pnpm 12.29.0. Run these commands from the repository root in PowerShell or CMD. If pnpm is missing, install it once with `npm install --global pnpm@12.29.0`. Use pnpm for workspace dependencies.

```powershell
pnpm install --frozen-lockfile
node scripts/setup.mjs
pnpm dev:db
```

The setup command creates an ignored root `.env` with two random signing secrets and leaves an existing file untouched. The optional database helper downloads a real MongoDB binary on first use, listens only on 127.0.0.1 and keeps data in `.local-mongo/`. Allow space for a large download. Use synthetic material with this unauthenticated development database, especially in synced folders. Skip the helper when using a running MongoDB service or Atlas and set `MONGODB_URI` accordingly.

If the database started here, leave its terminal open. If it was already running, the command returns to the prompt. From the same directory in a free terminal run

```powershell
pnpm dev
```

Open [CareerAI](http://127.0.0.1:5182) and choose **Try as guest** or create an account. Check [API readiness](http://127.0.0.1:5108/api/health). Use the exact host in `CLIENT_URL` for cookies and origin checks. Stop local processes with Ctrl+C. The [hosted setup](docs/DEPLOYMENT.md) runs independently of the developer computer.

## Free guest trial

Open [the trial](http://127.0.0.1:5182/trial) without registering. Each browser gets three resume analyses, three job matches and one three-question interview. A successful review uses one turn. At zero, the last result stays visible and the page offers login or signup for that tool. Other tools keep their remaining turns. Email login or signup returns you to the same tool.

Quick checks use a resume checklist, exact job terms and interview answer structure. They work with AI disabled. On an eligible Gemini server, visitors can opt in to additional AI coaching before submitting. Trial uploads, answers and results are temporary. Leaving the page clears them. Use the signed-in workspace for saved work.

## What is available

- Email and password accounts, protected routes, profile editing, session restoration and theme preferences.
- Resume storage, version labels, extracted-text preview, download and delete. Use searchable PDFs up to 5 pages and 10 MB. Scans need OCR elsewhere.
- Saved analysis and match reports, interview history, study checklists, document management and question history. Assistant reference files support PDF, TXT and Markdown up to 10 MB.
- With eligible Gemini access, request structured resume extraction, quality feedback, job matching, interview questions and scoring, weekly plans or answers grounded in reference documents. AI scores are estimates. Check every recommendation against actual experience.
- Optional Google sign-in and Resend password recovery require separate provider configuration. The admin view shows service availability only.

AI starts disabled. Workspace uploads are stored in MongoDB and do not automatically call Gemini. Read the [data rules and deployment guide](docs/DEPLOYMENT.md) before enabling it. Live provider generation, OAuth and email delivery require separate verification. The assistant uses keyword retrieval and saved exchanges, without streaming or conversational memory.

## Configuration

| Setting | Purpose |
| --- | --- |
| PORT, CLIENT_URL | API port and exact web origin. Defaults are 5108 and http://127.0.0.1:5182 |
| MONGODB_URI | A MongoDB connection string including the database name |
| JWT_ACCESS_SECRET, JWT_REFRESH_SECRET | Independent private signing secrets of at least 32 characters |
| JWT_ACCESS_EXPIRY, JWT_REFRESH_EXPIRY | Durations such as 15m and 7d |
| VITE_API_URL | Browser API base including /api. Defaults to the same-origin /api proxy |
| GEMINI_API_KEY, GEMINI_MODEL, GEMINI_DATA_POLICY | Server-only provider settings, disabled by default |
| GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_CALLBACK_URL | Optional Google OAuth client and callback |
| EMAIL_FROM, EMAIL_API_KEY | Verified Resend sender and API key |
| NODE_ENV, TRUST_PROXY_HOPS | Set production mode and trusted proxy depth on the backend host |

Use process settings first, then the root `.env`, then missing keys from `server/.env`. Keep server secrets out of VITE_ variables. Restart both services after changing configuration.

## Build and verify

```powershell
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm test:e2e
pnpm audit
```

The test suites launch isolated MongoDB processes. Browser tests use installed Chrome on port 5196 and rebuild the client and API. The built API starts with `pnpm --filter server start`. The frontend output is `client/dist`. Use a host with the API proxy and history fallback described in [deployment](docs/DEPLOYMENT.md).

The stack uses React 19, Vite 8, Tailwind 4, React Router, React Query, Zustand, Express 5, Mongoose 9, Zod 4, TypeScript 6 and the Google Gen AI SDK. See [architecture](docs/ARCHITECTURE.md) and [fixes and verification](docs/BUG_FIX_REPORT.md).


