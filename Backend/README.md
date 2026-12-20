# Winter Ledger Backend

Node.js 22.12+, TypeScript, Express 5, MongoDB Atlas, Socket.IO, Cloudinary, and Groq. No AWS services are used by this backend.

## Run Locally

From `Backend/`:

```bash
npm ci
```

Copy `.env.example` to `.env` and fill in the values. In PowerShell:

```powershell
Copy-Item .env.example .env
```

```bash
npm run dev
```

The API defaults to `http://localhost:5000/api/v1`. Liveness: `/health`; database readiness: `/ready`.

| Configuration | Required For |
|---|---|
| `MONGODB_URI` | Atlas database connection. Allow your IP in Atlas Network Access and use a database user with read/write access to the application database. Transactions require a replica set, as provided by Atlas. |
| `JWT_SECRET` | Authentication; use a randomly generated secret of at least 32 characters. |
| `CLIENT_ORIGINS` | Comma-separated allowed frontend origins, including the scheme and port. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Server-side image uploads and temporary private evidence downloads. No unsigned upload preset is needed. |
| `GROQ_API_KEY`, `GROQ_TEXT_MODEL`, `GROQ_VISION_MODEL` | AI assessments. Select current model IDs in your Groq console; the text model must support JSON mode, and the vision model must support image inputs and JSON mode. |
| `OPENWEATHER_API_KEY` | Weather Risk Agent; requires access to OpenWeather One Call 3.0. |

Other values in `.env.example` configure ports, upload limits, nearby notification radius, care freshness, funding caps, and reviewer counts. Optional providers return `503` when unconfigured; they do not prevent authentication and other database-backed routes from starting. Secrets never belong in frontend environment variables.

## API

Successful responses use `{ "data": ... }`; errors use `{ "error": { "code": "...", "message": "..." } }`. List endpoints accept `page` and `limit` (maximum 100). IDs are MongoDB ObjectId strings. Dates are ISO 8601 UTC timestamps. GeoJSON coordinates are **[longitude, latitude]**.

Register or log in to obtain a token, then send `Authorization: Bearer <token>`. Registration always creates a member account; clients cannot assign reviewer or administrator roles.

| Method | Route (under `/api/v1`) | Access / Purpose |
|---|---|---|
| POST | `/auth/register` | Public; `{name, email, password}`. Password minimum: 12 characters. |
| POST | `/auth/login` | Public; `{email, password}`. |
| GET / PATCH | `/auth/me` | Current user; profile, location, and nearby-alert opt-in. |
| POST | `/media` | Authenticated multipart image upload: `purpose` and `file`. |
| GET | `/media/:id/url` | Public animal image URL or temporary evidence URL for the owner / reviewer. |
| POST | `/reports` | Create a rescue report and optionally reference an existing `animalId`. |
| GET | `/reports` | Public open reports; optional `lat`, `lng`, and `radius` in meters. |
| GET | `/animals` | Public paginated animal catalog, including animals already in care, their latest reports, and public photographs. |
| GET | `/animals/:id` | Public animal identity, report history, placement dates, and verified care notes. |
| POST | `/reports/:id/assistance` | Authenticated food / blanket, veterinary, or transport pledge: `{type, note}`. Notifies the reporter. |
| POST | `/shelters` | Register a shelter owned by the current user. |
| GET | `/shelters` | Public available shelters; optional `lat`, `lng`, `radius`, and `species`. Exact coordinates and addresses are excluded. |
| GET | `/shelters/mine` | Current user's shelters, including their private addresses and coordinates. |
| PATCH | `/shelters/:id` | Owner changes `{accepting: boolean}`. |
| POST | `/placements` | Owner accepts a rescue into their shelter: `{reportId, shelterId, endsAt}`. |
| GET | `/placements` | Caregiver's placements; reviewers can see the review queue. |
| POST | `/placements/:id/evidence` | Caregiver submits arrival `{photoIds}` before review begins. |
| POST | `/placements/:id/reviews` | Independent reviewer submits `{decision, note}`. |
| POST | `/placements/:id/checkout` | Caregiver ends placement and releases the bed. |
| POST | `/placements/:id/care` | Caregiver submits `{note, photoIds}` for an active verified placement. |
| GET | `/placements/:id/care` | Caregiver / reviewer retrieves care evidence records. |
| POST | `/care/:id/reviews` | Independent reviewer submits `{decision, note}`. |
| POST | `/funding` | Caregiver requests reimbursement for verified care. |
| GET | `/funding` | Requester's funding records; reviewers can see all requests. |
| POST | `/funding/:id/reviews` | Independent reviewer submits `{decision, note, amountINR?}`. |
| GET | `/notifications` | Current user's persisted notification inbox. |
| GET | `/rewards` | Current user's rewards from independently verified placements. |
| PATCH | `/notifications/:id/read` | Mark an owned notification read. |
| GET | `/agents` | List the seven agent identifiers. |
| POST | `/agents/assessments` | Run an advisory Groq assessment for an owned record or as a reviewer. |
| GET | `/agents/assessments/:id` | Assessment creator / reviewer retrieves its result. |

Review decisions are `approve` or `reject`, with a note of at least 10 characters. Reviewer permissions are assigned using a local operator command after the account registers:

```bash
npm run user:role -- reviewer@example.com reviewer
```

### Example Bodies

Use `PATCH /auth/me` to opt in to nearby notifications:

```json
{
  "city": "Delhi",
  "nearbyNotifications": true,
  "location": { "type": "Point", "coordinates": [77.2, 28.6] }
}
```

Upload a photograph with `POST /media` using multipart fields `purpose=animal` and `file=<image>`. Use the returned `id` in `POST /reports`:

```json
{
  "name": "Bhura",
  "species": "dog",
  "photoId": "<uploaded-media-id>",
  "location": { "type": "Point", "coordinates": [77.2, 28.6] },
  "city": "Delhi",
  "neighborhood": "Lodhi Colony",
  "condition": "Shivering outside the park gate",
  "needs": ["shelter", "blankets"],
  "urgent": true
}
```

Media purposes are `animal`, `shelter`, `care`, or `receipt`. Only JPEG, PNG, and WebP are accepted. Animal photos are public; shelter, care, and receipt images use Cloudinary authenticated delivery. Uploaded media must belong to the submitting user and have the correct purpose for each endpoint.

Use `POST /shelters` before accepting a placement. Registration can happen on demand:

```json
{
  "name": "Warm Verandah",
  "kind": "Home Verandah",
  "city": "Delhi",
  "neighborhood": "Lodhi Colony",
  "address": "Private shelter address",
  "location": { "type": "Point", "coordinates": [77.2, 28.6] },
  "photoId": "<shelter-media-id>",
  "capacity": 2,
  "species": ["dog", "cat"],
  "availableFrom": "<ISO-8601-UTC-start>",
  "availableUntil": "<ISO-8601-UTC-end>"
}
```

Use `POST /funding` after the minimum placement duration and a recent independently verified care update:

```json
{
  "placementId": "<placement-id>",
  "category": "food",
  "amountINR": 1200,
  "description": "Three bags of winter animal food",
  "incurredAt": "<ISO-8601-UTC-expense-date>",
  "receiptId": "<receipt-media-id>",
  "expenseKey": "vendor-name-invoice-001"
}
```

Categories: `bedding`, `food`, `medical`, `transport`. Exact receipt-byte duplicates and reused expense keys are rejected. Pending requests reserve policy-window capacity; reviewers must agree on the same approved amount. Approval does **not** execute a payment or create a simulated transaction.

## Groq Agents

| Agent Identifier | `entityType` | Evidence / Output |
|---|---|---|
| `animal_identity` | `report` | Compare the report image to up to four nearby candidate animals; suggest matches for human review. |
| `shelter_matching` | `report` | Rank up to ten nearby shelters selected by availability, capacity, and species. |
| `care_verification` | `placement` or `care` | Compare animal and care photos; identify visible conditions and missing evidence. |
| `expense_verification` | `funding` | Read the receipt image and compare it to the expense claim. |
| `fraud_risk` | `funding` | Assess supplied care / funding history and exact receipt-image reuse signals. |
| `fund_allocation` | `funding` | Recommend an amount bounded by the request and configured cap; available donation funds still require verification. |
| `weather_risk` | `report` | Assess provider forecasts and reported exposure; requires the optional weather key. |

```json
{
  "agent": "care_verification",
  "entityType": "placement",
  "entityId": "<placement-id>"
}
```

Assessments are explicit API operations, not automatic jobs. The backend stores the structured result, model, evidence IDs, actor, and timestamp. Invalid provider output returns `502`; unconfigured providers return `503`. No agent modifies identity, care verification, reviewer votes, or financial state. Image identity uses model comparisons of nearby candidates, not a persistent embedding index or guaranteed re-identification.

## Live Notifications

Connect with `socket.io-client` using `auth: { token }`. The server joins the authenticated user to their own room and emits `notification:new`; clients cannot join arbitrary rooms or broadcast notifications.

New reports notify opted-in users with saved locations within `NEARBY_RADIUS_METERS` (up to 500 nearest recipients per report). Placement and funding reviews notify the caregiver / requester. Notifications are persisted before emission; use the inbox API to retrieve missed events. WebSocket connections close when the access token expires, so reconnect with a new token.

This implementation runs as a single backend process. Multiple instances require a shared Socket.IO adapter and appropriate load-balancer stickiness for polling. Background browser/mobile push, scheduled reminders, and FCM are not wired yet.

## Verification and Funding Rules

- Shelter reservations and occupancy updates use MongoDB transactions to prevent overbooking.
- Placements remain pending until independent review; self-sheltering requires two different independent reviewers.
- Caregivers and reporters cannot review their own placement, care, or funding requests.
- Reporter rewards are issued after verification and only once per rescue report.
- Funding requires an active verified placement, the configured minimum care duration, recent verified photographic care, a dated receipt, and policy caps.
- Funding approval requires at least two distinct reviewers agreeing on the same amount. Rejection ends the review; an approved request is not a disbursement.
- Private shelter coordinates and addresses are omitted from public responses. Private media access is restricted to its uploader and reviewers.

## Checks

```bash
npm run typecheck
npm run build
npm test
```

Tests start an isolated MongoDB replica set with `mongodb-memory-server-core`, never your Atlas database. Its first test run downloads a MongoDB binary; alternatively set `MONGOMS_SYSTEM_BINARY` to an installed `mongod` executable and `MONGOMS_VERSION` to its version. Installing the backend does not download a test database binary. Provider calls are mocked and do not require credentials.

The frontend connects to these APIs through its Vite proxy in development. It supports authentication, reports and uploads, shelter reservations, arrival evidence, care updates, reviewer queues, funding requests, Groq assessments, and Socket.IO notifications. Public shelter markers use rounded area coordinates; owners can see their exact private shelter locations.

Blockchain settlement, donation processing, resource inventory, adoption, email verification / password recovery, scheduled weather checks, and background push delivery remain separate implementation work. No blockchain or payment credentials are requested until a real settlement adapter is added.
