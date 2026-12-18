# Working on CareerAI

- Work from the repository root with Node 22.12+ and pnpm 12.29.0. Preserve user changes and author attribution. Keep pnpm-lock.yaml as the workspace lockfile.
- Follow the existing React feature pages, Express routes, services and Mongoose models. Put cross-workspace contracts in shared/src. Compile with `pnpm --filter shared build` after contract changes. Keep generated files under dist.
- Preserve ownership filters, validated inputs, cookie rotation and safe errors. Never log credentials, reset links, resumes, prompts or model output. Keep real environment files and local databases out of version control.
- Use isolated test databases and synthetic content. Do not enable the AI provider in automated tests. Verify the applicable terms before using external services. Label AI scores as estimates and avoid adding unverified qualifications.
- Keep UI tokens in client/src/index.css. Test light and dark modes, keyboard access and compact widths. Avoid hardcoded dashboard values and demo sessions.
- Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` and `pnpm test:e2e`. Review `pnpm audit` after dependency changes. Record provider checks that could not be run.
- Public deployment, external credential changes and history rewrites require explicit approval.
