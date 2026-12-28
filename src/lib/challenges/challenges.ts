import type {
  FailureInjection,
  SystemEdgeConfig,
  SystemNodeConfig,
  TickMetrics,
  WorkloadConfig,
} from "@/lib/simulation/types";
import { validateArchitecture } from "@/lib/simulation/validator";
import {
  generateDiagnosticFeedback,
  runSimulationTicks,
  type DiagnosticFeedback,
} from "@/lib/simulation/engine";
import { getCaseBySlug } from "@/lib/cases/cases";

export interface ChallengeStep {
  id: string;
  title: string;
  explanation: string;
  check: (
    nodes: SystemNodeConfig[],
    edges: SystemEdgeConfig[],
    metrics: TickMetrics | null
  ) => boolean;
}

export interface ChallengeHint {
  level: 1 | 2 | 3;
  title: string;
  content: string;
}

export interface BuildChallenge {
  slug: string;
  title: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  concepts: string[];
  scenario: string;
  objectives: string[];
  functionalRequirements: string[];
  requirements: string[];
  targetWorkload: WorkloadConfig;
  evaluationFailure?: FailureInjection;
  maxLatencyMs: number;
  hints: ChallengeHint[];
  steps: ChallengeStep[];
  referenceCaseSlug: string;
}

export interface ChallengeEvaluationResult {
  passed: boolean;
  score: number;
  metrics: TickMetrics;
  feedback: DiagnosticFeedback[];
  checks: { label: string; passed: boolean; detail: string }[];
}

export const BUILD_CHALLENGES: BuildChallenge[] = [
  // =========================================================================
  // CHALLENGE 1: URL SHORTENER (Beginner)
  // =========================================================================
  {
    slug: "build-url-shortener",
    title: "Build a URL Shortener",
    difficulty: "Beginner",
    concepts: [
      "Load balancing",
      "API servers",
      "Caching",
      "Database indexing",
      "Read-heavy workloads",
    ],
    scenario:
      "Design a scalable URL shortening and redirect service (like bit.ly). 99% of traffic consists of redirects, and peak load reaches 10,000 requests per second.",
    objectives: [
      "Understand why read-heavy workloads saturate uncached databases",
      "Apply cache-aside and B-Tree indexing to cut database load",
      "Eliminate single points of failure with load-balanced API replicas",
    ],
    functionalRequirements: [
      "Accept redirect lookups and short-URL creation requests",
      "Persist short-to-long URL mappings durably in a Database",
    ],
    requirements: [
      "Sustain 10,000 RPS (99% reads, 1% writes) with 0% errors",
      "Keep average latency under 60ms",
      "Keep database utilization under 85%",
      "Run at least 2 API Server replicas",
    ],
    targetWorkload: {
      incomingRps: 10000,
      readWriteRatio: 0.99,
      spikeMultiplier: 2.0,
    },
    maxLatencyMs: 60,
    hints: [
      {
        level: 1,
        title: "Hint 1 · Conceptual Direction",
        content:
          "99% of URL shortener requests are reads. Sending all 10,000 RPS to a single database will saturate it immediately.",
      },
      {
        level: 2,
        title: "Hint 2 · Architectural Decision",
        content:
          "Place a Load Balancer in front of multiple API Server replicas, and add a Cache alongside your Database.",
      },
      {
        level: 3,
        title: "Hint 3 · Specific Configuration",
        content:
          "Use 3+ API replicas, set Cache hit ratio to 85%+, and enable B-Tree indexing on your Database.",
      },
    ],
    steps: [
      {
        id: "add-client",
        title: "Step 1: Add a Client",
        explanation: "Requests originate from browsers and mobile clients.",
        check: (nodes) => nodes.some((n) => n.type === "client"),
      },
      {
        id: "add-api",
        title: "Step 2: Add API Server & connect",
        explanation: "Route client traffic to your stateless API tier.",
        check: (nodes, edges) =>
          nodes.some((n) => n.type === "api_server") &&
          edges.some((e) => {
            const s = nodes.find((n) => n.id === e.source);
            const t = nodes.find((n) => n.id === e.target);
            return (
              (s?.type === "client" && t?.type === "api_server") ||
              (s?.type === "load_balancer" && t?.type === "api_server")
            );
          }),
      },
      {
        id: "add-db",
        title: "Step 3: Add Database & connect",
        explanation: "Persist URL mappings durably in a Database.",
        check: (nodes, edges) =>
          nodes.some((n) => n.type === "database") &&
          edges.some((e) => {
            const s = nodes.find((n) => n.id === e.source);
            const t = nodes.find((n) => n.id === e.target);
            return s?.type === "api_server" && t?.type === "database";
          }),
      },
      {
        id: "run-sim",
        title: "Step 4: Run simulation",
        explanation: "Simulate 10,000 RPS to observe where bottlenecks develop.",
        check: (_n, _e, metrics) => metrics !== null && metrics.incomingRps > 0,
      },
      {
        id: "scale-improve",
        title: "Step 5: Add Cache & scale API",
        explanation: "Protect the database with caching and 2+ API replicas.",
        check: (nodes, _e, metrics) => {
          const apiReplicas = nodes
            .filter((n) => n.type === "api_server")
            .reduce((s, n) => s + n.properties.replicas, 0);
          const hasCacheOrReplica = nodes.some(
            (n) => n.type === "cache" || n.type === "read_replica"
          );
          return (
            apiReplicas >= 2 &&
            hasCacheOrReplica &&
            metrics !== null &&
            metrics.incomingRps >= 10000 &&
            metrics.errorRatePercent === 0
          );
        },
      },
    ],
    referenceCaseSlug: "url-shortener",
  },

  // =========================================================================
  // CHALLENGE 2: REAL-TIME CHAT SYSTEM (Intermediate)
  // =========================================================================
  {
    slug: "design-real-time-chat",
    title: "Design a Real-Time Chat System",
    difficulty: "Intermediate",
    concepts: [
      "WebSocket gateways",
      "Message queues",
      "Worker pools",
      "Backpressure",
      "Horizontal scaling",
    ],
    scenario:
      "Support thousands of concurrent chat users sending 4,000 messages/sec with bursty fan-out and asynchronous message persistence.",
    objectives: [
      "Decouple WebSocket gateways from message persistence using a queue",
      "Size worker pools so queue depth stays bounded without dropping messages",
    ],
    functionalRequirements: [
      "Accept concurrent client messages via Load Balancer and API/WebSocket Gateway",
      "Buffer messages in a Message Queue and persist via Workers to a Database",
    ],
    requirements: [
      "Sustain 4,000 msg/s with 0% dropped messages",
      "Keep average latency under 90ms",
      "Keep queue depth bounded (< 1,500 queued messages)",
      "Run 2+ API/Gateway replicas and 2+ Worker replicas",
    ],
    targetWorkload: {
      incomingRps: 4000,
      readWriteRatio: 0.3,
      spikeMultiplier: 2.0,
      processingDelayMs: 25,
    },
    maxLatencyMs: 90,
    hints: [
      {
        level: 1,
        title: "Hint 1 · Conceptual Direction",
        content:
          "Writing every chat message synchronously to a database blocks WebSocket gateways during group chat bursts.",
      },
      {
        level: 2,
        title: "Hint 2 · Architectural Decision",
        content:
          "Connect API Server -> Message Queue -> Worker -> Database so gateways enqueue messages quickly.",
      },
      {
        level: 3,
        title: "Hint 3 · Specific Configuration",
        content:
          "Scale API Server to 2+ replicas and Worker to 3+ replicas so drain capacity exceeds 4,000 msg/s.",
      },
    ],
    steps: [
      {
        id: "chat-client",
        title: "Step 1: Add Client & API Gateway",
        explanation: "Clients connect to WebSocket/API gateways.",
        check: (nodes) =>
          nodes.some((n) => n.type === "client") &&
          nodes.some((n) => n.type === "api_server"),
      },
      {
        id: "chat-queue",
        title: "Step 2: Add Message Queue",
        explanation: "Buffer bursty chat traffic asynchronously.",
        check: (nodes, edges) =>
          nodes.some((n) => n.type === "message_queue") &&
          edges.some((e) => {
            const s = nodes.find((n) => n.id === e.source);
            const t = nodes.find((n) => n.id === e.target);
            return s?.type === "api_server" && t?.type === "message_queue";
          }),
      },
      {
        id: "chat-worker-db",
        title: "Step 3: Add Workers & Database",
        explanation: "Workers drain the queue and persist chat history.",
        check: (nodes, edges) =>
          nodes.some((n) => n.type === "worker") &&
          nodes.some((n) => n.type === "database") &&
          edges.some((e) => {
            const s = nodes.find((n) => n.id === e.source);
            const t = nodes.find((n) => n.id === e.target);
            return s?.type === "message_queue" && t?.type === "worker";
          }),
      },
      {
        id: "chat-sim",
        title: "Step 4: Simulate & balance drain rate",
        explanation: "Scale workers so queue depth stays low.",
        check: (_n, _e, metrics) =>
          metrics !== null &&
          metrics.errorRatePercent === 0 &&
          metrics.queueDepth < 1500,
      },
    ],
    referenceCaseSlug: "real-time-chat",
  },

  // =========================================================================
  // CHALLENGE 3: VIDEO STREAMING PLATFORM (Intermediate)
  // =========================================================================
  {
    slug: "build-video-streaming",
    title: "Build a Video Streaming Platform",
    difficulty: "Intermediate",
    concepts: [
      "CDN",
      "Object storage",
      "Cache hit ratio",
      "Origin traffic",
      "Content delivery",
    ],
    scenario:
      "Deliver 8,000 video segment requests/sec to viewers worldwide without saturating your origin servers or object storage.",
    objectives: [
      "Use an edge CDN to absorb repetitive video segment reads",
      "Minimize origin server and object storage egress traffic",
    ],
    functionalRequirements: [
      "Serve viewer segment requests through a CDN",
      "Back cache misses with an Origin API Server and Object Storage",
    ],
    requirements: [
      "Sustain 8,000 RPS with 0% dropped requests",
      "Keep average latency under 70ms",
      "Keep Object Storage / Origin load under 2,500 RPS via CDN caching",
    ],
    targetWorkload: {
      incomingRps: 8000,
      readWriteRatio: 0.98,
      spikeMultiplier: 2.0,
    },
    maxLatencyMs: 70,
    hints: [
      {
        level: 1,
        title: "Hint 1 · Conceptual Direction",
        content:
          "Immutable video chunks are ideal for edge caching—fetching every chunk from Object Storage will overwhelm origin bandwidth.",
      },
      {
        level: 2,
        title: "Hint 2 · Architectural Decision",
        content:
          "Place a CDN (or Cache) directly in front of your Origin API Server and Object Storage: Client -> CDN -> API Server -> Object Storage.",
      },
      {
        level: 3,
        title: "Hint 3 · Specific Configuration",
        content:
          "Configure CDN hit ratio >= 85% and Origin API replicas >= 2 so origin load drops below 2,500 RPS.",
      },
    ],
    steps: [
      {
        id: "vid-cdn",
        title: "Step 1: Add Client & CDN",
        explanation: "Route viewer requests through an edge CDN.",
        check: (nodes, edges) =>
          nodes.some((n) => n.type === "cdn" || n.type === "cache") &&
          edges.some((e) => {
            const s = nodes.find((n) => n.id === e.source);
            const t = nodes.find((n) => n.id === e.target);
            return (
              s?.type === "client" && (t?.type === "cdn" || t?.type === "cache")
            );
          }),
      },
      {
        id: "vid-origin",
        title: "Step 2: Add Origin API & Object Storage",
        explanation: "Serve cache misses from Origin API and Object Storage.",
        check: (nodes) =>
          nodes.some((n) => n.type === "api_server") &&
          nodes.some((n) => n.type === "object_storage"),
      },
      {
        id: "vid-sim",
        title: "Step 3: Tune CDN hit ratio & simulate",
        explanation: "Verify origin load stays under 2,500 RPS at 8,000 RPS.",
        check: (_n, _e, metrics) =>
          metrics !== null &&
          metrics.originLoadRps < 2500 &&
          metrics.errorRatePercent === 0,
      },
    ],
    referenceCaseSlug: "video-streaming",
  },

  // =========================================================================
  // CHALLENGE 4: SURVIVE AN E-COMMERCE FLASH SALE (Advanced)
  // =========================================================================
  {
    slug: "survive-ecommerce-flash-sale",
    title: "Survive an E-Commerce Flash Sale",
    difficulty: "Advanced",
    concepts: [
      "Traffic spikes",
      "Queue buffering",
      "Asynchronous processing",
      "Database capacity",
      "Worker scaling",
    ],
    scenario:
      "A flash sale triples traffic from 3,500 RPS to 10,500 RPS (80% browsing reads, 20% checkout writes). Protect the transactional database while processing all orders.",
    objectives: [
      "Absorb sudden 3x traffic spikes without dropping checkout requests",
      "Offload order writes to an asynchronous queue + worker pool",
    ],
    functionalRequirements: [
      "Serve catalog browsing reads from API/Cache/Database",
      "Route checkout order writes through a Message Queue and Order Workers",
    ],
    requirements: [
      "Survive 3x flash-sale spike (10,500 RPS) with 0% errors",
      "Keep average latency under 110ms",
      "Keep Database utilization under 85% via indexing/caching and async writes",
    ],
    targetWorkload: {
      incomingRps: 3500,
      readWriteRatio: 0.8,
      spikeMultiplier: 3.0,
    },
    evaluationFailure: { failedNodeIds: [], spikeActive: true },
    maxLatencyMs: 110,
    hints: [
      {
        level: 1,
        title: "Hint 1 · Conceptual Direction",
        content:
          "Under a 3x spike (10,500 RPS), synchronous order writes saturate the primary database.",
      },
      {
        level: 2,
        title: "Hint 2 · Architectural Decision",
        content:
          "Connect API Server to both Database (for reads) and Message Queue -> Worker -> Database (for async orders), and scale API replicas.",
      },
      {
        level: 3,
        title: "Hint 3 · Specific Configuration",
        content:
          "Use 3+ API replicas, enable DB indexing (or add a Cache), and provision 2+ Workers draining the Order Queue.",
      },
    ],
    steps: [
      {
        id: "ecom-api-db",
        title: "Step 1: Wire Storefront API & DB",
        explanation: "Handle catalog browsing reads.",
        check: (nodes) =>
          nodes.some((n) => n.type === "api_server") &&
          nodes.some((n) => n.type === "database"),
      },
      {
        id: "ecom-async",
        title: "Step 2: Add Order Queue & Workers",
        explanation: "Decouple checkout writes from synchronous DB locks.",
        check: (nodes) =>
          nodes.some((n) => n.type === "message_queue") &&
          nodes.some((n) => n.type === "worker"),
      },
      {
        id: "ecom-scale",
        title: "Step 3: Scale for 3x Flash Sale",
        explanation: "Ensure API and DB handle 10,500 RPS with 0% drops.",
        check: (_n, _e, metrics) =>
          metrics !== null &&
          metrics.errorRatePercent === 0 &&
          metrics.throughputRps >= 3500,
      },
    ],
    referenceCaseSlug: "e-commerce-platform",
  },

  // =========================================================================
  // CHALLENGE 5: RELIABLE NOTIFICATION SYSTEM (Advanced)
  // =========================================================================
  {
    slug: "design-notification-system",
    title: "Design a Reliable Notification System",
    difficulty: "Advanced",
    concepts: [
      "Message queues",
      "Worker replicas",
      "Rate limiting",
      "Retry policies",
      "Dead-letter queues",
    ],
    scenario:
      "Process 6,000 notification jobs/sec (email, SMS, push) while absorbing a 15% downstream provider failure rate and retry amplification without overflowing the queue.",
    objectives: [
      "Provision worker capacity to handle primary jobs plus retry traffic",
      "Tune queue depth and rate limits to prevent job drops during provider degradation",
    ],
    functionalRequirements: [
      "Ingest notification jobs via API Server into a Message Queue",
      "Dispatch notifications via Worker replicas with rate limiting",
    ],
    requirements: [
      "Accept all 6,000 jobs/sec with 0 dropped requests at queue ingress",
      "Keep queue depth bounded (< 2,500 queued jobs) even under 15% provider failure",
      "Run 4+ Worker replicas with sufficient rate limit (>= 7,500 RPS)",
    ],
    targetWorkload: {
      incomingRps: 6000,
      readWriteRatio: 0.1,
      spikeMultiplier: 1.5,
      processingDelayMs: 20,
    },
    evaluationFailure: { failedNodeIds: [], providerFailureRate: 0.15 },
    maxLatencyMs: 120,
    hints: [
      {
        level: 1,
        title: "Hint 1 · Conceptual Direction",
        content:
          "When downstream providers fail 15% of requests, retries re-enter the queue and amplify total worker load.",
      },
      {
        level: 2,
        title: "Hint 2 · Architectural Decision",
        content:
          "Use Client -> API Server -> Message Queue -> Worker, and increase Worker replicas beyond bare minimum capacity.",
      },
      {
        level: 3,
        title: "Hint 3 · Specific Configuration",
        content:
          "Use 2+ API replicas, 4+ Worker replicas, set Worker rate limit >= 7,500 RPS, and Queue max depth >= 5,000.",
      },
    ],
    steps: [
      {
        id: "notif-ingest",
        title: "Step 1: Add API & Notification Queue",
        explanation: "Buffer incoming notification jobs reliably.",
        check: (nodes, edges) =>
          nodes.some((n) => n.type === "api_server") &&
          nodes.some((n) => n.type === "message_queue") &&
          edges.some((e) => {
            const s = nodes.find((n) => n.id === e.source);
            const t = nodes.find((n) => n.id === e.target);
            return s?.type === "api_server" && t?.type === "message_queue";
          }),
      },
      {
        id: "notif-workers",
        title: "Step 2: Add Scaled Sender Workers",
        explanation: "Provision 4+ worker replicas to absorb retries.",
        check: (nodes) =>
          nodes
            .filter((n) => n.type === "worker")
            .reduce((s, n) => s + n.properties.replicas, 0) >= 4,
      },
      {
        id: "notif-verify",
        title: "Step 3: Verify under provider failures",
        explanation: "Ensure 0 dropped requests and bounded queue depth.",
        check: (_n, _e, metrics) =>
          metrics !== null &&
          metrics.droppedRequests === 0 &&
          metrics.queueDepth < 2500,
      },
    ],
    referenceCaseSlug: "notification-delivery",
  },

  // =========================================================================
  // CHALLENGE 6: RIDE-SHARING SYSTEM (Intermediate)
  // =========================================================================
  {
    slug: "design-ride-sharing-system",
    title: "Design a Ride-Sharing System",
    difficulty: "Intermediate",
    concepts: [
      "Location updates",
      "Geospatial data",
      "API servers",
      "Load balancing",
      "Real-time communication",
      "Matching service",
      "Database scaling",
      "Caching",
    ],
    scenario:
      "Design a ride-sharing backend handling 8,000 ride and location requests per second during peak demand with fast driver-rider matching.",
    objectives: [
      "Distribute high-frequency location and ride requests across scaled matching APIs",
      "Cache hot geospatial driver state to avoid saturating the primary database",
    ],
    functionalRequirements: [
      "Route rider/driver traffic through a Load Balancer to Matching API replicas",
      "Cache active driver locations in a Cache and persist trip records in an indexed Database",
    ],
    requirements: [
      "Sustain 8,000 RPS (70% reads, 30% location/trip writes) with 0% errors",
      "Keep average latency under 75ms",
      "Keep Database utilization under 85%",
      "Run 3+ API Server replicas behind a Load Balancer with a Cache",
    ],
    targetWorkload: {
      incomingRps: 8000,
      readWriteRatio: 0.7,
      spikeMultiplier: 2.0,
    },
    maxLatencyMs: 75,
    hints: [
      {
        level: 1,
        title: "Hint 1 · Conceptual Direction",
        content:
          "Frequent driver location lookups will overload a database unless active driver coordinates are served from an in-memory cache.",
      },
      {
        level: 2,
        title: "Hint 2 · Architectural Decision",
        content:
          "Connect Client -> Load Balancer -> API Server (Matching Service) -> Cache + Database.",
      },
      {
        level: 3,
        title: "Hint 3 · Specific Configuration",
        content:
          "Use 3+ API Server replicas, set Cache hit ratio >= 80%, and enable B-Tree indexing (or a Read Replica) on the Database.",
      },
    ],
    steps: [
      {
        id: "ride-ingress",
        title: "Step 1: Add Client & Load Balancer",
        explanation: "Distribute peak rider and driver traffic.",
        check: (nodes) =>
          nodes.some((n) => n.type === "client") &&
          nodes.some((n) => n.type === "load_balancer"),
      },
      {
        id: "ride-matching",
        title: "Step 2: Add Matching API & Cache",
        explanation: "Cache hot geospatial state for fast matching.",
        check: (nodes) =>
          nodes.some((n) => n.type === "api_server") &&
          nodes.some((n) => n.type === "cache"),
      },
      {
        id: "ride-db",
        title: "Step 3: Connect Indexed Database & Simulate",
        explanation: "Persist trip records and verify 8,000 RPS with 0% errors.",
        check: (nodes, _e, metrics) =>
          nodes.some((n) => n.type === "database") &&
          metrics !== null &&
          metrics.throughputRps >= 8000 &&
          metrics.errorRatePercent === 0,
      },
    ],
    referenceCaseSlug: "ride-sharing-ref",
  },

  // =========================================================================
  // CHALLENGE 7: FOOD DELIVERY PLATFORM (Advanced)
  // =========================================================================
  {
    slug: "build-food-delivery-platform",
    title: "Build a Food Delivery Platform",
    difficulty: "Advanced",
    concepts: [
      "Order processing",
      "Restaurant services",
      "Delivery assignment",
      "Message queues",
      "Worker pools",
      "Database consistency",
      "Asynchronous processing",
      "Failure recovery",
    ],
    scenario:
      "Design a food delivery backend handling 5,000 orders/sec during dinner peak while reliably dispatching couriers without overloading the orders database.",
    objectives: [
      "Separate synchronous order intake from asynchronous courier dispatch",
      "Scale worker pools to process delivery assignments without queue overflow",
    ],
    functionalRequirements: [
      "Accept customer orders via Load Balancer and Order API replicas",
      "Enqueue courier dispatch jobs into a Message Queue drained by Delivery Workers into the Database",
    ],
    requirements: [
      "Sustain 5,000 RPS (40% reads, 60% order writes) with 0% dropped orders",
      "Keep average latency under 95ms",
      "Keep queue depth bounded (< 1,500 queued jobs)",
      "Run 2+ API replicas and 2+ Worker replicas",
    ],
    targetWorkload: {
      incomingRps: 5000,
      readWriteRatio: 0.4,
      spikeMultiplier: 2.0,
      processingDelayMs: 25,
    },
    maxLatencyMs: 95,
    hints: [
      {
        level: 1,
        title: "Hint 1 · Conceptual Direction",
        content:
          "Coupling restaurant order intake with courier matching in a single synchronous request causes timeouts during dinner rushes.",
      },
      {
        level: 2,
        title: "Hint 2 · Architectural Decision",
        content:
          "Route Client -> Load Balancer -> API Server -> Database (reads) + Message Queue -> Worker -> Database (async dispatch).",
      },
      {
        level: 3,
        title: "Hint 3 · Specific Configuration",
        content:
          "Use 2+ API replicas, 3+ Worker replicas, and enable DB indexing so order commits stay fast.",
      },
    ],
    steps: [
      {
        id: "food-api",
        title: "Step 1: Add Load Balancer & Order API",
        explanation: "Accept high-volume dinner-rush orders.",
        check: (nodes) =>
          nodes.some((n) => n.type === "load_balancer") &&
          nodes.some((n) => n.type === "api_server"),
      },
      {
        id: "food-queue",
        title: "Step 2: Add Dispatch Queue & Workers",
        explanation: "Assign couriers asynchronously.",
        check: (nodes) =>
          nodes.some((n) => n.type === "message_queue") &&
          nodes.some((n) => n.type === "worker"),
      },
      {
        id: "food-db",
        title: "Step 3: Connect Database & Verify 5,000 RPS",
        explanation: "Ensure 0% dropped orders and bounded queue depth.",
        check: (nodes, _e, metrics) =>
          nodes.some((n) => n.type === "database") &&
          metrics !== null &&
          metrics.throughputRps >= 5000 &&
          metrics.errorRatePercent === 0,
      },
    ],
    referenceCaseSlug: "food-delivery-ref",
  },

  // =========================================================================
  // CHALLENGE 8: SOCIAL MEDIA NEWS FEED (Advanced)
  // =========================================================================
  {
    slug: "design-social-media-news-feed",
    title: "Design a Social Media News Feed",
    difficulty: "Advanced",
    concepts: [
      "Feed generation",
      "Fan-out on write",
      "Fan-out on read",
      "Caching",
      "Database read replicas",
      "Load balancing",
      "Background workers",
      "Read-heavy workloads",
    ],
    scenario:
      "Design a social media news feed serving 12,000 feed requests/sec (95% reads, 5% posts) by combining fan-out workers, feed caching, and read replicas.",
    objectives: [
      "Balance fan-out-on-write (async workers precomputing feeds into Cache) with read-replica fallback",
      "Sustain 12,000 RPS at low latency without saturating the primary database",
    ],
    functionalRequirements: [
      "Serve feed reads through Load Balancer -> Feed API -> Feed Cache + Read Replicas",
      "Process new post fan-out asynchronously via Message Queue -> Fan-out Workers -> Cache",
    ],
    requirements: [
      "Sustain 12,000 RPS (95% reads, 5% writes) with 0% errors",
      "Keep average latency under 65ms",
      "Keep Database & Read Replica utilization under 85%",
      "Include Load Balancer, 3+ API replicas, Cache, Read Replica (or indexed DB), and Queue + Worker",
    ],
    targetWorkload: {
      incomingRps: 12000,
      readWriteRatio: 0.95,
      spikeMultiplier: 2.0,
    },
    maxLatencyMs: 65,
    hints: [
      {
        level: 1,
        title: "Hint 1 · Conceptual Direction",
        content:
          "Computing timelines on-the-fly from the primary database for 12,000 RPS will overwhelm SQL joins.",
      },
      {
        level: 2,
        title: "Hint 2 · Architectural Decision",
        content:
          "Combine a Feed Cache + Read Replica for reads with a Message Queue -> Worker pipeline for async fan-out on write.",
      },
      {
        level: 3,
        title: "Hint 3 · Specific Configuration",
        content:
          "Use 3+ API replicas, Cache hit ratio >= 85%, a Read Replica, and an indexed Primary Database.",
      },
    ],
    steps: [
      {
        id: "feed-ingress",
        title: "Step 1: Add Load Balancer & Feed API (3+ replicas)",
        explanation: "Handle 12,000 RPS feed ingress.",
        check: (nodes) =>
          nodes.some((n) => n.type === "load_balancer") &&
          nodes
            .filter((n) => n.type === "api_server")
            .reduce((s, n) => s + n.properties.replicas, 0) >= 3,
      },
      {
        id: "feed-read-tier",
        title: "Step 2: Add Feed Cache & Read Replica",
        explanation: "Serve precomputed timelines fast and offload primary DB.",
        check: (nodes) =>
          nodes.some((n) => n.type === "cache") &&
          nodes.some((n) => n.type === "read_replica" || n.type === "database"),
      },
      {
        id: "feed-fanout",
        title: "Step 3: Add Fan-out Queue & Workers",
        explanation: "Precompute follower feeds asynchronously on write.",
        check: (nodes) =>
          nodes.some((n) => n.type === "message_queue") &&
          nodes.some((n) => n.type === "worker"),
      },
    ],
    referenceCaseSlug: "social-feed-ref",
  },
];

export function getChallengeBySlug(slug: string): BuildChallenge | undefined {
  return BUILD_CHALLENGES.find((c) => c.slug === slug);
}

export function evaluateChallengeArchitecture(
  challenge: BuildChallenge,
  nodes: SystemNodeConfig[],
  edges: SystemEdgeConfig[]
): ChallengeEvaluationResult {
  const validation = validateArchitecture(nodes, edges);
  const failure = challenge.evaluationFailure ?? { failedNodeIds: [] };
  const ticks = runSimulationTicks(
    nodes,
    edges,
    challenge.targetWorkload,
    failure,
    4
  );
  const metrics = ticks[ticks.length - 1];
  const feedback = generateDiagnosticFeedback(nodes, metrics);

  const apiReplicas = nodes
    .filter((n) => n.type === "api_server")
    .reduce((sum, n) => sum + n.properties.replicas, 0);

  const workerReplicas = nodes
    .filter((n) => n.type === "worker")
    .reduce((sum, n) => sum + n.properties.replicas, 0);

  const dbNodes = nodes.filter((n) => n.type === "database");
  const maxDbUtil = dbNodes.reduce((max, n) => {
    const m = metrics.nodeMetrics[n.id];
    return m ? Math.max(max, m.utilization) : max;
  }, 0);

  let checks: { label: string; passed: boolean; detail: string }[] = [];

  if (challenge.slug === "design-real-time-chat") {
    const hasQueueAndWorkers =
      nodes.some((n) => n.type === "message_queue") &&
      nodes.some((n) => n.type === "worker") &&
      nodes.some((n) => n.type === "database");

    checks = [
      {
        label: "Valid topology with Message Queue, Workers, and Database",
        passed: validation.valid && hasQueueAndWorkers,
        detail: validation.valid
          ? hasQueueAndWorkers
            ? "Async chat pipeline connected."
            : "Include Message Queue, Worker, and Database."
          : validation.issues.map((i) => i.message).join(" "),
      },
      {
        label: "Sustain 4,000 msg/s with 0% dropped messages",
        passed: metrics.throughputRps >= 4000 && metrics.droppedRequests === 0,
        detail: `Throughput: ${metrics.throughputRps.toLocaleString()} msg/s, dropped: ${metrics.droppedRequests}.`,
      },
      {
        label: `Keep average latency < ${challenge.maxLatencyMs}ms`,
        passed:
          metrics.avgLatencyMs > 0 &&
          metrics.avgLatencyMs <= challenge.maxLatencyMs,
        detail: `Measured avg latency: ${metrics.avgLatencyMs}ms.`,
      },
      {
        label: "Keep queue depth bounded (< 1,500 messages)",
        passed: metrics.queueDepth < 1500,
        detail: `Measured queue depth: ${metrics.queueDepth.toLocaleString()}.`,
      },
      {
        label: "Scale API (2+) and Worker (2+) replicas",
        passed: apiReplicas >= 2 && workerReplicas >= 2,
        detail: `API replicas: ${apiReplicas}, Worker replicas: ${workerReplicas}.`,
      },
    ];
  } else if (challenge.slug === "build-video-streaming") {
    const hasCdnAndStorage =
      nodes.some((n) => n.type === "cdn" || n.type === "cache") &&
      nodes.some((n) => n.type === "object_storage");

    checks = [
      {
        label: "Valid topology with CDN/Edge Cache and Object Storage",
        passed: validation.valid && hasCdnAndStorage,
        detail: validation.valid
          ? hasCdnAndStorage
            ? "CDN and Object Storage connected."
            : "Include both a CDN (or Cache) and Object Storage."
          : validation.issues.map((i) => i.message).join(" "),
      },
      {
        label: "Sustain 8,000 RPS with 0% dropped requests",
        passed: metrics.throughputRps >= 8000 && metrics.errorRatePercent === 0,
        detail: `Throughput: ${metrics.throughputRps.toLocaleString()} RPS, error rate: ${metrics.errorRatePercent}%.`,
      },
      {
        label: `Keep average latency < ${challenge.maxLatencyMs}ms`,
        passed:
          metrics.avgLatencyMs > 0 &&
          metrics.avgLatencyMs <= challenge.maxLatencyMs,
        detail: `Measured avg latency: ${metrics.avgLatencyMs}ms.`,
      },
      {
        label: "Keep Object Storage / Origin load < 2,500 RPS",
        passed: metrics.originLoadRps < 2500,
        detail: `Measured origin storage load: ${metrics.originLoadRps.toLocaleString()} RPS.`,
      },
    ];
  } else if (challenge.slug === "survive-ecommerce-flash-sale") {
    const hasAsyncOrders =
      nodes.some((n) => n.type === "message_queue") &&
      nodes.some((n) => n.type === "worker") &&
      dbNodes.length > 0;

    checks = [
      {
        label: "Valid topology with Async Order Queue, Workers, and DB",
        passed: validation.valid && hasAsyncOrders,
        detail: validation.valid
          ? hasAsyncOrders
            ? "Async order processing pipeline configured."
            : "Include Message Queue, Worker, and Database."
          : validation.issues.map((i) => i.message).join(" "),
      },
      {
        label: "Survive 3x flash-sale spike (10,500 RPS) with 0% drops",
        passed: metrics.throughputRps >= 10500 && metrics.droppedRequests === 0,
        detail: `Spike throughput: ${metrics.throughputRps.toLocaleString()} RPS, dropped: ${metrics.droppedRequests}.`,
      },
      {
        label: `Keep average latency < ${challenge.maxLatencyMs}ms under spike`,
        passed:
          metrics.avgLatencyMs > 0 &&
          metrics.avgLatencyMs <= challenge.maxLatencyMs,
        detail: `Measured avg latency: ${metrics.avgLatencyMs}ms.`,
      },
      {
        label: "Keep Database utilization < 85% during spike",
        passed: dbNodes.length > 0 && maxDbUtil < 0.85,
        detail: `Peak DB utilization: ${Math.round(maxDbUtil * 100)}%.`,
      },
      {
        label: "Scale Storefront API (3+ replicas)",
        passed: apiReplicas >= 3,
        detail: `Total API replicas: ${apiReplicas}.`,
      },
    ];
  } else if (challenge.slug === "design-notification-system") {
    const hasQueueAndWorkers =
      nodes.some((n) => n.type === "message_queue") &&
      nodes.some((n) => n.type === "worker");

    checks = [
      {
        label: "Valid topology with Notification Queue and Workers",
        passed: validation.valid && hasQueueAndWorkers,
        detail: validation.valid
          ? hasQueueAndWorkers
            ? "Queue and worker pipeline connected."
            : "Include Message Queue and Worker nodes."
          : validation.issues.map((i) => i.message).join(" "),
      },
      {
        label: "Ingest 6,000 jobs/sec with 0 dropped requests",
        passed: metrics.droppedRequests === 0 && metrics.incomingRps >= 6000,
        detail: `Dropped requests: ${metrics.droppedRequests}.`,
      },
      {
        label: "Keep queue depth bounded (< 2,500) under 15% provider failure",
        passed: metrics.queueDepth < 2500,
        detail: `Queue depth after retries: ${metrics.queueDepth.toLocaleString()}.`,
      },
      {
        label: "Provision 4+ Worker replicas",
        passed: workerReplicas >= 4,
        detail: `Total Worker replicas: ${workerReplicas}.`,
      },
    ];
  } else if (challenge.slug === "design-ride-sharing-system") {
    const hasCore =
      nodes.some((n) => n.type === "load_balancer") &&
      nodes.some((n) => n.type === "cache") &&
      dbNodes.length > 0;

    checks = [
      {
        label: "Valid topology with Load Balancer, Cache, and Database",
        passed: validation.valid && hasCore,
        detail: validation.valid
          ? hasCore
            ? "Matching & geo-cache topology connected."
            : "Include Load Balancer, Cache, and Database."
          : validation.issues.map((i) => i.message).join(" "),
      },
      {
        label: "Sustain 8,000 RPS with 0% errors",
        passed: metrics.throughputRps >= 8000 && metrics.errorRatePercent === 0,
        detail: `Throughput: ${metrics.throughputRps.toLocaleString()} RPS, error rate: ${metrics.errorRatePercent}%.`,
      },
      {
        label: `Keep average latency < ${challenge.maxLatencyMs}ms`,
        passed:
          metrics.avgLatencyMs > 0 &&
          metrics.avgLatencyMs <= challenge.maxLatencyMs,
        detail: `Measured avg latency: ${metrics.avgLatencyMs}ms.`,
      },
      {
        label: "Avoid Database overload (< 85% utilization)",
        passed: dbNodes.length > 0 && maxDbUtil < 0.85,
        detail: `Peak DB utilization: ${Math.round(maxDbUtil * 100)}%.`,
      },
      {
        label: "Scale Matching API (3+ replicas)",
        passed: apiReplicas >= 3,
        detail: `Total API replicas: ${apiReplicas}.`,
      },
    ];
  } else if (challenge.slug === "build-food-delivery-platform") {
    const hasPipeline =
      nodes.some((n) => n.type === "message_queue") &&
      nodes.some((n) => n.type === "worker") &&
      dbNodes.length > 0;

    checks = [
      {
        label: "Valid topology with Order API, Queue, Workers, and Database",
        passed: validation.valid && hasPipeline,
        detail: validation.valid
          ? hasPipeline
            ? "Async delivery assignment pipeline connected."
            : "Include Message Queue, Worker, and Database."
          : validation.issues.map((i) => i.message).join(" "),
      },
      {
        label: "Sustain 5,000 orders/sec with 0% dropped orders",
        passed: metrics.throughputRps >= 5000 && metrics.droppedRequests === 0,
        detail: `Throughput: ${metrics.throughputRps.toLocaleString()} RPS, dropped: ${metrics.droppedRequests}.`,
      },
      {
        label: `Keep average latency < ${challenge.maxLatencyMs}ms`,
        passed:
          metrics.avgLatencyMs > 0 &&
          metrics.avgLatencyMs <= challenge.maxLatencyMs,
        detail: `Measured avg latency: ${metrics.avgLatencyMs}ms.`,
      },
      {
        label: "Keep dispatch queue depth bounded (< 1,500 jobs)",
        passed: metrics.queueDepth < 1500,
        detail: `Queue depth: ${metrics.queueDepth.toLocaleString()}.`,
      },
      {
        label: "Scale API (2+) and Worker (2+) replicas",
        passed: apiReplicas >= 2 && workerReplicas >= 2,
        detail: `API replicas: ${apiReplicas}, Worker replicas: ${workerReplicas}.`,
      },
    ];
  } else if (challenge.slug === "design-social-media-news-feed") {
    const hasFeedArch =
      nodes.some((n) => n.type === "load_balancer") &&
      nodes.some((n) => n.type === "cache") &&
      nodes.some((n) => n.type === "message_queue") &&
      nodes.some((n) => n.type === "worker") &&
      dbNodes.length > 0;

    checks = [
      {
        label: "Valid topology with LB, Feed Cache, Fan-out Queue/Workers, and DB",
        passed: validation.valid && hasFeedArch,
        detail: validation.valid
          ? hasFeedArch
            ? "Hybrid fan-out & read-cache topology connected."
            : "Include Load Balancer, Cache, Message Queue, Worker, and Database."
          : validation.issues.map((i) => i.message).join(" "),
      },
      {
        label: "Sustain 12,000 RPS with 0% errors",
        passed: metrics.throughputRps >= 12000 && metrics.errorRatePercent === 0,
        detail: `Throughput: ${metrics.throughputRps.toLocaleString()} RPS, error rate: ${metrics.errorRatePercent}%.`,
      },
      {
        label: `Keep average latency < ${challenge.maxLatencyMs}ms`,
        passed:
          metrics.avgLatencyMs > 0 &&
          metrics.avgLatencyMs <= challenge.maxLatencyMs,
        detail: `Measured avg latency: ${metrics.avgLatencyMs}ms.`,
      },
      {
        label: "Avoid Database overload (< 85% utilization)",
        passed: dbNodes.length > 0 && maxDbUtil < 0.85,
        detail: `Peak DB utilization: ${Math.round(maxDbUtil * 100)}%.`,
      },
      {
        label: "Scale Feed API (3+ replicas)",
        passed: apiReplicas >= 3,
        detail: `Total API replicas: ${apiReplicas}.`,
      },
    ];
  } else {
    // Default: build-url-shortener
    checks = [
      {
        label: "Valid topology connections",
        passed: validation.valid && dbNodes.length > 0,
        detail: validation.valid
          ? "All component connections are valid."
          : validation.issues.map((i) => i.message).join(" "),
      },
      {
        label: `Sustain ${challenge.targetWorkload.incomingRps.toLocaleString()} RPS with 0% errors`,
        passed:
          metrics.throughputRps >= challenge.targetWorkload.incomingRps &&
          metrics.errorRatePercent === 0,
        detail: `Measured throughput: ${metrics.throughputRps.toLocaleString()} RPS, error rate: ${metrics.errorRatePercent}%.`,
      },
      {
        label: `Keep average latency < ${challenge.maxLatencyMs}ms`,
        passed:
          metrics.avgLatencyMs > 0 &&
          metrics.avgLatencyMs <= challenge.maxLatencyMs,
        detail: `Measured average latency: ${metrics.avgLatencyMs}ms (p95: ${metrics.p95LatencyMs}ms).`,
      },
      {
        label: "Avoid database overload (< 85% utilization)",
        passed: dbNodes.length > 0 && maxDbUtil < 0.85,
        detail: `Peak DB utilization: ${Math.round(maxDbUtil * 100)}%.`,
      },
      {
        label: "No API single point of failure (2+ replicas)",
        passed: apiReplicas >= 2,
        detail: `Total API replicas: ${apiReplicas}.`,
      },
    ];
  }

  const passedCount = checks.filter((c) => c.passed).length;
  const score = Math.round((passedCount / checks.length) * 100);
  const passed = passedCount === checks.length;

  return {
    passed,
    score,
    metrics,
    feedback,
    checks,
  };
}

const EXTRA_REFERENCE_ARCHITECTURES: Record<
  string,
  { label: string; nodes: SystemNodeConfig[]; edges: SystemEdgeConfig[] }
> = {
  "ride-sharing-ref": {
    label: "Optimized (LB, 3 Matching APIs, 85% Geo Cache, Indexed DB + Replica)",
    nodes: [
      {
        id: "client-1",
        type: "client",
        label: "Riders & Drivers",
        position: { x: 30, y: 150 },
        properties: { replicas: 1, capacityRpsPerReplica: 50000, baseLatencyMs: 0 },
      },
      {
        id: "lb-1",
        type: "load_balancer",
        label: "Edge LB",
        position: { x: 220, y: 150 },
        properties: { replicas: 2, capacityRpsPerReplica: 25000, baseLatencyMs: 2 },
      },
      {
        id: "api-1",
        type: "api_server",
        label: "Matching Service",
        position: { x: 430, y: 150 },
        properties: { replicas: 3, capacityRpsPerReplica: 4000, baseLatencyMs: 8 },
      },
      {
        id: "cache-1",
        type: "cache",
        label: "Geo Cache (Redis)",
        position: { x: 670, y: 60 },
        properties: {
          replicas: 2,
          capacityRpsPerReplica: 25000,
          baseLatencyMs: 1.5,
          cacheHitRatio: 0.85,
        },
      },
      {
        id: "db-1",
        type: "database",
        label: "Trips DB",
        position: { x: 670, y: 240 },
        properties: {
          replicas: 1,
          capacityRpsPerReplica: 3000,
          baseLatencyMs: 16,
          dbIndexEnabled: true,
          readReplicaCount: 1,
        },
      },
    ],
    edges: [
      { id: "e1", source: "client-1", target: "lb-1" },
      { id: "e2", source: "lb-1", target: "api-1" },
      { id: "e3", source: "api-1", target: "cache-1" },
      { id: "e4", source: "api-1", target: "db-1" },
    ],
  },
  "food-delivery-ref": {
    label: "Optimized (LB, 3 Order APIs, Indexed DB, Dispatch Queue + 3 Workers)",
    nodes: [
      {
        id: "client-1",
        type: "client",
        label: "Diners & Restaurants",
        position: { x: 30, y: 150 },
        properties: { replicas: 1, capacityRpsPerReplica: 40000, baseLatencyMs: 0 },
      },
      {
        id: "lb-1",
        type: "load_balancer",
        label: "Edge LB",
        position: { x: 210, y: 150 },
        properties: { replicas: 2, capacityRpsPerReplica: 20000, baseLatencyMs: 2 },
      },
      {
        id: "api-1",
        type: "api_server",
        label: "Order API",
        position: { x: 400, y: 150 },
        properties: { replicas: 3, capacityRpsPerReplica: 3000, baseLatencyMs: 10 },
      },
      {
        id: "db-1",
        type: "database",
        label: "Orders DB",
        position: { x: 630, y: 60 },
        properties: {
          replicas: 1,
          capacityRpsPerReplica: 3500,
          baseLatencyMs: 16,
          dbIndexEnabled: true,
          readReplicaCount: 1,
        },
      },
      {
        id: "mq-1",
        type: "message_queue",
        label: "Dispatch Queue",
        position: { x: 630, y: 240 },
        properties: {
          replicas: 1,
          capacityRpsPerReplica: 10000,
          baseLatencyMs: 3,
          maxQueueDepth: 8000,
        },
      },
      {
        id: "worker-1",
        type: "worker",
        label: "Courier Workers",
        position: { x: 840, y: 240 },
        properties: { replicas: 3, capacityRpsPerReplica: 2000, baseLatencyMs: 14 },
      },
    ],
    edges: [
      { id: "e1", source: "client-1", target: "lb-1" },
      { id: "e2", source: "lb-1", target: "api-1" },
      { id: "e3", source: "api-1", target: "db-1" },
      { id: "e4", source: "api-1", target: "mq-1" },
      { id: "e5", source: "mq-1", target: "worker-1" },
      { id: "e6", source: "worker-1", target: "db-1" },
    ],
  },
  "social-feed-ref": {
    label: "Optimized (LB, 4 Feed APIs, 90% Feed Cache, Read Replica, Fan-out Queue + 2 Workers)",
    nodes: [
      {
        id: "client-1",
        type: "client",
        label: "Social Users",
        position: { x: 20, y: 150 },
        properties: { replicas: 1, capacityRpsPerReplica: 60000, baseLatencyMs: 0 },
      },
      {
        id: "lb-1",
        type: "load_balancer",
        label: "Edge LB",
        position: { x: 200, y: 150 },
        properties: { replicas: 2, capacityRpsPerReplica: 30000, baseLatencyMs: 2 },
      },
      {
        id: "api-1",
        type: "api_server",
        label: "Feed API",
        position: { x: 390, y: 150 },
        properties: { replicas: 4, capacityRpsPerReplica: 4500, baseLatencyMs: 7 },
      },
      {
        id: "cache-1",
        type: "cache",
        label: "Feed Cache",
        position: { x: 630, y: 40 },
        properties: {
          replicas: 2,
          capacityRpsPerReplica: 30000,
          baseLatencyMs: 1.5,
          cacheHitRatio: 0.9,
        },
      },
      {
        id: "rr-1",
        type: "read_replica",
        label: "Feed Read Replica",
        position: { x: 630, y: 150 },
        properties: {
          replicas: 2,
          capacityRpsPerReplica: 3000,
          baseLatencyMs: 14,
          dbIndexEnabled: true,
        },
      },
      {
        id: "db-1",
        type: "database",
        label: "Posts Primary DB",
        position: { x: 630, y: 260 },
        properties: {
          replicas: 1,
          capacityRpsPerReplica: 3000,
          baseLatencyMs: 16,
          dbIndexEnabled: true,
        },
      },
      {
        id: "mq-1",
        type: "message_queue",
        label: "Fan-out Queue",
        position: { x: 390, y: 290 },
        properties: {
          replicas: 1,
          capacityRpsPerReplica: 10000,
          baseLatencyMs: 3,
          maxQueueDepth: 8000,
        },
      },
      {
        id: "worker-1",
        type: "worker",
        label: "Fan-out Workers",
        position: { x: 840, y: 220 },
        properties: { replicas: 2, capacityRpsPerReplica: 2500, baseLatencyMs: 12 },
      },
    ],
    edges: [
      { id: "e1", source: "client-1", target: "lb-1" },
      { id: "e2", source: "lb-1", target: "api-1" },
      { id: "e3", source: "api-1", target: "cache-1" },
      { id: "e4", source: "api-1", target: "rr-1" },
      { id: "e5", source: "api-1", target: "db-1" },
      { id: "e6", source: "api-1", target: "mq-1" },
      { id: "e7", source: "mq-1", target: "worker-1" },
      { id: "e8", source: "worker-1", target: "cache-1" },
    ],
  },
};

export function getChallengeReferenceMetrics(challenge: BuildChallenge) {
  const extra = EXTRA_REFERENCE_ARCHITECTURES[challenge.referenceCaseSlug];
  const refArch =
    extra ?? getCaseBySlug(challenge.referenceCaseSlug)?.optimizedArchitecture;
  if (!refArch) return null;
  const failure = challenge.evaluationFailure ?? { failedNodeIds: [] };
  const ticks = runSimulationTicks(
    refArch.nodes,
    refArch.edges,
    challenge.targetWorkload,
    failure,
    4
  );
  return {
    label: refArch.label,
    nodes: refArch.nodes,
    edges: refArch.edges,
    metrics: ticks[ticks.length - 1],
  };
}
