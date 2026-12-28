# SystemLab — Learn. Design. Simulate. Improve.

An interactive system design and distributed systems learning platform built with Next.js, TypeScript, React Flow, Recharts, Prisma, and PostgreSQL.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Problem Statement and Motivation](#problem-statement-and-motivation)
- [Core Features](#core-features)
- [Available System Design Challenges](#available-system-design-challenges)
- [Screenshots](#screenshots)
- [Technology Stack](#technology-stack)
- [Architecture Overview](#architecture-overview)
- [Installation and Local Development](#installation-and-local-development)
- [Environment Variables](#environment-variables)
- [Project Directory Structure](#project-directory-structure)
- [Simulation Methodology and Limitations](#simulation-methodology-and-limitations)
- [Roadmap](#roadmap)
- [Contributing](#contributing)

---

## Project Overview

SystemLab combines a structured distributed systems curriculum, real-world architecture case studies, a visual architecture canvas, and a deterministic workload simulator in a single web workspace. Learners can study core scaling concepts, experiment with live parameter sliders, wire up multi-tier architectures on a node-and-edge canvas, inject failures, and evaluate their designs against quantitative SLA targets.

> **No Authentication Required:** SystemLab is an open-access workspace with no login, user accounts, or authentication setup required. All lessons, case studies, challenges, and architecture builder features are immediately accessible.

---

## Problem Statement and Motivation

System design is traditionally taught through static diagrams and abstract blog posts. Without immediate feedback, it is difficult to build intuition for how cache hit ratios, read/write splits, queue drain rates, database indexing, or sudden traffic spikes affect system throughput, queue buildup, error rates, and tail latency.

SystemLab addresses this gap by turning static architecture diagrams into deterministic, inspectable simulations paired with progressive lessons, guided challenges, and persistent progress tracking.

---

## Core Features

- **Interactive System Design Lessons (`/learn`, `/learn/[slug]`, `/learn/assessment`)**
  - 10 progressive modules covering web requests, API servers, load balancing, database indexing, caching, read replicas, message queues, CDNs and object storage, bottlenecks and failures, and full-application scaling.
  - Each module includes a live interactive mini-experiment tied to the simulation engine, a 5-question knowledge check with right/wrong explanations and retry support, and a practical building task.
  - Includes a 10-question **Final Knowledge Assessment** (`/learn/assessment`) with a 70% passing threshold and persistent attempt/score tracking in PostgreSQL.

- **Visual Architecture Builder (`/builder`)**
  - Interactive node-and-edge canvas powered by `@xyflow/react`.
  - Supports 10 component types: `client`, `load_balancer`, `api_server`, `cache`, `cdn`, `database`, `read_replica`, `message_queue`, `worker`, and `object_storage`.
  - Configurable node properties (replicas, capacity RPS per replica, base latency, cache hit ratio, database indexing, read-replica count, rate limits) and persistent save/load/delete via `/api/designs`.

- **Workload Simulation & Case Studies (`/cases`, `/cases/[slug]`)**
  - Deterministic tick-by-tick simulation engine (`src/lib/simulation/engine.ts`) modeling throughput, origin/DB load, queue depth, dropped requests, failed jobs, average latency, and estimated p95 latency.
  - Supports failure injection (node failure, cache disabled, 3x traffic spike, provider failure rate) and side-by-side baseline vs. optimized comparisons across 5 real-world case studies.

- **Architecture Validation and Evaluation (`/challenges`, `/challenges/[slug]`)**
  - Connection topology validator (`src/lib/simulation/validator.ts`) enforces valid component-to-component edges and flags missing clients or invalid direct paths.
  - Deterministic challenge evaluator (`evaluateChallengeArchitecture`) scores submitted architectures out of 100 against required components, target RPS, max latency, and error rate thresholds, persisting submissions to PostgreSQL.

- **Progressive Hints & Guided Scaffolding**
  - Every build challenge includes 3-tier progressive hints (Conceptual Direction, Architectural Decision, Specific Configuration), step-by-step guided builder actions, and a gated reference architecture reveal.

---

## Available System Design Challenges

| # | Challenge | Slug | Difficulty | Target Load | Max Latency | Focus Areas |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | Build a URL Shortener | `build-url-shortener` | Beginner | 10,000 RPS | 60 ms | Read-heavy caching, API scaling, indexed DB |
| 02 | Design a Real-Time Chat System | `design-real-time-chat` | Intermediate | 4,000 RPS | 90 ms | Async message queues, worker drain rate, persistence |
| 03 | Build a Video Streaming Platform | `build-video-streaming` | Intermediate | 8,000 RPS | 70 ms | CDN edge offload, origin protection, object storage |
| 04 | Survive an E-Commerce Flash Sale | `survive-ecommerce-flash-sale` | Advanced | 3,500 RPS (3x spike) | 110 ms | Load balancing, async order buffering, surge resilience |
| 05 | Design a Reliable Notification System | `design-notification-system` | Advanced | 6,000 RPS | 120 ms | Queue-backed retries, scaled sender workers, provider failures |
| 06 | Design a Ride-Sharing System | `design-ride-sharing-system` | Intermediate | 8,000 RPS | 75 ms | Load balancing, geo-matching cache, indexed DB |
| 07 | Build a Food Delivery Platform | `build-food-delivery-platform` | Advanced | 5,000 RPS | 95 ms | Dispatch queues, worker capacity, order state persistence |
| 08 | Design a Social Media News Feed | `design-social-media-news-feed` | Advanced | 12,000 RPS | 65 ms | Fan-out workers, feed cache, read replicas |

---

## Screenshots

> **Note:** Capture fresh screenshots from the running application and place them in `docs/screenshots/` before publishing.

| View | Route | Placeholder |
| --- | --- | --- |
| Overview Dashboard | `/` | `![Overview Dashboard](docs/screenshots/overview.png)` *(to be captured)* |
| Interactive Curriculum & Quizzes | `/learn` | `![Learn Curriculum](docs/screenshots/learn.png)` *(to be captured)* |
| Architecture Builder Canvas | `/builder` | `![Architecture Builder](docs/screenshots/builder.png)` *(to be captured)* |
| Build Challenge Workspace | `/challenges/build-url-shortener` | `![Challenge Workspace](docs/screenshots/challenge.png)` *(to be captured)* |
| Case Study Comparison | `/cases/url-shortener` | `![Case Study](docs/screenshots/case-study.png)` *(to be captured)* |

---

## Technology Stack

| Layer | Technology | Version / Details |
| --- | --- | --- |
| Framework | Next.js (App Router) | `^15.3.0` (`15.5.29` resolved) |
| Language | TypeScript | `^5.8.0` |
| UI Library | React / React DOM | `^19.1.0` |
| Styling | Tailwind CSS + PostCSS | `^4.1.0` (`@tailwindcss/postcss`) |
| Architecture Canvas | React Flow (`@xyflow/react`) | `^13.0.3` |
| Charts & Metrics | Recharts | `^3.11.3` |
| Icons | Lucide React | `^0.511.0` |
| ORM & Database | Prisma + PostgreSQL | `^6.6.0` / `postgres:16-alpine` |
| Testing | Vitest | `^5.1.2` |
| Linting | ESLint (`eslint-config-next`) | `^9.24.0` |
| Containers | Docker & Docker Compose | Multi-stage `node:22-alpine` build |

---

## Architecture Overview

```mermaid
flowchart TD
  User["Browser UI (React 19 / React Flow / Recharts)"] --> Pages["Next.js App Router Pages (/, /learn, /builder, /cases, /challenges)"]
  User --> Api["Next.js Route Handlers (/api/health, /api/designs, /api/lessons/[slug]/progress, /api/challenges/[slug]/evaluate)"]

  Pages --> Domain["Domain & Simulation Engine (src/lib/*)"]
  Api --> Domain

  Domain --> Engine["engine.ts (Tick Simulation & Bottleneck Detection)"]
  Domain --> Validator["validator.ts (Topology & Edge Rules)"]
  Domain --> Evaluators["challenges.ts & quiz-eval.ts (Deterministic Scoring)"]

  Pages --> Prisma["Prisma Client (src/lib/db/prisma.ts)"]
  Api --> Prisma
  Prisma --> PG[("PostgreSQL 16 (Lessons, Progress, Designs, Challenges, Submissions)")]
```

---

## Installation and Local Development

### Prerequisites

- Node.js 22+
- `pnpm`
- PostgreSQL 16 (or Docker Desktop for containerized Postgres / full stack)

### Option A: Docker Compose (Recommended)

Runs both PostgreSQL (`postgres:16-alpine` on host port `5433`) and the production Next.js app (`http://localhost:3000`), automatically pushing the Prisma schema and seeding initial data on startup:

```bash
docker compose up -d --build
```

Verify health:

```bash
curl http://localhost:3000/api/health
```

### Option B: Local Development with `pnpm`

1. Install dependencies:

   ```bash
   pnpm install
   ```

2. Start PostgreSQL (using Docker Compose for the database only, or a local Postgres instance):

   ```bash
   docker compose up -d postgres
   ```

3. Configure `.env` from `.env.example`:

   ```bash
   cp .env.example .env
   ```

4. Generate the Prisma client, push the schema, and seed lessons/challenges:

   ```bash
   pnpm db:generate
   pnpm db:push
   pnpm db:seed
   ```

5. Start the development server:

   ```bash
   pnpm dev
   ```

6. Run tests, type-checking, and production build:

   ```bash
   pnpm test
   pnpm exec tsc --noEmit
   pnpm build
   ```

---

## Environment Variables

Configure these variables in `.env` for local development (never commit real secrets):

| Variable | Required | Example Value | Description |
| --- | --- | --- | --- |
| `DATABASE_URL` | Yes | `postgresql://systemlab:systemlab_dev_password@localhost:5433/systemlab?schema=public` | PostgreSQL connection string used by Prisma. Inside Docker Compose, `app` connects to `postgres:5432`. |
| `NODE_ENV` | No | `development` | Runtime mode (`development` or `production`). |
| `PORT` | No | `3000` | HTTP port for the Next.js server. |
| `NEXT_STANDALONE` | No | `true` | Enables Next.js `output: "standalone"` during Linux Docker builds. |

---

## Project Directory Structure

```text
.
├── prisma/
│   ├── schema.prisma              # Database models (Lesson, LessonProgress, ArchitectureDesign, Challenge, ChallengeSubmission)
│   └── seed.ts                    # Seeds 10 modules, final-assessment, 8 challenges, and baseline design
├── src/
│   ├── app/
│   │   ├── api/                   # Route handlers (health, designs, lessons/[slug]/progress, challenges/[slug]/evaluate)
│   │   ├── builder/               # Visual Architecture Builder page
│   │   ├── cases/                 # 5 Case Studies & detail comparison pages
│   │   ├── challenges/            # 8 Build Challenges & workspace pages
│   │   ├── learn/                 # 10 Modules, module workspaces, and /learn/assessment
│   │   ├── globals.css            # Global styles and design tokens
│   │   ├── layout.tsx             # Root layout and theme provider
│   │   └── page.tsx               # Overview dashboard
│   ├── components/
│   │   ├── builder/               # InteractiveArchitectureBuilder
│   │   ├── cases/                 # CaseArchitectureDiagram, CaseStudyWorkspace
│   │   ├── challenges/            # ChallengeWorkspace (hints, steps, evaluation, save attempt)
│   │   ├── dashboard/             # DashboardView, HeroTopology, BentoCharts
│   │   ├── layout/                # AppShell navigation and responsive chrome
│   │   ├── learn/                 # LessonWorkspace, AssessmentWorkspace
│   │   └── ui/                    # Reusable Primitives & ThemeProvider
│   └── lib/
│       ├── cases/                 # 5 predefined case study architectures and workloads
│       ├── challenges/            # 8 build challenge definitions and deterministic evaluators
│       ├── data/                  # 10 learning modules, quizzes, final exam, quiz-eval helper
│       ├── db/                    # Prisma client singleton and dashboard data queries
│       └── simulation/            # Deterministic simulation engine, validator, defaults, Vitest suite
├── Dockerfile                     # Multi-stage production container build
├── docker-compose.yml             # PostgreSQL 16 + Next.js app services
├── next.config.ts                 # Next.js configuration
├── package.json                   # Scripts and dependencies
└── vitest.config.mts              # Vitest test runner configuration
```

---

## Simulation Methodology and Limitations

- **Deterministic Mathematical Model:** The simulator (`src/lib/simulation/engine.ts`) executes discrete ticks over a directed architecture graph. It computes effective node capacities from replica counts, per-replica RPS, read/write ratios, cache hit offload, DB index multipliers, and worker processing delays.
- **Estimated p95 Latency:** Tail latency is modeled deterministically using `DOCUMENTED_P95_METHOD`:
  `p95 = avgLatencyMs * (1.45 + 1.8 * min(maxUtilization, 1.5)^2)`.
- **Limitations:**
  - Results are educational estimates, not real network benchmarks or distributed load tests.
  - Component behavior is abstracted into analytical capacity/latency curves rather than real TCP/HTTP sockets, disk I/O, or consensus protocols.
  - Multi-region replication lag, garbage collection pauses, and noisy-neighbor contention are not modeled.

---

## Roadmap

### Implemented

- 10 interactive learning modules with live mini-experiments, 5-question quizzes, and explanations
- 10-question Final Knowledge Assessment (`/learn/assessment`) with score/attempt persistence
- 8 interactive Build Challenges with progressive hints, guided steps, and deterministic evaluation
- 5 real-world Case Studies with baseline vs. optimized comparison and failure injection
- Visual Architecture Builder (`/builder`) with PostgreSQL persistence (`/api/designs`)
- Docker Compose setup (`postgres` + `app` with healthchecks and automatic schema push/seed)

### In Progress / Planned

- Capture and commit verified UI screenshots to `docs/screenshots/`
- Expand Vitest coverage to include API route integration tests
- Optional export/import of architecture topologies as portable JSON files

---

## Contributing

1. Fork or branch from `main`.
2. Install dependencies with `pnpm install`.
3. Make focused changes following existing TypeScript, React, and Tailwind conventions.
4. Ensure all checks pass before submitting:
   - `pnpm test`
   - `pnpm exec tsc --noEmit`
   - `pnpm build`
5. Open a pull request describing the change and verification steps.
