# Architecture

## Request flow

The Vite client uses React Router and lazy page imports. Zustand holds the current account and access token in memory. Only theme and sidebar preferences persist locally. React Query caches server reads by endpoint, invalidates relevant data after mutations and clears account data on logout.

The browser calls /api through Vite locally or a same-origin hosting rewrite. Express applies Helmet, origin checks, credentialed CORS, payload limits and per-process rate limits. Controllers use Zod-parsed input and the authenticated account ID. MongoDB stores user records and feature documents. The shared workspace builds Node-compatible JavaScript and declarations under shared/dist. Vite consumes the TypeScript entry directly.

## API surface

All paths below are relative to /api. Responses use a success flag with data, a message or a safe error. The file endpoint returns a PDF download.

| Area | Routes | Storage and behavior |
| --- | --- | --- |
| Readiness | GET /health, GET /auth/config | Database readiness and public capability flags |
| Guest trial | POST /trial/session, /trial/resume, /trial/match, /trial/interview | Temporary checks with server-side quotas. No account history access. |
| Authentication | POST /auth/signup, /auth/login, /auth/session, /auth/refresh, /auth/logout, /auth/forgot-password, /auth/reset-password/:token | Users, bcrypt password hashes, token digests and reset expiry |
| Profile | GET /auth/me, PUT /auth/profile | Authenticated name and HTTPS avatar changes |
| Google | GET /auth/google, /auth/google/callback | Optional state cookie, verified email and provider ID |
| Resumes | POST /resumes/upload, GET /resumes, GET or DELETE /resumes/:id, GET /resumes/:id/file, POST /resumes/:id/parse | Original PDF, extracted text and optional structured fields |
| Analysis | POST /ats/analyze, GET /ats | Direct upload or existing resume ID, saved reports |
| Matching | POST /jd-matcher/analyze, GET /jd-matcher, GET or DELETE /jd-matcher/:id | Saved job description and match details |
| Interviews | POST /interviews/start, /interviews/:id/answer, /interviews/:id/finish, GET /interviews, /interviews/:id | Configuration, questions, evaluations and scorecard |
| Learning | POST /learning/generate, GET /learning, GET or DELETE /learning/:id, PATCH /learning/:id/toggle | Plans, timestamps and per-topic completion |
| Assistant | POST /rag/upload, /rag/ask, GET /rag/documents, /rag/history, DELETE /rag/documents/:id | Document chunks, answers and source snippets |

## Session and access boundaries

Registration and sign-in set an HttpOnly, SameSite Strict refresh cookie scoped to /api/auth. Production marks it Secure. Bootstrap and refresh rotate this cookie and return a short-lived access JWT. The client shares pending refreshes and uses browser locks where available. MongoDB stores at most ten recent refresh digests per user. Optimistic concurrency prevents two writes from consuming one token successfully. Old sessions need to sign in again after this migration.

The API verifies the JWT and looks up the account on protected requests. Logout removes the active refresh digest. An issued access token expires at its configured deadline. Password reset increments the account token version and revokes every refresh session. Google sign-in cannot silently take over a matching password account. Admin navigation uses the stored role. No privileged management API is exposed.

## Guest access

The trial session sets an opaque HttpOnly, SameSite Strict cookie scoped to /api/trial and marked Secure in production. MongoDB keeps its SHA-256 digest, an expiry and independent counters for resume analysis, job matching and interviews. Both the cookie and the record expire after one year. The API checks expiry even before TTL cleanup. Clearing cookies or switching browsers can start another trial. Issuance is limited to five sessions per IP per hour per process. Reviews are limited to 15 per IP per minute.

The server reserves a turn with an atomic conditional decrement and restores it on processing errors. Submitting all three interview answers uses one turn. Signed-in quick checks require a verified bearer token and skip guest counters. The trial never writes uploads, job descriptions, interview answers or reports to MongoDB. Optional Gemini coaching requires a request matching the active server data policy. Private feature routes still require authentication and apply account ownership checks.

## AI and data retention

Workspace uploads are processed in memory and stored under the authenticated owner. Downloads are authenticated. Deleting a document leaves previous reports, saved questions, answers and cited snippets in their respective collections. Consider a retention and account deletion policy before handling real personal data.

The assistant ranks owner-scoped, roughly 500-word chunks using query term overlap and sends at most six bounded extracts. It supports general guidance without documents. It has no Pinecone, LangChain, embeddings or Cloudinary dependency. Source IDs are mapped to stored passages. This ranking can miss synonyms and citations can be inaccurate.

AI calls use separate task instructions, untrusted JSON input, a structured output schema and local Zod validation before saving. Prompt controls reduce risk but cannot guarantee factual accuracy. Review output and third-party links. The client skips raw HTML, remote Markdown images and non-HTTPS links.

The dashboard combines authenticated lists, uses the latest resume analysis and match, the latest completed interview and the newest plan. Activity is ordered by record time. Large accounts may require pagination, a dedicated overview query and a shared rate-limit store across instances.
