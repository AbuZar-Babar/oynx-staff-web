# Oynx Hospital Staff Web

React and TypeScript starter for the staff front desk. It includes the current sign-in, schedule, appointment request review, and an Admin-only development view. Read the [team assignment](AGENTS.md) and [API notes](docs/API.md) before changing the integration.

## Run against development

Install Node.js 24. In PowerShell, from this repository's root, run:

```powershell
npm ci
Copy-Item apps/web/.env.example apps/web/.env.local
npm run dev -- --host localhost --strictPort
```

Open [staff sign-in](http://localhost:5173/staff-sign-in) and use the named synthetic staff login supplied by AbuZar. The config routes staff requests through the local Vite proxy to the deployed Laravel development API. The browser signs in with a staff session. Laravel handles database access.

For local UI work with in-memory fixtures, set `VITE_HOSPITAL_LOCAL=false` in `apps/web/.env.local` and restart Vite.

## Checks

```powershell
npm run typecheck
npm test
npm run build
```
