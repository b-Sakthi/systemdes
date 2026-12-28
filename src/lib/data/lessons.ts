import type {
  SystemEdgeConfig,
  SystemNodeConfig,
  WorkloadConfig,
} from "@/lib/simulation/types";
import type { QuizQuestion } from "./quiz-eval";

export type LessonQuizItem = QuizQuestion;

export interface LessonMiniExperiment {
  title: string;
  description: string;
  controlLabel: string;
  controlType: "replicas" | "cacheHitRatio" | "dbIndex" | "incomingRps";
  targetNodeId: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  workload: WorkloadConfig;
  nodes: SystemNodeConfig[];
  edges: SystemEdgeConfig[];
}

export interface LearningModule {
  slug: string;
  orderIndex: number;
  title: string;
  category: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  estimatedMinutes: number;
  summary: string;
  explanation: string;
  realWorldExample: string;
  buildingTask: {
    prompt: string;
    href: string;
    ctaLabel: string;
  };
  experiment: LessonMiniExperiment;
  quiz: QuizQuestion;
  quizzes: QuizQuestion[];
}

const makeQ = (
  question: string,
  options: string[],
  correctIndex: number,
  explanation: string,
  wrongReason: string
): QuizQuestion => ({
  question,
  options,
  correctIndex,
  explanation,
  wrongReason,
});

export const LEARNING_MODULES: LearningModule[] = [
  {
    slug: "how-a-web-request-works",
    orderIndex: 1,
    title: "How a Web Request Works",
    category: "Foundations",
    difficulty: "Beginner",
    estimatedMinutes: 8,
    summary:
      "Trace a request from browser DNS lookup through an API server to a database and back.",
    explanation:
      "Every user action starts as an HTTP request from a client, travels over the network to a backend server, queries or updates state in a database, and returns a response. Total latency is the sum of every hop plus queueing delay.",
    realWorldExample:
      "When you open a dashboard, your browser resolves the domain via DNS, opens a TLS connection, and sends GET /api/dashboard to an API server that fetches rows from PostgreSQL.",
    buildingTask: {
      prompt:
        "Open the Architecture Builder and wire a Client -> API Server -> Database topology.",
      href: "/builder",
      ctaLabel: "Build in Canvas",
    },
    experiment: {
      title: "Request Hop & Traffic Experiment",
      description:
        "Increase incoming RPS and watch how latency rises across the API and Database hops.",
      controlLabel: "Incoming Traffic",
      controlType: "incomingRps",
      targetNodeId: "client-1",
      min: 500,
      max: 6000,
      step: 500,
      unit: "RPS",
      workload: { incomingRps: 1500, readWriteRatio: 0.8 },
      nodes: [
        {
          id: "client-1",
          type: "client",
          label: "Browser Client",
          position: { x: 40, y: 120 },
          properties: { replicas: 1, capacityRpsPerReplica: 20000, baseLatencyMs: 0 },
        },
        {
          id: "api-1",
          type: "api_server",
          label: "API Server",
          position: { x: 280, y: 120 },
          properties: { replicas: 1, capacityRpsPerReplica: 3500, baseLatencyMs: 8 },
        },
        {
          id: "db-1",
          type: "database",
          label: "Database",
          position: { x: 520, y: 120 },
          properties: { replicas: 1, capacityRpsPerReplica: 3000, baseLatencyMs: 14 },
        },
      ],
      edges: [
        { id: "e1", source: "client-1", target: "api-1" },
        { id: "e2", source: "api-1", target: "db-1" },
      ],
    },
    quiz: makeQ(
      "Why does end-to-end latency spike sharply as a server approaches 100% utilization?",
      [
        "DNS records expire on every request",
        "Requests wait in an internal queue behind earlier requests (queueing delay)",
        "The browser stops caching CSS files",
      ],
      1,
      "As utilization approaches 100%, arrival rate nears service rate and queueing delay grows non-linearly.",
      "DNS and browser asset caching affect initial page loads, not per-request server saturation."
    ),
    quizzes: [
      makeQ(
        "Why does end-to-end latency spike sharply as a server approaches 100% utilization?",
        [
          "DNS records expire on every request",
          "Requests wait in an internal queue behind earlier requests (queueing delay)",
          "The browser stops caching CSS files",
        ],
        1,
        "As utilization approaches 100%, arrival rate nears service rate and queueing delay grows non-linearly.",
        "DNS and browser asset caching affect initial page loads, not per-request server saturation."
      ),
      makeQ(
        "In a Client -> API (8ms) -> Database (14ms) path, what is the minimum possible request latency under zero load?",
        ["6ms", "22ms plus network round-trips", "14ms"],
        1,
        "Sequential hops add together: the API must wait for the Database query before returning to the Client.",
        "Total synchronous latency cannot be faster than the sum of sequential processing times."
      ),
      makeQ(
        "What happens first when a browser types a domain name it has never visited before?",
        [
          "It sends a SQL query to PostgreSQL",
          "It resolves the domain name to an IP address via DNS",
          "It opens a WebSocket to the database",
        ],
        1,
        "DNS translates human-readable hostnames into IP addresses before TCP/TLS can connect.",
        "Clients never connect directly to backend databases or bypass DNS name resolution."
      ),
      makeQ(
        "If an API server handles 3,000 RPS and receives 4,500 RPS without queueing headroom, what happens to the excess 1,500 RPS?",
        [
          "They are dropped or time out with 5xx errors",
          "The database automatically absorbs them",
          "They execute in 0ms",
        ],
        0,
        "When arrival rate exceeds capacity and buffers fill, excess requests must be rejected or dropped.",
        "Downstream databases only receive requests that the upstream API server actually processes."
      ),
      makeQ(
        "Why is p95 latency always higher than average latency under load?",
        [
          "p95 measures the slowest 5% tail where queueing bursts accumulate",
          "p95 divides average latency by 0.95",
          "Average latency excludes database time",
        ],
        0,
        "Tail-latency metrics like p95 capture worst-case queueing spikes that averages hide.",
        "Average latency hides outliers; p95 is a percentile, not a division of the mean."
      ),
    ],
  },
  {
    slug: "clients-and-api-servers",
    orderIndex: 2,
    title: "Clients and API Servers",
    category: "Foundations",
    difficulty: "Beginner",
    estimatedMinutes: 10,
    summary:
      "Understand stateless API servers, request handling capacity, and why single servers hit limits.",
    explanation:
      "Clients initiate requests, while stateless API servers validate input, enforce business rules, and coordinate downstream data access. Keeping API servers stateless allows you to add or remove replicas without losing user sessions.",
    realWorldExample:
      "A mobile app sends REST requests to an API cluster. Because JWTs or Redis hold session state, any API instance can handle any user request.",
    buildingTask: {
      prompt:
        "Test what happens when a single API server receives 5,000 RPS in the Builder.",
      href: "/builder",
      ctaLabel: "Open Builder",
    },
    experiment: {
      title: "API Replica Scaling Experiment",
      description:
        "Add API replicas to see utilization drop and dropped requests disappear.",
      controlLabel: "API Replicas",
      controlType: "replicas",
      targetNodeId: "api-1",
      min: 1,
      max: 6,
      step: 1,
      unit: "replicas",
      workload: { incomingRps: 5500, readWriteRatio: 0.7 },
      nodes: [
        {
          id: "client-1",
          type: "client",
          label: "Mobile Clients",
          position: { x: 40, y: 120 },
          properties: { replicas: 1, capacityRpsPerReplica: 20000, baseLatencyMs: 0 },
        },
        {
          id: "api-1",
          type: "api_server",
          label: "API Server",
          position: { x: 300, y: 120 },
          properties: { replicas: 1, capacityRpsPerReplica: 3000, baseLatencyMs: 10 },
        },
        {
          id: "db-1",
          type: "database",
          label: "PostgreSQL",
          position: { x: 560, y: 120 },
          properties: { replicas: 1, capacityRpsPerReplica: 8000, baseLatencyMs: 10 },
        },
      ],
      edges: [
        { id: "e1", source: "client-1", target: "api-1" },
        { id: "e2", source: "api-1", target: "db-1" },
      ],
    },
    quiz: makeQ(
      "Why should API servers avoid storing user session state in local RAM?",
      [
        "RAM is slower than disk",
        "Requests routed to a different replica wouldn't find the session",
        "Stateless servers cannot connect to databases",
      ],
      1,
      "Stateless API servers let a load balancer route any request to any healthy replica.",
      "RAM is fast, and stateless servers always connect to databases; the issue is replica affinity."
    ),
    quizzes: [
      makeQ(
        "Why should API servers avoid storing user session state in local RAM?",
        [
          "RAM is slower than disk",
          "Requests routed to a different replica wouldn't find the session",
          "Stateless servers cannot connect to databases",
        ],
        1,
        "Stateless API servers let a load balancer route any request to any healthy replica.",
        "RAM is fast, and stateless servers always connect to databases; the issue is replica affinity."
      ),
      makeQ(
        "What is the key difference between vertical scaling and horizontal scaling?",
        [
          "Vertical scaling adds more machines; horizontal scaling upgrades one machine's CPU",
          "Vertical scaling upgrades one machine's hardware; horizontal scaling adds more replicas",
          "Horizontal scaling only works for databases",
        ],
        1,
        "Vertical scaling hits hardware limits and keeps a single point of failure, whereas horizontal scaling adds replicas.",
        "The definitions were reversed or artificially restricted; stateless APIs are ideal for horizontal scaling."
      ),
      makeQ(
        "Each API replica handles 3,000 RPS. How many replicas are needed to keep utilization <= 75% at 6,000 RPS?",
        ["2 replicas", "3 replicas", "1 replica"],
        1,
        "At 2 replicas (6,000 RPS capacity), utilization is 100%; 3 replicas (9,000 RPS) gives 67% utilization.",
        "Running at 100% utilization leaves zero headroom for bursts and spikes queueing delay."
      ),
      makeQ(
        "Where should shared session tokens or rate-limit counters live when running 4 API replicas?",
        [
          "In a shared external store like Redis or signed JWTs",
          "In a local text file on Replica #1",
          "Hardcoded in the frontend bundle",
        ],
        0,
        "Externalizing state to Redis or stateless tokens ensures every replica sees consistent state.",
        "Local files are invisible to other replicas, and frontend storage is untrusted."
      ),
      makeQ(
        "Why shouldn't a browser client connect directly to your production PostgreSQL port?",
        [
          "It exposes credentials, bypasses validation, and exhausts DB connections",
          "PostgreSQL cannot speak TCP",
          "Browsers only support UDP",
        ],
        0,
        "API servers enforce authentication, input validation, rate limiting, and connection pooling.",
        "PostgreSQL speaks TCP and browsers use HTTP/TCP; the issue is security and connection limits."
      ),
    ],
  },
  {
    slug: "load-balancing",
    orderIndex: 3,
    title: "Load Balancing",
    category: "Traffic & Scaling",
    difficulty: "Beginner",
    estimatedMinutes: 12,
    summary:
      "Distribute traffic across multiple API replicas, perform health checks, and eliminate single points of failure.",
    explanation:
      "A load balancer sits in front of your API tier, distributing incoming connections across healthy replicas using algorithms like round-robin or least-connections, and automatically stopping traffic to crashed instances.",
    realWorldExample:
      "An AWS ALB or NGINX proxy spreads 12,000 RPS across 4 stateless Node.js API containers.",
    buildingTask: {
      prompt:
        "Add a Load Balancer in front of 3 API replicas in the URL Shortener challenge.",
      href: "/challenges/build-url-shortener",
      ctaLabel: "Try URL Shortener Challenge",
    },
    experiment: {
      title: "Horizontal Scaling Behind a Load Balancer",
      description:
        "Increase API replicas behind the Load Balancer to sustain 9,000 RPS with zero drops.",
      controlLabel: "API Replicas",
      controlType: "replicas",
      targetNodeId: "api-1",
      min: 1,
      max: 6,
      step: 1,
      unit: "replicas",
      workload: { incomingRps: 9000, readWriteRatio: 0.8 },
      nodes: [
        {
          id: "client-1",
          type: "client",
          label: "Users",
          position: { x: 30, y: 120 },
          properties: { replicas: 1, capacityRpsPerReplica: 30000, baseLatencyMs: 0 },
        },
        {
          id: "lb-1",
          type: "load_balancer",
          label: "Load Balancer",
          position: { x: 240, y: 120 },
          properties: { replicas: 2, capacityRpsPerReplica: 20000, baseLatencyMs: 2 },
        },
        {
          id: "api-1",
          type: "api_server",
          label: "API Cluster",
          position: { x: 460, y: 120 },
          properties: { replicas: 1, capacityRpsPerReplica: 3500, baseLatencyMs: 8 },
        },
      ],
      edges: [
        { id: "e1", source: "client-1", target: "lb-1" },
        { id: "e2", source: "lb-1", target: "api-1" },
      ],
    },
    quiz: makeQ(
      "What happens if your API tier has only 1 replica behind a load balancer?",
      [
        "Traffic is still a single point of failure if that 1 instance goes down",
        "The load balancer doubles its CPU automatically",
        "Latency becomes 0ms",
      ],
      0,
      "A load balancer only provides high availability when at least 2 healthy replicas exist.",
      "Load balancers route traffic; they cannot execute API logic if the sole replica crashes."
    ),
    quizzes: [
      makeQ(
        "What happens if your API tier has only 1 replica behind a load balancer?",
        [
          "Traffic is still a single point of failure if that 1 instance goes down",
          "The load balancer doubles its CPU automatically",
          "Latency becomes 0ms",
        ],
        0,
        "A load balancer only provides high availability when at least 2 healthy replicas exist.",
        "Load balancers route traffic; they cannot execute API logic if the sole replica crashes."
      ),
      makeQ(
        "When does Least-Connections routing outperform simple Round-Robin?",
        [
          "When some requests take much longer than others (uneven processing times)",
          "When all requests take exactly 1ms",
          "When there is only 1 backend server",
        ],
        0,
        "Least-Connections avoids piling slow requests onto an already-busy server.",
        "Round-Robin works fine for uniform requests, and routing algorithms don't matter with 1 server."
      ),
      makeQ(
        "How does a Load Balancer detect that an API replica has crashed or hung?",
        [
          "By running periodic health checks (e.g., GET /health) and removing failing targets",
          "By asking the browser client to restart the server",
          "By inspecting the SQL schema",
        ],
        0,
        "Active health checks let the load balancer drain unhealthy instances automatically.",
        "Clients and SQL schemas do not manage load balancer target pools."
      ),
      makeQ(
        "Why is an L7 (HTTP) load balancer needed instead of an L4 (TCP) load balancer for path-based routing?",
        [
          "L7 inspects HTTP headers, URLs, and cookies, while L4 only sees IP/port packets",
          "L4 cannot forward TCP traffic",
          "L7 eliminates the need for TLS",
        ],
        0,
        "L7 terminates HTTP/TLS so it can route /api vs /static to different backend pools.",
        "L4 forwards TCP fast, but cannot read HTTP paths."
      ),
      makeQ(
        "If 1 of 4 API replicas fails at 8,000 RPS (3,000 RPS/replica), what happens to the remaining 3?",
        [
          "They absorb 8,000 RPS (~89% utilization) and stay online with higher latency",
          "All 4 replicas crash immediately",
          "Traffic drops by 75%",
        ],
        0,
        "3 replicas = 9,000 RPS total capacity, so the cluster survives N-1 failure cleanly.",
        "Redundant capacity allows graceful degradation rather than total outage."
      ),
    ],
  },
  {
    slug: "database-fundamentals",
    orderIndex: 4,
    title: "Database Fundamentals & Indexing",
    category: "Data Layer",
    difficulty: "Beginner",
    estimatedMinutes: 12,
    summary:
      "Learn why unindexed queries saturate databases and how B-Tree indexes speed up lookups.",
    explanation:
      "Without an index, a database scans rows sequentially (O(N)), burning CPU and I/O. Adding a B-Tree index on lookup keys (like short_code or user_id) turns lookups into O(log N), multiplying throughput and cutting latency.",
    realWorldExample:
      "Looking up a short URL code across 100M rows takes hundreds of milliseconds without an index, vs ~1ms with a primary/unique index.",
    buildingTask: {
      prompt:
        "Toggle DB Indexing in the experiment below, then apply it in the URL Shortener lab.",
      href: "/cases/url-shortener",
      ctaLabel: "Open URL Shortener",
    },
    experiment: {
      title: "Database Indexing Impact",
      description:
        "Toggle B-Tree indexing on the database and observe query capacity and latency.",
      controlLabel: "B-Tree Index Enabled",
      controlType: "dbIndex",
      targetNodeId: "db-1",
      min: 0,
      max: 1,
      step: 1,
      unit: "",
      workload: { incomingRps: 3500, readWriteRatio: 0.9 },
      nodes: [
        {
          id: "client-1",
          type: "client",
          label: "Clients",
          position: { x: 40, y: 120 },
          properties: { replicas: 1, capacityRpsPerReplica: 20000, baseLatencyMs: 0 },
        },
        {
          id: "api-1",
          type: "api_server",
          label: "API Server",
          position: { x: 280, y: 120 },
          properties: { replicas: 2, capacityRpsPerReplica: 4000, baseLatencyMs: 6 },
        },
        {
          id: "db-1",
          type: "database",
          label: "Primary DB",
          position: { x: 520, y: 120 },
          properties: {
            replicas: 1,
            capacityRpsPerReplica: 2000,
            baseLatencyMs: 24,
            dbIndexEnabled: false,
          },
        },
      ],
      edges: [
        { id: "e1", source: "client-1", target: "api-1" },
        { id: "e2", source: "api-1", target: "db-1" },
      ],
    },
    quiz: makeQ(
      "What is the main tradeoff of adding many indexes to a write-heavy table?",
      [
        "Reads become slower",
        "Writes become slightly slower because every index must also be updated",
        "The database stops supporting SQL",
      ],
      1,
      "Indexes accelerate reads dramatically, but each insert/update must maintain the index structures.",
      "Indexes speed up reads and never disable SQL; the cost is extra write amplification."
    ),
    quizzes: [
      makeQ(
        "What is the main tradeoff of adding many indexes to a write-heavy table?",
        [
          "Reads become slower",
          "Writes become slightly slower because every index must also be updated",
          "The database stops supporting SQL",
        ],
        1,
        "Indexes accelerate reads dramatically, but each insert/update must maintain the index structures.",
        "Indexes speed up reads and never disable SQL; the cost is extra write amplification."
      ),
      makeQ(
        "Why does an unindexed WHERE short_code = 'abc123' query saturate CPU on a 50M-row table?",
        [
          "The database must perform a sequential full-table scan across millions of rows",
          "SQL requires alphabetical sorting on every insert",
          "The network drops packets over 1KB",
        ],
        0,
        "Without an index, the engine scans every page on disk/buffer pool to find matching rows.",
        "Full-table scans are an I/O and CPU bottleneck inside the DB engine, not a network packet limit."
      ),
      makeQ(
        "Why do API clusters use database connection pooling (e.g. PgBouncer)?",
        [
          "To reuse a bounded set of DB connections instead of exhausting DB memory per request",
          "To bypass SQL transactions",
          "To store video files inside PostgreSQL",
        ],
        0,
        "Opening thousands of raw DB connections wastes RAM and causes context-switching collapse.",
        "Pooling preserves full SQL transactions while bounding active backend connections."
      ),
      makeQ(
        "Which column in a URL Shortener table benefits most from a UNIQUE B-Tree index?",
        ["short_code", "created_at_timezone", "user_agent_string"],
        0,
        "Every redirect looks up by short_code and requires uniqueness.",
        "Indexing low-selectivity or rarely queried columns wastes write overhead without speeding up redirects."
      ),
      makeQ(
        "In the Database Indexing experiment, what happens to DB utilization at 3,500 RPS when indexing is enabled?",
        [
          "Utilization drops sharply because each lookup requires far less CPU and I/O",
          "Utilization doubles",
          "All requests are dropped",
        ],
        0,
        "Indexed O(log N) lookups dramatically increase effective query capacity and lower latency.",
        "Indexing reduces per-query work, increasing throughput rather than lowering it."
      ),
    ],
  },
  {
    slug: "caching",
    orderIndex: 5,
    title: "Caching & Hit Ratios",
    category: "Performance",
    difficulty: "Beginner",
    estimatedMinutes: 14,
    summary:
      "Offload read-heavy traffic from databases using in-memory caches like Redis.",
    explanation:
      "With cache-aside, the API checks Redis before querying the database. On a hit, data is returned in ~1ms without touching disk. A 90% hit ratio cuts database read load by 10x.",
    realWorldExample:
      "URL shorteners, social feeds, and product catalogs serve hot keys from Redis while keeping PostgreSQL as the source of truth.",
    buildingTask: {
      prompt:
        "Add a Cache node to your URL Shortener architecture and tune hit ratio above 85%.",
      href: "/challenges/build-url-shortener",
      ctaLabel: "Build with Cache",
    },
    experiment: {
      title: "Cache Hit Ratio Simulator",
      description:
        "Slide the cache hit ratio from 0% to 95% and watch DB Load plummet.",
      controlLabel: "Cache Hit Ratio",
      controlType: "cacheHitRatio",
      targetNodeId: "cache-1",
      min: 0,
      max: 95,
      step: 5,
      unit: "%",
      workload: { incomingRps: 8000, readWriteRatio: 0.95 },
      nodes: [
        {
          id: "client-1",
          type: "client",
          label: "Clients",
          position: { x: 30, y: 120 },
          properties: { replicas: 1, capacityRpsPerReplica: 30000, baseLatencyMs: 0 },
        },
        {
          id: "api-1",
          type: "api_server",
          label: "API Cluster",
          position: { x: 250, y: 120 },
          properties: { replicas: 3, capacityRpsPerReplica: 4500, baseLatencyMs: 6 },
        },
        {
          id: "cache-1",
          type: "cache",
          label: "Redis Cache",
          position: { x: 490, y: 40 },
          properties: {
            replicas: 1,
            capacityRpsPerReplica: 25000,
            baseLatencyMs: 1.5,
            cacheHitRatio: 0.1,
          },
        },
        {
          id: "db-1",
          type: "database",
          label: "Primary DB",
          position: { x: 490, y: 200 },
          properties: {
            replicas: 1,
            capacityRpsPerReplica: 2500,
            baseLatencyMs: 18,
            dbIndexEnabled: true,
          },
        },
      ],
      edges: [
        { id: "e1", source: "client-1", target: "api-1" },
        { id: "e2", source: "api-1", target: "cache-1" },
        { id: "e3", source: "api-1", target: "db-1" },
      ],
    },
    quiz: makeQ(
      "Under 10,000 read RPS and an 85% cache hit ratio, how many RPS hit the database?",
      ["8,500 RPS", "1,500 RPS", "150 RPS"],
      1,
      "15% of 10,000 RPS are cache misses, so 1,500 RPS reach the database.",
      "85% hit means 8,500 are served by the cache; only the remaining 15% miss to the DB."
    ),
    quizzes: [
      makeQ(
        "Under 10,000 read RPS and an 85% cache hit ratio, how many RPS hit the database?",
        ["8,500 RPS", "1,500 RPS", "150 RPS"],
        1,
        "15% of 10,000 RPS are cache misses, so 1,500 RPS reach the database.",
        "85% hit means 8,500 are served by the cache; only the remaining 15% miss to the DB."
      ),
      makeQ(
        "In the Cache-Aside pattern, what happens on a cache miss?",
        [
          "The API queries the DB, writes the result into the cache with a TTL, and returns it",
          "The API returns HTTP 404 immediately",
          "The database deletes the row",
        ],
        0,
        "Cache-aside lazily populates the cache on first miss so subsequent reads hit memory.",
        "Returning 404 on a cache miss would break all cold reads."
      ),
      makeQ(
        "Why should cached entries have a TTL (Time-To-Live) or explicit invalidation?",
        [
          "To bound stale data and prevent memory from filling with dead keys",
          "To force every request to hit the database",
          "To encrypt JSON payloads",
        ],
        0,
        "TTLs ensure stale values eventually expire and free memory alongside LRU eviction.",
        "TTLs manage freshness and memory; they do not encrypt payloads or bypass the cache."
      ),
      makeQ(
        "Which workload benefits LEAST from an in-memory read cache?",
        [
          "99% read URL redirects",
          "95% write-only sensor telemetry ingestion where keys are never re-read",
          "Hot product catalog pages",
        ],
        1,
        "Write-heavy streams with no repeat reads get near-0% hit ratios and waste cache memory.",
        "Read-heavy workloads with hot keys benefit enormously from caching."
      ),
      makeQ(
        "What happens if Redis goes completely offline during peak 10,000 RPS traffic?",
        [
          "100% of reads miss directly to the database (cache stampede), risking DB saturation",
          "The load balancer serves stale SQL rows automatically",
          "Database load drops to 0 RPS",
        ],
        0,
        "Without the cache layer, the database must absorb the entire read volume.",
        "Load balancers do not store database rows; losing cache spikes DB load."
      ),
    ],
  },
  {
    slug: "database-scaling-and-replicas",
    orderIndex: 6,
    title: "Database Scaling & Read Replicas",
    category: "Data Layer",
    difficulty: "Intermediate",
    estimatedMinutes: 14,
    summary:
      "Scale read-heavy SQL workloads by routing reads to dedicated Read Replicas.",
    explanation:
      "A single primary database handles all writes and replicates changes asynchronously to one or more Read Replicas. API servers send writes to the primary and distribute reads across replicas.",
    realWorldExample:
      "E-commerce storefronts route product catalog queries to read replicas while keeping checkout transactions on the primary.",
    buildingTask: {
      prompt:
        "Connect an API Server to both a Primary Database and a Read Replica in the Builder.",
      href: "/builder",
      ctaLabel: "Try Read Replicas",
    },
    experiment: {
      title: "Read Replica Scaling",
      description:
        "Scale Read Replica instances to absorb 6,000 read-heavy RPS.",
      controlLabel: "Read Replicas",
      controlType: "replicas",
      targetNodeId: "rr-1",
      min: 1,
      max: 5,
      step: 1,
      unit: "replicas",
      workload: { incomingRps: 6000, readWriteRatio: 0.9 },
      nodes: [
        {
          id: "client-1",
          type: "client",
          label: "Clients",
          position: { x: 30, y: 120 },
          properties: { replicas: 1, capacityRpsPerReplica: 30000, baseLatencyMs: 0 },
        },
        {
          id: "api-1",
          type: "api_server",
          label: "API Cluster",
          position: { x: 250, y: 120 },
          properties: { replicas: 3, capacityRpsPerReplica: 4000, baseLatencyMs: 6 },
        },
        {
          id: "rr-1",
          type: "read_replica",
          label: "Read Replicas",
          position: { x: 500, y: 40 },
          properties: {
            replicas: 1,
            capacityRpsPerReplica: 2500,
            baseLatencyMs: 14,
            dbIndexEnabled: true,
          },
        },
        {
          id: "db-1",
          type: "database",
          label: "Primary DB",
          position: { x: 500, y: 200 },
          properties: {
            replicas: 1,
            capacityRpsPerReplica: 2500,
            baseLatencyMs: 16,
            dbIndexEnabled: true,
          },
        },
      ],
      edges: [
        { id: "e1", source: "client-1", target: "api-1" },
        { id: "e2", source: "api-1", target: "rr-1", label: "Reads (90%)" },
        { id: "e3", source: "api-1", target: "db-1", label: "Writes (10%)" },
      ],
    },
    quiz: makeQ(
      "What risk do asynchronous read replicas introduce?",
      [
        "Replication lag: a user may briefly read stale data right after a write",
        "Primary writes are blocked forever",
        "SQL joins stop working",
      ],
      0,
      "Asynchronous replication takes milliseconds (or more under load), causing eventual consistency.",
      "Primary writes remain non-blocking in async replication and SQL joins still work normally."
    ),
    quizzes: [
      makeQ(
        "What risk do asynchronous read replicas introduce?",
        [
          "Replication lag: a user may briefly read stale data right after a write",
          "Primary writes are blocked forever",
          "SQL joins stop working",
        ],
        0,
        "Asynchronous replication takes milliseconds (or more under load), causing eventual consistency.",
        "Primary writes remain non-blocking in async replication and SQL joins still work normally."
      ),
      makeQ(
        "Why can't adding Read Replicas solve a write-heavy bottleneck?",
        [
          "All writes must still go to the single Primary DB and then replicate to every replica",
          "Read replicas do not support indexes",
          "Read replicas only work with NoSQL",
        ],
        0,
        "Read replicas scale reads; scaling writes requires sharding/partitioning or async buffering.",
        "Read replicas support indexes and SQL, but they cannot independently accept conflicting writes."
      ),
      makeQ(
        "A user updates their profile and immediately refreshes the page. How do you prevent them from seeing old data due to replica lag?",
        [
          "Route read-your-own-writes queries for that user briefly to the Primary DB",
          "Delete the Primary DB",
          "Disable all caching forever",
        ],
        0,
        "Read-your-writes consistency routes immediate post-write reads to the primary.",
        "Disabling caches or removing the primary does not solve replication lag."
      ),
      makeQ(
        "When should you add a Read Replica instead of only relying on Redis Cache?",
        [
          "When you have complex ad-hoc SQL queries/filters that cannot be easily cached by key",
          "When your workload is 100% static images",
          "When you have 10 RPS total",
        ],
        0,
        "Read replicas offload complex relational queries, aggregations, and cache misses.",
        "Static images belong on CDN/Object Storage, and 10 RPS needs no extra DB replicas."
      ),
      makeQ(
        "If the Primary DB fails, what role can a promoted Read Replica play?",
        [
          "Failover target: it can be promoted to become the new Primary DB",
          "It automatically becomes a Load Balancer",
          "It turns into an Object Storage bucket",
        ],
        0,
        "Replicas provide both read scaling and a warm standby for high-availability failover.",
        "Database replicas only serve database workloads, not L7 proxying or blob storage."
      ),
    ],
  },
  {
    slug: "message-queues-and-async-processing",
    orderIndex: 7,
    title: "Message Queues & Async Processing",
    category: "Reliability",
    difficulty: "Intermediate",
    estimatedMinutes: 15,
    summary:
      "Decouple slow downstream work, absorb traffic bursts, and drain jobs with worker pools.",
    explanation:
      "Instead of forcing users to wait on slow operations (sending emails, processing orders), an API enqueues a message and responds immediately. Workers pull from the queue at a sustainable rate.",
    realWorldExample:
      "During a flash sale, checkout APIs push order events to Kafka/RabbitMQ so order workers commit inventory without locking the DB.",
    buildingTask: {
      prompt:
        "Explore queue buildup and worker scaling in the Real-Time Chat or Notification case.",
      href: "/cases/notification-delivery",
      ctaLabel: "Open Notification Lab",
    },
    experiment: {
      title: "Worker Pool Drain Rate",
      description:
        "Increase Worker replicas to drain the queue faster than incoming jobs arrive.",
      controlLabel: "Worker Replicas",
      controlType: "replicas",
      targetNodeId: "worker-1",
      min: 1,
      max: 6,
      step: 1,
      unit: "workers",
      workload: { incomingRps: 5000, readWriteRatio: 0.1 },
      nodes: [
        {
          id: "client-1",
          type: "client",
          label: "Producers",
          position: { x: 30, y: 120 },
          properties: { replicas: 1, capacityRpsPerReplica: 30000, baseLatencyMs: 0 },
        },
        {
          id: "api-1",
          type: "api_server",
          label: "Ingest API",
          position: { x: 230, y: 120 },
          properties: { replicas: 2, capacityRpsPerReplica: 4000, baseLatencyMs: 6 },
        },
        {
          id: "mq-1",
          type: "message_queue",
          label: "Job Queue",
          position: { x: 440, y: 120 },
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
          label: "Workers",
          position: { x: 660, y: 120 },
          properties: { replicas: 1, capacityRpsPerReplica: 1800, baseLatencyMs: 14 },
        },
      ],
      edges: [
        { id: "e1", source: "client-1", target: "api-1" },
        { id: "e2", source: "api-1", target: "mq-1" },
        { id: "e3", source: "mq-1", target: "worker-1" },
      ],
    },
    quiz: makeQ(
      "When does a message queue's depth grow continuously?",
      [
        "When enqueue rate exceeds the workers' drain rate",
        "When workers are idle",
        "When cache hit ratio is 99%",
      ],
      0,
      "Queue depth increases whenever arrival rate > consumer drain rate.",
      "Idle workers or high cache hit ratios do not cause queue backlogs."
    ),
    quizzes: [
      makeQ(
        "When does a message queue's depth grow continuously?",
        [
          "When enqueue rate exceeds the workers' drain rate",
          "When workers are idle",
          "When cache hit ratio is 99%",
        ],
        0,
        "Queue depth increases whenever arrival rate > consumer drain rate.",
        "Idle workers or high cache hit ratios do not cause queue backlogs."
      ),
      makeQ(
        "What is the purpose of a Dead-Letter Queue (DLQ)?",
        [
          "To isolate poison-pill messages that fail after max retries so healthy jobs keep moving",
          "To speed up DNS resolution",
          "To replace the primary database",
        ],
        0,
        "DLQs prevent unprocessable messages from blocking worker queues in an infinite retry loop.",
        "DLQs handle failed async jobs, not DNS or primary SQL storage."
      ),
      makeQ(
        "Why can aggressive immediate retries make a downstream provider outage worse?",
        [
          "Retry amplification multiplies traffic against an already overloaded provider",
          "Retries delete the message queue",
          "Retries reduce CPU usage to 0%",
        ],
        0,
        "Exponential backoff + jitter and bounded retry limits prevent retry storms.",
        "Retries add extra load rather than reducing CPU usage."
      ),
      makeQ(
        "How does rate limiting on a Worker pool protect a third-party email/SMS API?",
        [
          "It caps outbound dispatch RPS while letting the queue buffer excess jobs safely",
          "It drops all user requests at the browser",
          "It disables TLS encryption",
        ],
        0,
        "Rate limiting + queueing smooths bursts into a steady, compliant downstream rate.",
        "The goal is controlled pacing via queueing, not dropping requests or disabling security."
      ),
      makeQ(
        "Why must background workers often be idempotent?",
        [
          "At-least-once delivery means a job could be processed twice after a crash",
          "Idempotent workers never use databases",
          "Queues only deliver messages once per day",
        ],
        0,
        "Idempotency keys prevent duplicate charges or duplicate notifications on retries.",
        "Workers frequently write to databases; idempotency handles duplicate delivery."
      ),
    ],
  },
  {
    slug: "cdn-and-object-storage",
    orderIndex: 8,
    title: "CDN and Object Storage",
    category: "Content Delivery",
    difficulty: "Intermediate",
    estimatedMinutes: 12,
    summary:
      "Serve static assets, images, and video segments from edge CDNs backed by Object Storage.",
    explanation:
      "Object storage (like S3) stores large immutable blobs durably, while a Content Delivery Network (CDN) caches those blobs at edge locations near users—cutting origin traffic and round-trip latency.",
    realWorldExample:
      "Video platforms serve 90%+ of HLS video chunks from edge CDN PoPs without touching origin servers.",
    buildingTask: {
      prompt:
        "Experiment with CDN hit ratios in the Video Streaming Platform case study.",
      href: "/cases/video-streaming",
      ctaLabel: "Open Video Streaming Lab",
    },
    experiment: {
      title: "CDN Edge Offload",
      description:
        "Adjust CDN cache hit ratio to protect Origin Server and Object Storage.",
      controlLabel: "CDN Hit Ratio",
      controlType: "cacheHitRatio",
      targetNodeId: "cdn-1",
      min: 0,
      max: 95,
      step: 5,
      unit: "%",
      workload: { incomingRps: 7000, readWriteRatio: 0.98 },
      nodes: [
        {
          id: "client-1",
          type: "client",
          label: "Viewers",
          position: { x: 30, y: 120 },
          properties: { replicas: 1, capacityRpsPerReplica: 30000, baseLatencyMs: 0 },
        },
        {
          id: "cdn-1",
          type: "cdn",
          label: "Edge CDN",
          position: { x: 240, y: 120 },
          properties: {
            replicas: 2,
            capacityRpsPerReplica: 20000,
            baseLatencyMs: 3,
            cacheHitRatio: 0.2,
          },
        },
        {
          id: "api-1",
          type: "api_server",
          label: "Origin Server",
          position: { x: 460, y: 120 },
          properties: { replicas: 1, capacityRpsPerReplica: 2500, baseLatencyMs: 16 },
        },
        {
          id: "s3-1",
          type: "object_storage",
          label: "Object Storage",
          position: { x: 680, y: 120 },
          properties: { replicas: 1, capacityRpsPerReplica: 3000, baseLatencyMs: 28 },
        },
      ],
      edges: [
        { id: "e1", source: "client-1", target: "cdn-1" },
        { id: "e2", source: "cdn-1", target: "api-1" },
        { id: "e3", source: "api-1", target: "s3-1" },
      ],
    },
    quiz: makeQ(
      "Why shouldn't an origin API server serve 100% of video chunks directly?",
      [
        "Origin servers lack the bandwidth and edge proximity of a CDN, causing high latency and saturation",
        "Object storage cannot store video files",
        "Browsers block HTTP responses from API servers",
      ],
      0,
      "CDNs absorb repetitive media reads at the edge, preventing origin saturation.",
      "Object storage excels at video blobs, and browsers handle HTTP from any server."
    ),
    quizzes: [
      makeQ(
        "Why shouldn't an origin API server serve 100% of video chunks directly?",
        [
          "Origin servers lack the bandwidth and edge proximity of a CDN, causing high latency and saturation",
          "Object storage cannot store video files",
          "Browsers block HTTP responses from API servers",
        ],
        0,
        "CDNs absorb repetitive media reads at the edge, preventing origin saturation.",
        "Object storage excels at video blobs, and browsers handle HTTP from any server."
      ),
      makeQ(
        "Why should large user-uploaded images and videos be stored in Object Storage rather than PostgreSQL BLOBs?",
        [
          "Object storage is cheaper, scales horizontally for large files, and integrates directly with CDNs",
          "PostgreSQL cannot store binary data",
          "Object storage executes SQL joins faster",
        ],
        0,
        "Keep metadata in SQL and heavy immutable media blobs in Object Storage.",
        "SQL databases can store bytea, but doing so bloats backups and memory caches."
      ),
      makeQ(
        "At 8,000 video RPS with a 90% CDN hit ratio, how much traffic hits the Origin Server?",
        ["800 RPS", "7,200 RPS", "8,000 RPS"],
        0,
        "Only 10% cache misses (800 RPS) traverse to the Origin and Object Storage.",
        "90% of 8,000 (7,200 RPS) is served directly by the CDN edge."
      ),
      makeQ(
        "How do you safely cache immutable static assets (like JS bundles or video segments) for 1 year?",
        [
          "Use content-hashed filenames/URLs with long Cache-Control max-age headers",
          "Restart the database every hour",
          "Disable browser caching",
        ],
        0,
        "Content-hashed URLs never go stale because new versions get new URLs.",
        "Restarting DBs or disabling cache defeats edge performance."
      ),
      makeQ(
        "What happens if a CDN edge PoP has a cold cache right after a new viral video drops?",
        [
          "Initial requests miss to origin, so origin capacity + request coalescing matter",
          "The video is permanently deleted",
          "Users are redirected to a message queue",
        ],
        0,
        "Origin servers still need enough headroom to handle cold-cache fills cleanly.",
        "Cold cache misses hit origin servers, not message queues."
      ),
    ],
  },
  {
    slug: "bottlenecks-and-system-failures",
    orderIndex: 9,
    title: "Bottlenecks & System Failures",
    category: "Reliability",
    difficulty: "Advanced",
    estimatedMinutes: 14,
    summary:
      "Identify single points of failure, cascading overload, and retry storms before they hit production.",
    explanation:
      "Every architecture has a weakest link—the component with the highest utilization. When a cache fails (cache stampede) or a single-replica node crashes, traffic cascades onto downstream databases.",
    realWorldExample:
      "A cold Redis cluster during peak traffic sends 10x normal QPS to PostgreSQL, exhausting connection pools.",
    buildingTask: {
      prompt:
        "Inject a Cache Stampede or Flash Sale spike in the E-Commerce case study.",
      href: "/cases/e-commerce-platform",
      ctaLabel: "Test Failure Resilience",
    },
    experiment: {
      title: "Finding the Bottleneck Under Load",
      description:
        "Push incoming RPS up to observe which component saturates first.",
      controlLabel: "Incoming Traffic",
      controlType: "incomingRps",
      targetNodeId: "client-1",
      min: 1000,
      max: 10000,
      step: 1000,
      unit: "RPS",
      workload: { incomingRps: 2000, readWriteRatio: 0.85 },
      nodes: [
        {
          id: "client-1",
          type: "client",
          label: "Users",
          position: { x: 30, y: 120 },
          properties: { replicas: 1, capacityRpsPerReplica: 30000, baseLatencyMs: 0 },
        },
        {
          id: "lb-1",
          type: "load_balancer",
          label: "LB",
          position: { x: 220, y: 120 },
          properties: { replicas: 1, capacityRpsPerReplica: 20000, baseLatencyMs: 2 },
        },
        {
          id: "api-1",
          type: "api_server",
          label: "API (x2)",
          position: { x: 420, y: 120 },
          properties: { replicas: 2, capacityRpsPerReplica: 3500, baseLatencyMs: 8 },
        },
        {
          id: "db-1",
          type: "database",
          label: "Unindexed DB",
          position: { x: 630, y: 120 },
          properties: {
            replicas: 1,
            capacityRpsPerReplica: 2500,
            baseLatencyMs: 20,
            dbIndexEnabled: false,
          },
        },
      ],
      edges: [
        { id: "e1", source: "client-1", target: "lb-1" },
        { id: "e2", source: "lb-1", target: "api-1" },
        { id: "e3", source: "api-1", target: "db-1" },
      ],
    },
    quiz: makeQ(
      "What is a 'cache stampede'?",
      [
        "When cache misses or a cache outage sends a sudden flood of queries directly to the database",
        "When a load balancer has too many healthy servers",
        "When a message queue is empty",
      ],
      0,
      "If the cache fails or keys expire simultaneously, the database absorbs the full uncached read load.",
      "Healthy servers or empty queues do not cause stampedes."
    ),
    quizzes: [
      makeQ(
        "What is a 'cache stampede'?",
        [
          "When cache misses or a cache outage sends a sudden flood of queries directly to the database",
          "When a load balancer has too many healthy servers",
          "When a message queue is empty",
        ],
        0,
        "If the cache fails or keys expire simultaneously, the database absorbs the full uncached read load.",
        "Healthy servers or empty queues do not cause stampedes."
      ),
      makeQ(
        "If your API tier has capacity 18,000 RPS and your DB has capacity 2,500 RPS (no cache), scaling API to 10 replicas will:",
        [
          "Make the database bottleneck worse because more APIs push queries faster into the saturated DB",
          "Double database capacity automatically",
          "Eliminate all latency",
        ],
        0,
        "Scaling an upstream tier without fixing the downstream bottleneck increases downstream pressure.",
        "Adding API replicas does not increase database CPU or IOPS."
      ),
      makeQ(
        "What is 'backpressure' in distributed systems?",
        [
          "Signaling upstream producers to slow down or buffer when downstream consumers are saturated",
          "Deleting all databases during high load",
          "Turning off HTTPS",
        ],
        0,
        "Backpressure (queues, 429 rate limits, bounded pools) prevents unbounded memory growth and crashes.",
        "Backpressure is a controlled flow-control mechanism, not data deletion."
      ),
      makeQ(
        "Why do timeouts and circuit breakers improve fault tolerance?",
        [
          "They fail fast instead of tying up all API threads waiting on a hung dependency",
          "They increase database disk size",
          "They remove the need for load balancers",
        ],
        0,
        "Circuit breakers isolate failing dependencies and preserve healthy endpoints.",
        "Timeouts and circuit breakers protect thread/connection pools, not disk size."
      ),
      makeQ(
        "Which component is a Single Point of Failure (SPOF) in: Client -> LB (x2) -> API (x1) -> DB (Primary + Standby)?",
        ["API (x1)", "LB (x2)", "DB (Primary + Standby)"],
        0,
        "API (x1) has only one instance; if it crashes, the entire service is unreachable.",
        "LB (x2) and DB (Primary + Standby) both have redundancy."
      ),
    ],
  },
  {
    slug: "scaling-a-complete-application",
    orderIndex: 10,
    title: "Scaling a Complete Application",
    category: "Architecture",
    difficulty: "Advanced",
    estimatedMinutes: 16,
    summary:
      "Combine load balancing, caching, read replicas, and async queues into a resilient production system.",
    explanation:
      "Real systems combine patterns: Load Balancers + stateless APIs handle traffic ingress; Caches/CDNs absorb hot reads; Read Replicas scale SQL reads; and Message Queues + Workers isolate slow writes.",
    realWorldExample:
      "Modern high-scale web apps pair edge caching with stateless APIs, Redis, primary+replica Postgres, and background job queues.",
    buildingTask: {
      prompt:
        "Complete the Build a URL Shortener challenge from an empty canvas to pass 10,000 RPS.",
      href: "/challenges/build-url-shortener",
      ctaLabel: "Start Capstone Challenge",
    },
    experiment: {
      title: "Full-Stack Scaling Check",
      description:
        "Scale API replicas on a complete topology to sustain 12,000 RPS.",
      controlLabel: "API Replicas",
      controlType: "replicas",
      targetNodeId: "api-1",
      min: 1,
      max: 6,
      step: 1,
      unit: "replicas",
      workload: { incomingRps: 12000, readWriteRatio: 0.9 },
      nodes: [
        {
          id: "client-1",
          type: "client",
          label: "Users",
          position: { x: 20, y: 120 },
          properties: { replicas: 1, capacityRpsPerReplica: 50000, baseLatencyMs: 0 },
        },
        {
          id: "lb-1",
          type: "load_balancer",
          label: "Edge LB",
          position: { x: 210, y: 120 },
          properties: { replicas: 2, capacityRpsPerReplica: 25000, baseLatencyMs: 2 },
        },
        {
          id: "api-1",
          type: "api_server",
          label: "API Cluster",
          position: { x: 410, y: 120 },
          properties: { replicas: 2, capacityRpsPerReplica: 4500, baseLatencyMs: 6 },
        },
        {
          id: "cache-1",
          type: "cache",
          label: "Redis",
          position: { x: 640, y: 40 },
          properties: {
            replicas: 2,
            capacityRpsPerReplica: 25000,
            baseLatencyMs: 1.5,
            cacheHitRatio: 0.9,
          },
        },
        {
          id: "db-1",
          type: "database",
          label: "Primary DB",
          position: { x: 640, y: 200 },
          properties: {
            replicas: 1,
            capacityRpsPerReplica: 3000,
            baseLatencyMs: 15,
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
    quiz: makeQ(
      "In what order should you typically address a read-heavy database bottleneck?",
      [
        "Add caching & indexes first, then read replicas if needed",
        "Delete the load balancer",
        "Reduce API server replicas to 1",
      ],
      0,
      "Caching and indexing eliminate redundant work before you pay the operational cost of extra DB replicas.",
      "Removing load balancers or API replicas hurts availability and does not fix DB saturation."
    ),
    quizzes: [
      makeQ(
        "In what order should you typically address a read-heavy database bottleneck?",
        [
          "Add caching & indexes first, then read replicas if needed",
          "Delete the load balancer",
          "Reduce API server replicas to 1",
        ],
        0,
        "Caching and indexing eliminate redundant work before you pay the operational cost of extra DB replicas.",
        "Removing load balancers or API replicas hurts availability and does not fix DB saturation."
      ),
      makeQ(
        "Which combination best handles a 3x flash-sale spike with 80% catalog reads and 20% checkout writes?",
        [
          "Cache + Read Replicas for catalog reads, plus Message Queue + Workers for checkout writes",
          "A single unindexed database with 1 API server",
          "Storing checkout orders in browser localStorage",
        ],
        0,
        "Separating read caching from async write buffering protects the primary database under spikes.",
        "Unindexed single-node architectures saturate immediately, and localStorage cannot persist orders."
      ),
      makeQ(
        "For a video streaming platform serving 10,000 RPS of immutable video chunks, what is the single highest-impact optimization?",
        [
          "Placing an Edge CDN in front of Origin & Object Storage",
          "Removing all indexes from the metadata DB",
          "Running 1 Origin API server without caching",
        ],
        0,
        "CDNs absorb 85–95% of repetitive media reads close to users.",
        "Without a CDN, origin bandwidth and object storage egress saturate rapidly."
      ),
      makeQ(
        "In a social media news feed, why do many platforms use a hybrid of fan-out-on-write and fan-out-on-read?",
        [
          "Precomputing feeds is fast for normal users, while fan-out-on-read avoids updating millions of caches for celebrities",
          "Because Redis cannot store lists",
          "To force every user to wait 5 seconds",
        ],
        0,
        "Hybrid fan-out balances write amplification for celebrities with sub-50ms reads for normal users.",
        "Redis handles lists/sorted sets well; hybrid fan-out is an algorithmic scaling trade-off."
      ),
      makeQ(
        "Before scaling a system, what should you always measure first?",
        [
          "Per-component utilization, throughput, latency (avg & p95), and error rates to find the true bottleneck",
          "Only the color of the dashboard",
          "The number of CSS files",
        ],
        0,
        "Optimizing a non-bottleneck component wastes money without improving end-to-end throughput.",
        "Observability and bottleneck identification must guide every scaling decision."
      ),
    ],
  },
];

export const FINAL_ASSESSMENT_QUESTIONS: QuizQuestion[] = [
  makeQ(
    "A URL Shortener handles 10,000 RPS (99% redirects). Its API cluster is at 40% CPU, but the database is at 100% CPU. What is the best first change?",
    [
      "Add an in-memory Cache (Redis) with high hit ratio and verify DB indexing on short_code",
      "Double the number of Load Balancers",
      "Scale API servers from 4 to 12 replicas",
    ],
    0,
    "Caching and indexing directly cut database QPS; scaling already-healthy APIs would push more load onto the saturated DB.",
    "Load balancers and extra API replicas do not reduce database query volume."
  ),
  makeQ(
    "During a flash sale, checkout requests time out because order writes lock database rows. How should you redesign checkout?",
    [
      "Accept orders into a durable Message Queue and process inventory commits via Worker replicas",
      "Disable all database indexes",
      "Route writes to a CDN edge cache",
    ],
    0,
    "Async queue buffering decouples user checkout latency from DB write contention.",
    "CDNs only cache reads, and disabling indexes slows down lookups."
  ),
  makeQ(
    "A Notification System processes 6,000 jobs/sec, and the downstream SMS provider starts failing 20% of requests with retries enabled. What happens if worker capacity was sized for exactly 6,000/sec?",
    [
      "Retries amplify total load above 6,000/sec, causing queue depth to grow until workers scale or rate limits adjust",
      "Queue depth drops to 0",
      "Provider failures vanish automatically",
    ],
    0,
    "Retry traffic adds to fresh arrivals; capacity planning must include retry overhead + DLQs.",
    "Failed retries re-enter the queue and increase total work rather than decreasing it."
  ),
  makeQ(
    "Why is estimated p95 latency more useful than average latency for capacity planning?",
    [
      "Average latency hides queueing tail spikes experienced by the slowest 5% of requests",
      "Average latency is always higher than p95",
      "p95 ignores network hops",
    ],
    0,
    "As utilization nears 85–95%, p95 spikes sharply before averages look alarming.",
    "p95 is always >= median/typical latency and includes all path hops."
  ),
  makeQ(
    "Which architecture pattern best shields Object Storage from 8,000 RPS of video segment reads?",
    [
      "Edge CDN Cache with >= 85% hit ratio in front of Origin & Object Storage",
      "Writing every video chunk into PostgreSQL",
      "Removing the Load Balancer",
    ],
    0,
    "CDNs serve immutable video segments from edge PoPs, cutting origin egress by ~10x.",
    "Relational databases are poorly suited for high-throughput video chunk streaming."
  ),
  makeQ(
    "You add 3 Read Replicas to PostgreSQL, and immediately users complain they don't see comments they just posted. What is the cause?",
    [
      "Asynchronous replication lag between Primary DB and Read Replicas",
      "The CDN deleted the comments",
      "HTTP 301 redirects are disabled",
    ],
    0,
    "Async replicas lag behind the primary by milliseconds (or more under load); use read-your-writes routing for recent posters.",
    "CDNs and HTTP 301s do not cause SQL replica staleness."
  ),
  makeQ(
    "What happens when you store user login sessions in local memory on 1 of 4 load-balanced API servers?",
    [
      "Users get randomly logged out whenever the Load Balancer routes them to the other 3 replicas",
      "Database indexing becomes 10x faster",
      "The Load Balancer becomes a message queue",
    ],
    0,
    "Stateless API servers require externalized session state (Redis) or stateless tokens (JWT).",
    "Local API memory is never shared across separate server processes."
  ),
  makeQ(
    "What is the primary role of a Dead-Letter Queue (DLQ) in a worker pipeline?",
    [
      "Capture jobs that repeatedly fail after max retries so they don't block healthy messages",
      "Cache HTML pages at the edge",
      "Replace the primary database",
    ],
    0,
    "DLQs isolate poison-pill jobs for inspection/replay without stalling the main queue.",
    "DLQs are for failed async jobs, not edge caching or primary storage."
  ),
  makeQ(
    "In a Real-Time Chat system, queue depth is climbing by 1,200 messages every second. What must you change to make it recover?",
    [
      "Increase Worker replicas (consumer drain rate) until drain rate > incoming message rate",
      "Shrink maxQueueDepth to 100",
      "Remove the Load Balancer",
    ],
    0,
    "Only increasing consumer drain rate above arrival rate drains an accumulated queue backlog.",
    "Shrinking maxQueueDepth only causes more dropped messages without draining faster."
  ),
  makeQ(
    "Why is horizontal scaling preferred over vertical scaling for stateless web APIs?",
    [
      "It removes single points of failure and scales beyond a single machine's hardware ceiling",
      "It requires zero load balancing",
      "It eliminates the need for databases",
    ],
    0,
    "Multiple replicas behind a load balancer provide both higher capacity and N-1 fault tolerance.",
    "Horizontal scaling relies on load balancing and still requires durable databases."
  ),
];

export function getLearningModuleBySlug(slug: string): LearningModule | undefined {
  return LEARNING_MODULES.find((m) => m.slug === slug);
}
