# Winter Ledger Frontend

React, TypeScript, Tailwind CSS, Leaflet, and Socket.IO. Application data comes from the Winter Ledger backend.

## Run Locally

Start the backend using its README and configured Backend/.env, then from Frontend/:

```bash
npm ci
npm run dev
```

Open http://localhost:3000. The Vite development server forwards /api and /socket.io to http://localhost:5000.

Optional public settings are listed in .env.example: VITE_API_URL is the backend origin (without /api/v1); VITE_SOCKET_URL is the Socket.IO server origin. Leave both empty for the local proxy. For a custom backend port, set BACKEND_PROXY_TARGET when launching Vite. Production hosting must provide equivalent reverse proxy routes or explicit public backend origins with matching CORS configuration.

Never put Cloudinary, Groq, MongoDB, or JWT secrets in frontend environment variables.

## Connected Flows

- Registration, login, session expiry, logout, profile editing, and nearby-alert preferences.
- Animal reports with mandatory live camera capture and server-generated identities.
- Shelter registration, owned shelter reservations, and on-demand personal sheltering.
- Arrival photographs, care updates, independent reviews, and checkout.
- Expense receipts, funding reviews, and advisory Groq assessments.
- Durable notification inbox and authenticated Socket.IO updates.

Access tokens are stored in sessionStorage. Domain records are loaded from the API, without a local demo-data fallback. Donation payments and blockchain settlement are not enabled.

Reviewer accounts are assigned from the backend operator command; registering through the frontend creates a member account.

## Checks

```bash
npm run lint
npm run build
npm test
```

Frontend tests use isolated DOM fixtures and mocked API responses. Backend integration tests use a separate temporary MongoDB replica set.

Incident reporting requires camera permission and HTTPS (or localhost during development). Take a live photo before continuing; camera photos can be retaken.
