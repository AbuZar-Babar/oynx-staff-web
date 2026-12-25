# Staff API in development

The [Laravel development service](https://oynx-laravel-api-dev.onrender.com) serves the staff API. Run React through Vite and reuse `apps/web/src/hospital.ts`. The proxy forwards relative requests to Laravel. The client handles sign-in, session cookies, and the CSRF token for writes. Permissions depend on the staff account.

| Endpoint | Use |
| --- | --- |
| `GET /front-desk/snapshot?date=YYYY-MM-DD` | Daily schedule, patients, doctors, and CSRF token |
| `GET /front-desk/slots?doctor=ID&date=YYYY-MM-DD` | Available start times for that doctor |
| `POST /front-desk/patients` | Register a synthetic patient |
| `POST /front-desk/appointments` | Create a staff booking |
| `POST /front-desk/appointments/{id}/reschedule` | Move a scheduled appointment to a new time with the same doctor |
| `POST /front-desk/appointments/{id}/cancel` | Cancel an appointment |
| `GET /front-desk/remote-requests` | Pending patient requests |
| `POST /front-desk/remote-requests/{uuid}/link` | Link the patient after reception verifies identity in person |
| `POST /front-desk/remote-requests/{uuid}/approve` | Approve a verified request and book the slot |
| `POST /front-desk/remote-requests/{uuid}/decline` | Decline a request |
| `GET /management/overview?date=YYYY-MM-DD` | Admin-only overview |

Dates and times use Asia/Karachi. Handle `401` by signing in, `403` as a permission issue, `419` by refreshing the session or CSRF token, and `409` or `422` by showing the conflict or validation message. A slot can become unavailable after it was listed, so let staff refresh availability before retrying.

Start with the types and payloads in the client and `packages/contracts`. If you have access to the original project, its [API contract](https://github.com/AbuZar-Babar/oynx-hospital/blob/codex/account-handoff/docs/api-contract.md) includes detailed permissions and request shapes. Verify changes against development with synthetic data.
