# CareerAI bug fix and verification report

## Immediate security action

Treat the MongoDB database user's password as compromised. A URI with embedded credentials was present in the tracked environment example in both reachable commits, 1921afc and fcc49a0. The current template contains no live credentials. Rotation and a review of Atlas access logs are still required by the account owner. Cleaning this checkout does not remove historical copies.

A targeted scan of reachable Git history found no additional matches for the tested API key and private key patterns. This is not an exhaustive credential audit. Local edits also included values resembling MongoDB, JWT, Cloudinary and Pinecone credentials. Their validity was not tested. The original working file is preserved in ignored .env.previous.local. Keep that file private, including in synced folders. The pre-existing untracked npm lock was preserved in ignored .qa/package-lock.original.json. Neither backup is loaded as application configuration.

A separate ignored .env was generated with random local JWT keys and a loopback database. No external account was changed. No provider credential was rotated, Git history rewritten or public deployment attempted.

## Diagnosis and repairs

| Finding | Cause | Change |
| --- | --- | --- |
| DBPathInUse and Vite command-lock errors on repeat startup | A second launch attempted to use the running database directory and Vite workspace | Check the local MongoDB listener with a ping, verify the CareerAI frontend and API, and start only missing services. Preserve existing locks and processes |
| Client type checking failed | Incorrect value imports of React types, unused imports and incompatible motion variants | Correct type imports, remove unused code and use native UI transitions |
| Shared exports failed in the browser | Package entry targeted source TS while generated CommonJS files lived alongside source | Build JS and declarations under dist for Node and resolve shared source directly in Vite |
| Inconsistent Windows development and install | Mixed lockfiles, different TypeScript and Zod majors, Unix-only cleanup and missing build prerequisites | Pin pnpm, align versions, use pnpm parallel scripts and compile shared first |
| Startup stopped on an unavailable MongoDB server | The original connection attempted IPv6 localhost and exited on failure. Duplicate user indexes raised warnings | Default to IPv4 loopback, retry initial failures, expose readiness, remove duplicate indexes and provide a local MongoDB helper |
| First verification of Mongoose 9 failed to initialize collections | Disabling all buffering interfered with index creation before connection | Keep normal model initialization and gate database routes on connection state |
| Leaked configuration and API details | Environment resolution depended on the working directory and AI key. Logs included secrets and reset links. Error responses exposed raw details | Load root and server configuration predictably, remove secret-bearing logs and return centralized safe errors |
| Untrusted profile and feature input | Validation results were discarded and unrestricted profile bodies reached update queries | Use parsed objects, a strict profile schema, typed limits, validated indices and owner-scoped queries |
| Reload lost login and parallel failures could rotate one token repeatedly | Startup set the user without authenticating, rejected login triggered refresh, theme changes reran bootstrap | Use one session restoration operation, coordinate refresh, keep access tokens in memory and clear account caches on logout |
| Demo admin and unsafe session handling | Client had a demo identity, refresh tokens were stored raw, expiry was fixed and password reset only cleared refreshes | Remove the bypass, hash refresh tokens, enforce expiry and rotation, check a token version and revoke sessions on password reset |
| Google or password recovery could fail silently | Google routes ran without a strategy and redirected with JWTs in URLs. Password reset only printed a link | Conditional configuration, state and verified-email checks, cookie exchange, optional Resend delivery and single-use reset tokens |
| Invalid resumes saved as usable files | Broad MIME allowlist and swallowed extraction errors | Validate extension, media type, size, PDF signature, page count and extracted text. Reject unreadable input and provide owner-only preview and download |
| Missing history and misleading scores | Analyzer returned transient results and the overview used constants | Store reports, read real account lists, show latest values, empty states, activity and recommendations. Label estimates explicitly |
| Unchecked AI output and automatic resume transmission | Each service built its own legacy model call and accepted arbitrary JSON | Centralize model selection, timeout, quota errors and schema validation. Default AI off and separate uploading from explicit processing |
| Reference answers and history were unreliable | Documents were concatenated in order, identifiers could collide and history was held in the page | Rank owner-scoped chunks, map numbered references, read saved exchanges and render Markdown with HTML and unsafe URLs excluded |
| Stale assistant uploads and learning checkboxes | Query invalidation missed sibling document/history keys and topic controls waited for a refetch | Refresh related assistant lists and reflect pending topic changes until the server responds. Check saved progress after reload |
| Unfinished learning and interview navigation | The UI did not fully reuse saved records and invalid topic indices could throw | Reopen sessions and reports, validate answers and indices, calculate completion from saved topics and display weekly resources |
| Inconsistent navigation, mobile wrapping and production payload | Decorative layouts, fixed screens, remote fonts and a development runtime in the production output | Shared theme variables, local Inter, native dialogs, keyboard menus, responsive grids, lazy routes and production React bundles |
| Deployment depended on local hosts | Fixed proxy destination, no SPA fallback, runtime secrets and proxy assumptions were unclear | Add environment-driven local proxy, exact origin checks, rate limits, Render blueprint, Vercel rewrites and documented production settings |

## Dependency decisions

- Node 22.12.0 and pnpm 12.29.0 were used on Windows. TypeScript 6.0.3 and Zod 4.6.7 align workspaces. Explicit strict checking remains enabled. Oxlint runs across client, server, shared and tests.
- Updated affected Express, Multer, Axios, React Router, Vite and transitive dependencies after the audit. Replaced concurrently with pnpm's parallel runner. Pinned Mongoose 9.13.4 to bring in the patched MongoDB driver and comply with pnpm's release-age check. Updated save hooks per the [Mongoose 9 migration guide](https://mongoosejs.com/docs/migrating_to_9.html).
- Replaced @google/generative-ai with @google/genai 3.9.0 following [Google's SDK guidance](https://ai.google.dev/gemini-api/docs/libraries). The adapter requests [structured output](https://ai.google.dev/gemini-api/docs/structured-output) and validates it locally. Upgraded pdf-parse to 2.4.5 and release parser resources in a finally block.
- Added react-markdown and self-hosted Inter. Removed unused date-fns, Framer Motion and Recharts. Native labeled meters replace the fabricated radar chart. Removed unused Cloudinary setup, request logging with sensitive URLs and obsolete typings. Pinecone and LangChain were never active integrations in this checkout.
- Added Playwright and mongodb-memory-server-core as development dependencies. The latter runs a real MongoDB process. One transitive package, node-domexception, still emits a deprecation notice.

## Verification

The original project did not contain an automated test suite. The new suites use only isolated synthetic records. The browser loads production assets against Express and MongoDB without a mocked HTTP success path.

| Check | Result |
| --- | --- |
| pnpm install --frozen-lockfile | Passed, including pnpm supply-chain checks |
| pnpm typecheck and pnpm lint | Passed across the workspaces |
| pnpm build | Shared, client and server passed. The final client bundle excludes the development React runtime |
| pnpm test | Seven API tests passed. Includes login, bcrypt, rotation, replay rejection, password reset, ownership, profile validation, PDF validation and byte-for-byte download |
| pnpm test:e2e | Four Chrome tests passed at 1340, 820 and 390 px, including both themes, account persistence, routes, uploads, settings, logout and saved-data views |
| Saved-data scenarios | Isolated fixtures exercised score display, both admin guard outcomes, Markdown safety, code blocks, topic toggling and persistence after reload |
| Browser inspection | Checked rendered screenshots and horizontal overflow. Keyboard checks covered Enter, Space, Tab, Escape and focus return on the profile menu and mobile drawer. The three navigation runs monitored warnings, console errors, page exceptions, failed HTTP responses and non-aborted network failures |
| Local development and production smoke checks | Vite proxy and API returned a connected database. The compiled production server returned 200 when ready and 503 without a database. Allowed-origin CORS and the 429 sign-in limit were checked |
| Security and repository hygiene | pnpm audit reported no known vulnerabilities at verification time. git diff --check passed. Ignored environment files and generated browser assets were checked for accidental inclusion of local secrets |
| AI verification boundary | Synthetic requests exercised disabled-provider errors for parsing, analysis, matching, interview start, roadmap and chat. Invalid JSON and invalid score bounds were rejected. No live model calls were made |

## Limitations and release checks

- The current development configuration leaves Gemini, Google OAuth and password-reset delivery disabled. Provider success paths, quota behavior, generated report quality, source accuracy and live email delivery remain unverified. The tests use synthetic stored reports to check rendering separately from model generation.
- Atlas networking, provider proxy behavior, external avatar loading, cloud cold starts and the live Vercel and Render deployment remain unverified. Replace the reserved backend hostname in vercel.json before publishing. See [deployment and provider eligibility](DEPLOYMENT.md).
- Use synthetic examples with the development database. Storage is in MongoDB. Scanned PDFs require OCR elsewhere. DOCX was previously accepted as raw text with no working decoder and is rejected. History and derived records can outlive the source document.
- The assistant answers each question separately and does not stream. Keyword overlap is limited compared with semantic retrieval. The admin page provides configuration status only. There is no user-management or AI billing dashboard.
- The original README credited [Siddardha Gorle](https://github.com/siddardha17) and described educational and portfolio purposes. No standalone license was found. That attribution is preserved.

## Windows restart

Run at the repository root in PowerShell or CMD. Skip the database helper if another MongoDB instance is already serving the configured URI.

```powershell
pnpm install --frozen-lockfile
node scripts/setup.mjs
pnpm dev:db
```

In a second terminal run `pnpm dev`. Open [the frontend](http://127.0.0.1:5182) and check [API readiness](http://127.0.0.1:5108/api/health). The previous default ports conflicted with running processes. The new local defaults are 5182 and 5108.

## File inventory

The list below includes modified, added and removed paths relative to the repository root. The generated files removed from shared/src are now produced under the ignored shared/dist directory.

- `.env.example`
- `.gitignore`
- `.vercelignore`
- `AGENTS.md`
- `client/index.html`
- `client/package.json`
- `client/public/favicon.svg`
- `client/README.md`
- `client/src/App.css`
- `client/src/App.tsx`
- `client/src/components/ErrorBoundary.tsx`
- `client/src/components/layout/AppLayout.tsx`
- `client/src/components/layout/AuthLayout.tsx`
- `client/src/components/layout/ProtectedRoute.tsx`
- `client/src/components/layout/Sidebar.tsx`
- `client/src/components/ui/Controls.tsx`
- `client/src/components/ui/Spinner.tsx`
- `client/src/features/admin/pages/AdminDashboardPage.tsx`
- `client/src/features/ats-analyzer/pages/ATSAnalyzerPage.tsx`
- `client/src/features/auth/pages/AuthForm.tsx`
- `client/src/features/auth/pages/ForgotPasswordPage.tsx`
- `client/src/features/auth/pages/GoogleCallbackPage.tsx`
- `client/src/features/auth/pages/LoginPage.tsx`
- `client/src/features/auth/pages/ProfilePage.tsx`
- `client/src/features/auth/pages/ResetPasswordPage.tsx`
- `client/src/features/auth/pages/SignupPage.tsx`
- `client/src/features/dashboard/pages/DashboardPage.tsx`
- `client/src/features/jd-matcher/pages/JDMatcherPage.tsx`
- `client/src/features/Landing.tsx`
- `client/src/features/learning/pages/LearningPage.tsx`
- `client/src/features/mock-interview/pages/MockInterviewPage.tsx`
- `client/src/features/rag/pages/RAGPage.tsx`
- `client/src/features/resume/pages/ResumeListPage.tsx`
- `client/src/features/resume/Upload.tsx`
- `client/src/index.css`
- `client/src/lib/api.ts`
- `client/src/lib/data.ts`
- `client/src/lib/navigation.ts`
- `client/src/lib/queryClient.ts`
- `client/src/main.tsx`
- `client/src/store/authStore.ts`
- `client/tsconfig.app.json`
- `client/vite.config.ts`
- `docs/ARCHITECTURE.md`
- `docs/BUG_FIX_REPORT.md`
- `docs/DEPLOYMENT.md`
- `package.json`
- `playwright.config.mjs`
- `pnpm-lock.yaml`
- `pnpm-workspace.yaml`
- `README.md`
- `render.yaml`
- `scripts/dev.mjs`
- `scripts/local-db.mjs`
- `scripts/setup.mjs`
- `server/package.json`
- `server/src/app.ts`
- `server/src/config/cloudinary.ts`
- `server/src/config/database.ts`
- `server/src/config/env.ts`
- `server/src/config/index.ts`
- `server/src/features/ats/routes.ts`
- `server/src/features/ats/service.ts`
- `server/src/features/auth/controller.ts`
- `server/src/features/auth/model.ts`
- `server/src/features/auth/routes.ts`
- `server/src/features/auth/service.ts`
- `server/src/features/interview/model.ts`
- `server/src/features/interview/routes.ts`
- `server/src/features/interview/service.ts`
- `server/src/features/jd-matcher/model.ts`
- `server/src/features/jd-matcher/routes.ts`
- `server/src/features/jd-matcher/service.ts`
- `server/src/features/learning/model.ts`
- `server/src/features/learning/routes.ts`
- `server/src/features/learning/service.ts`
- `server/src/features/rag/model.ts`
- `server/src/features/rag/routes.ts`
- `server/src/features/rag/service.ts`
- `server/src/features/resume/model.ts`
- `server/src/features/resume/routes.ts`
- `server/src/features/resume/service.ts`
- `server/src/middleware/auth.ts`
- `server/src/middleware/errorHandler.ts`
- `server/src/middleware/upload.ts`
- `server/src/middleware/validate.ts`
- `server/src/middleware/validateRequest.ts`
- `server/src/server.ts`
- `server/src/utils/ai.ts`
- `server/src/utils/jsonParser.ts`
- `server/tsconfig.json`
- `shared/package.json`
- `shared/src/constants/index.d.ts`
- `shared/src/constants/index.d.ts.map`
- `shared/src/constants/index.js`
- `shared/src/constants/index.js.map`
- `shared/src/index.d.ts`
- `shared/src/index.d.ts.map`
- `shared/src/index.js`
- `shared/src/index.js.map`
- `shared/src/schemas/index.d.ts`
- `shared/src/schemas/index.d.ts.map`
- `shared/src/schemas/index.js`
- `shared/src/schemas/index.js.map`
- `shared/src/schemas/index.ts`
- `shared/src/types/index.d.ts`
- `shared/src/types/index.d.ts.map`
- `shared/src/types/index.js`
- `shared/src/types/index.js.map`
- `shared/src/types/index.ts`
- `shared/tsconfig.json`
- `tests/api.test.mjs`
- `tests/fixture.mjs`
- `tests/workspace.spec.mjs`
- `vercel.json`
