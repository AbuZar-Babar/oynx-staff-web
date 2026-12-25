# Oynx Hospital staff web

## Assignment

Build and refine the React staff interface in `apps/web`. Start with staff sign-in, the appointment schedule, and the request review queue. Check loading, empty, permission-denied, and error states with synthetic data.

Design is up to the user. Follow their direction for layout, images, and visual style. If the user provides a `DESIGN.md`, follow it.

AbuZar owns the Expo patient app, Laravel backend, deployment, and database configuration. Discuss API or shared contract changes with him before changing how the React app talks to the backend.

## Where to work

- `apps/web/src/hospital.ts` wraps the Laravel endpoints, staff session, and CSRF handling. Reuse it when connecting screens.
- `apps/web/src/App.tsx` handles the core staff routes. `StaffSignIn.tsx`, `RequestQueue.tsx`, and `RescheduleAppointment.tsx` implement the current entry points.
- `packages/contracts` provides request and response schemas shared with the upstream project.
- [README.md](README.md) covers setup. [docs/API.md](docs/API.md) describes the live development integration.

## Workflow

Work on a feature branch and open a PR to `main`. Run `npm run typecheck`, `npm test`, and `npm run build` before review. Use a named synthetic staff account for the cloud development environment. Keep credentials and local environment files out of Git.

When an endpoint is missing, record the screen, staff role, required fields or action, and an example response in the PR or an issue. Coordinate the change with AbuZar and use synthetic fixtures to continue the UI work.
