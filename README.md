# Winter Ledger

On a freezing December night, a student finds three puppies shivering on the street. A neighbour is willing to shelter them but cannot afford their care. A stranger is ready to donate but has no way of knowing where the money goes.

**One lacks resources. The other lacks trust.**

**Winter Ledger** addresses this gap through a community-driven shelter network that connects animals in need with willing caregivers. Using AI-assisted verification and blockchain-powered smart contracts, the platform transparently routes donations to verified shelterers.

**Tech Stack:** [![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/) [![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/) [![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org/) [![Socket.IO](https://img.shields.io/badge/Socket.IO-010101?style=flat-square&logo=socketdotio&logoColor=white)](https://socket.io/) [![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=flat-square&logo=mongodb&logoColor=white)](https://www.mongodb.com/) [![Solidity](https://img.shields.io/badge/Solidity-363636?style=flat-square&logo=solidity&logoColor=white)](https://soliditylang.org/) [![AWS](https://img.shields.io/badge/AWS-FF9900?style=flat-square&logoColor=white)](https://aws.amazon.com/)

![Winter Ledger homepage preview](docs/images/t6-hero.png)

## Proposed Solution

Winter Ledger lets people report animals with photographs and GPS locations, connect with nearby caregivers, and offer temporary shelter or essential resources. Each animal has a persistent profile, care history, and dedicated blockchain wallet. AI assists with identification, evidence verification, and funding recommendations, while independent reviewers approve eligible requests and smart contracts enforce funding policies. Regular care updates and transparent transaction records help donors track their contributions.

## Application Workflow

![Winter Ledger application workflow](docs/images/WinterLedger-Flow.png)

## AWS Deployment and Integrations

This is a future deployment reference. The current backend uses MongoDB Atlas, Cloudinary, and Groq, with no AWS service dependencies. See [Backend setup and API documentation](Backend/README.md).

| AWS Service | Use Case |
|---|---|
| [![Application Load Balancer](https://img.shields.io/badge/Application_Load_Balancer-8C4FFF?style=for-the-badge)](https://aws.amazon.com/elasticloadbalancing/application-load-balancer/) | Route HTTPS and WebSocket traffic to the application hosted on EC2. |
| [![Amazon EC2](https://img.shields.io/badge/Amazon_EC2-FF9900?style=for-the-badge)](https://aws.amazon.com/ec2/) | Host the Next.js frontend, Node.js / Express.js backend, and Socket.IO server. |
| [![Amazon Location Service](https://img.shields.io/badge/Amazon_Location_Service-00875A?style=for-the-badge)](https://aws.amazon.com/location/) | Provide maps, location search, and geospatial services for rescue coordination. |
| [![Amazon S3](https://img.shields.io/badge/Amazon_S3-569A31?style=for-the-badge)](https://aws.amazon.com/s3/) | Store animal photographs, shelter evidence, care updates, and expense receipts. |
| [![Amazon Bedrock](https://img.shields.io/badge/Amazon_Bedrock-01A88D?style=for-the-badge)](https://aws.amazon.com/bedrock/) | Power AI-assisted evidence verification and funding recommendations, subject to independent approval. |
| [![AWS Lambda](https://img.shields.io/badge/AWS_Lambda-FF9900?style=for-the-badge)](https://aws.amazon.com/lambda/) | Run background tasks, including weather checks and alert processing. |

### Deployment Diagram

```mermaid
flowchart TB
    USER(["Users · Shelterers · Donors"])

    subgraph AWS["AWS Cloud"]
        direction TB
        ALB["Application Load Balancer"]
        EC2["Amazon EC2"]

        subgraph SERVICES["AWS Application Services"]
            direction LR
            LOC["Amazon Location Service"]
            S3[("Amazon S3")]
            BED["Amazon Bedrock"]
            LAMBDA["AWS Lambda"]
        end
    end

    subgraph EXTERNAL["External Services"]
        direction LR
        DB[("MongoDB Atlas")]
        BLOCKCHAIN["Blockchain Network"]
        WEATHER["Weather API"]
        FCM["Firebase Cloud Messaging"]
    end

    USER <-->|HTTPS / WebSocket| ALB
    ALB <-->|Traffic Routing| EC2

    EC2 <-->|Geospatial Queries| LOC
    EC2 <-->|Media Storage| S3
    EC2 <-->|AI Inference| BED
    EC2 <-->|Task Execution| LAMBDA

    EC2 <-->|Read / Write| DB
    EC2 <-->|Decentralized Transactions| BLOCKCHAIN
    LAMBDA <-->|Weather Monitoring| WEATHER
    EC2 -->|Notification Events| FCM
    FCM -.->|Real-Time Alerts| USER

    classDef primary fill:#103B73,stroke:#103B73,color:#FFFFFF,stroke-width:2px
    classDef secondary fill:#E8F2FF,stroke:#3974B8,color:#103B73,stroke-width:1.5px
    classDef external fill:#F5F9FF,stroke:#3974B8,color:#103B73,stroke-width:1.5px

    class USER,ALB,EC2 primary
    class LOC,S3,BED,LAMBDA secondary
    class DB,BLOCKCHAIN,WEATHER,FCM external

    style AWS fill:#FFFFFF,stroke:#103B73,stroke-width:2px,color:#103B73
    style SERVICES fill:#F5F9FF,stroke:#3974B8,stroke-width:1px,stroke-dasharray:5 5,color:#103B73
    style EXTERNAL fill:#FFFFFF,stroke:#103B73,stroke-width:2px,stroke-dasharray:6 4,color:#103B73

    linkStyle default stroke:#285B96,stroke-width:1.5px,color:#103B73
```

## Blockchain Integrations

The planned blockchain integration tracks donations and authorized payouts through Solidity smart contracts. Each animal is linked to a dedicated on-chain escrow wallet, while a community pool supports verified care needs across animals. The blockchain network and RPC provider will be selected during implementation.

| Integration | Role in the Application |
|---|---|
| User Wallets | Let donors sign cryptocurrency donations and shelterers receive approved payouts. Private keys remain with the wallet owner. |
| Blockchain RPC Provider | Connect the frontend wallet and Node.js backend to the network for signed transaction submission, contract reads, and event retrieval. |
| Animal Escrow Contracts | Hold animal-specific donations and restrict their use to the respective animal's authorized care expenses. |
| Community Pool Contract | Hold general donations for allocation to verified care requests. |
| Disbursement Contract | Enforce on-chain funding limits, required reviewer approvals, and unique expense identifiers before releasing funds. |
| Transaction Synchronization | Let the backend reconcile contract events and confirmations with MongoDB records, preventing duplicate processing and handling chain reorganizations. |
| Blockchain Explorer | Provide transaction links on animal profiles and donation histories so users can inspect on-chain transfers. |

### Blockchain Integration Diagram

```mermaid
flowchart TB
    DONOR["Donor Wallet"]
    SHELTERER["Shelterer Wallet"]
    APP["Winter Ledger Application"]
    REVIEWERS["Independent Reviewers"]
    RPC["Blockchain RPC Provider"]
    EXPLORER["Blockchain Explorer"]

    subgraph OFFCHAIN["Application Integration"]
        BACKEND["Node.js Backend"]
        AI["AI Verification Agent"]
        DB[("MongoDB Atlas")]
        EVIDENCE[("Evidence Storage")]
        SYNC["Transaction Synchronization Worker"]
    end

    subgraph CHAIN["Blockchain Network"]
        ESCROW["Animal Escrow Contracts"]
        POOL["Community Pool Contract"]
        PAYOUT["Disbursement Contract"]
    end

    DONOR <-->|Connect Wallet| APP
    SHELTERER -->|Expense Request| APP
    APP <-->|Requests and Status| BACKEND
    DONOR -->|Signed Donations| RPC
    BACKEND <--> DB
    BACKEND <--> EVIDENCE
    BACKEND -->|Evidence Assessment| AI
    AI -->|Recommendations| BACKEND
    BACKEND -->|Request Review| REVIEWERS
    REVIEWERS -->|Signed Approvals| BACKEND
    BACKEND <-->|Contract Reads and Authorized Submissions| RPC
    RPC <--> ESCROW
    RPC <--> POOL
    RPC <--> PAYOUT
    ESCROW -->|Restricted Funds| PAYOUT
    POOL -->|Approved Allocations| PAYOUT
    PAYOUT -->|Approved Transfers| SHELTERER
    RPC -->|Contract Events and Confirmations| SYNC
    SYNC -->|Reconciled Records| DB
    SYNC -->|Status Updates| BACKEND
    APP -->|Transaction Links| EXPLORER

    classDef primary fill:#103B73,stroke:#103B73,color:#FFFFFF,stroke-width:2px
    classDef secondary fill:#E8F2FF,stroke:#3974B8,color:#103B73,stroke-width:1.5px
    class APP,BACKEND,DONOR,SHELTERER,REVIEWERS primary
    class RPC,EXPLORER,AI,DB,EVIDENCE,SYNC,ESCROW,POOL,PAYOUT secondary
    style OFFCHAIN fill:#FFFFFF,stroke:#103B73,stroke-width:2px,color:#103B73
    style CHAIN fill:#F5F9FF,stroke:#103B73,stroke-width:2px,color:#103B73
    linkStyle default stroke:#285B96,stroke-width:1.5px,color:#103B73
```

### How It Connects to the Application

1. **Donate:** A donor connects a wallet and signs a donation to an animal escrow or the community pool. The application tracks its status until the required network confirmations are reached.
2. **Request assistance:** A shelterer submits an expense request through the application. Evidence stays in Cloudinary, while MongoDB Atlas stores care records and request details.
3. **Verify and approve:** Groq assists with evidence assessment and allocation recommendations. Independent reviewers authorize eligible amounts. The planned blockchain adapter will submit or relay their verifiable approvals through the RPC provider; AI cannot authorize fund transfers.
4. **Release funds:** The disbursement contract validates approvals, available funds, spending restrictions, and whether the expense has already been paid, then transfers the approved amount to the shelterer's wallet.
5. **Update the ledger:** The backend reconciles confirmed contract events into MongoDB and publishes Socket.IO updates. Users see transaction status and explorer links in the application.

Photographs, receipts, personal information, and private shelter addresses remain off-chain. On-chain records contain only the identifiers, approvals, and financial events needed for transparent accounting. Care verification depends on reviewed evidence; a blockchain transaction alone does not establish that care occurred. INR payments require a separate payment provider and reconciliation flow.

## AI Agents and Verification Workflow

Winter Ledger's planned AI layer supports animal identification, shelter coordination, care verification, and equitable funding. The following logical agents divide these responsibilities; they can share models and backend workers rather than requiring separate deployments.

| Agent | Responsibilities | Output |
|---|---|---|
| **Animal Identity Agent** | Compare report photographs with existing animal profiles using image embeddings, location, and previous sightings; identify possible duplicate reports. | Candidate profile matches with confidence scores, or a recommendation to create a new identity. Uncertain matches require review. |
| **Shelter Matching Agent** | Rank available shelters using proximity, capacity, species compatibility, availability dates, and the animal's needs. | Suggested shelter matches for voluntary acceptance. The backend validates availability before reserving capacity. |
| **Shelter and Care Verification Agent** | Assess arrival photographs and subsequent care updates for animal consistency, shelter suitability, and continuity of care; request missing evidence. | Evidence assessment, confidence level, and a recommendation for verification or manual review. Self-sheltering requires enhanced independent verification. |
| **Expense Verification Agent** | Extract and compare receipt details, expense categories, dates, amounts, and animal or placement references; flag inconsistent or potentially repeated claims. | Structured expense details, discrepancies, and a recommended eligible amount for policy validation and reviewer assessment. |
| **Fraud Risk Assessment Agent** | Analyze repeated photographs, account relationships, caregiver history, overlapping claims, and transaction patterns. | Explainable risk flags and investigation referrals. Suspicion alone does not establish fraud. |
| **Fund Allocation Agent** | Consider verified expenses, care consistency, prior funding, animal urgency, weather risk, and available unrestricted funds; respect animal-specific donation restrictions. | Prioritized full or partial funding recommendations with amounts and explanations, submitted for independent approval. |
| **Weather Risk and Rescue Prioritization Agent** | Combine location-specific forecasts with animal exposure, vulnerability, and available shelter capacity to identify emerging risks. | Ranked rescue priorities, potential shelter shortages, and proposed community alerts before severe conditions arrive. |

### How the Agents Work Together

1. **Report and identify:** The Animal Identity Agent proposes an existing profile match or a new animal identity. Weather risk informs rescue priority, and the Shelter Matching Agent suggests suitable caregivers.
2. **Verify placement and care:** After a caregiver accepts responsibility, the Shelter and Care Verification Agent assesses arrival evidence and regular updates. The backend records the verified placement only after the required checks and independent review are complete, then issues any eligible reporter reward.
3. **Assess expenses and risk:** The Expense Verification Agent reviews funding evidence, while the Fraud Risk Assessment Agent checks for suspicious patterns. Backend policy checks enforce minimum shelter duration, current care evidence, funding caps, payout windows, and duplicate-expense restrictions.
4. **Recommend funding:** The Fund Allocation Agent uses the assessment results and available balances to recommend an equitable allocation. Independent reviewers authorize sensitive disbursements, and smart contracts enforce the approved financial transaction.
5. **Record and notify:** Agent assessments and reviewer decisions are recorded against the relevant animal, placement, or funding request. The backend sends status updates through Socket.IO and eligible push notifications through Firebase Cloud Messaging.

### Application Integration and Decision Boundaries

The Node.js / TypeScript backend coordinates agent assessments, retrieves authorized evidence from Cloudinary and records from MongoDB Atlas, and invokes text or vision models through Groq. Assessment endpoints are available for all seven agents. Persistent image embeddings, scheduled tasks, and automatic agent orchestration will be added separately.

Each assessment should record its evidence references, model version, confidence, explanation, and review status. Low-confidence or conflicting evidence is escalated to a human reviewer. AI recommendations cannot independently approve identity merges, certify physical care, penalize users, or transfer funds; backend policies, authorized reviewers, and smart contracts retain those responsibilities.

**Current implementation:** The frontend connects to the Node.js / TypeScript backend for authentication, animal reports, Cloudinary uploads, shelters, care records, independent reviews, funding requests, Groq assessments, and live notifications. Payment processing and blockchain settlement remain separate integrations. See [Backend/README.md](Backend/README.md) for available routes and integration boundaries.

## Project Structure

The frontend provides the user-facing views. The Node.js / TypeScript backend separates MongoDB models, request controllers, application services, and API routes.

```text
WinterLedger/
├── Frontend/                       # Existing React + TypeScript / Vite prototype
│   ├── src/
│   │   ├── assets/                 # Animal and shelter images
│   │   ├── components/             # Screens, maps, forms, and detail drawers
│   │   ├── api/                    # Backend client, DTOs, adapters, and live state
│   │   ├── data/                   # City configuration and presentation assets
│   │   ├── utils/                  # Formatting, filtering, and utility tests
│   │   ├── App.tsx                 # Application entry component
│   │   ├── ConnectedApp.tsx        # API-backed navigation and rescue workflows
│   │   ├── types.ts                # Shared frontend types
│   │   ├── main.tsx                # Application entry point
│   │   └── index.css               # Global styles
│   ├── .env.example
│   ├── package.json
│   └── vite.config.ts
├── Backend/                        # Node.js / TypeScript / Express.js backend
│   ├── src/
│   │   ├── config/                 # Database, environment, and provider configuration
│   │   ├── models/                 # MongoDB models and schemas
│   │   ├── controllers/            # HTTP request and response handlers
│   │   ├── routes/                 # API route definitions
│   │   ├── services/               # Rescue, care, funding, and integration logic
│   │   ├── agents/                 # AI agent orchestration and assessments
│   │   ├── middleware/             # Authentication, permissions, and error handling
│   │   ├── validators/             # Request validation
│   │   ├── sockets/                # Socket.IO authentication, rooms, and events
│   │   ├── utils/                  # Shared helpers
│   │   ├── app.ts                  # Express application configuration
│   │   └── server.ts               # HTTP and Socket.IO server startup
│   ├── scripts/                    # Operator role assignment
│   ├── tests/                      # API, policy, and integration tests
│   ├── .env.example                # Required credentials and configurable policies
│   ├── README.md                   # Backend setup and API reference
│   └── package.json
├── docs/
│   └── images/                     # README screenshots and workflow diagram
└── README.md
```

## Run Locally

### Prerequisites

- Node.js 22.12 or newer, with npm.
- A local checkout of this repository.

### Start the Frontend

From the repository root:

```bash
cd Frontend
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). If the port is occupied, use the address printed by Vite.

Keep the backend running on port 5000. The frontend proxies API and Socket.IO connections to it; no provider credentials are needed in the frontend. Register or sign in through the Profile button. Backend-unavailable errors are shown explicitly, without loading demo records.

### Start the Backend

In a separate terminal, from the repository root:

```bash
cd Backend
npm install
```

Copy `Backend/.env.example` to `Backend/.env` and fill in the required credentials, then run:

```bash
npm run dev
```

Backend API: [http://localhost:5000/api/v1](http://localhost:5000/api/v1). Full setup and endpoint examples: [Backend/README.md](Backend/README.md).
