# CareerAI web client

Run commands at the repository root. See the [workspace guide](../README.md) for setup and [deployment notes](../docs/DEPLOYMENT.md) for the API proxy and SPA fallback.

Vite reads public settings from the root environment. Only expose browser-safe values with the VITE_ prefix. The client imports the shared TypeScript source through its Vite alias. Keep changes to contracts consistent with the API and rebuild the shared package after edits.
