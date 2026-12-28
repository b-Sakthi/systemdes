import type { SystemDesignCase } from "./types";

export const SYSTEM_DESIGN_CASES: SystemDesignCase[] = [
  // =========================================================================
  // CASE 1: URL SHORTENER (Reference Case)
  // =========================================================================
  {
    slug: "url-shortener",
    title: "URL Shortener",
    shortDescription:
      "Handle millions of short URL redirects with low latency using caching, database indexing, and horizontal API scaling.",
    difficulty: "Beginner",
    concepts: [
      "Load Balancing",
      "Cache Hit Ratios",
      "Database Indexing",
      "Read-Heavy Workloads",
      "Horizontal API Scaling",
    ],
    problemStatement:
      "Design a URL shortening and redirect service (like bit.ly) that serves 10,000+ redirect requests per second with sub-50ms latency while absorbing viral link spikes.",
    realWorldRequirements: [
      "100:1 read-to-write ratio (99% redirects, 1% new short URL creation)",
      "Viral links cause skewed hot-key traffic on the database",
      "Redirect latency directly impacts user-perceived page load time",
    ],
    functionalRequirements: [
      "POST /shorten generates a unique short code for a long URL",
      "GET /:code resolves the short code and returns HTTP 301/302 redirect",
      "Persist mappings durably in a relational database",
    ],
    nonFunctionalRequirements: [
      "Sustain 10,000+ RPS at < 50ms p95 redirect latency",
      "Zero single points of failure in the API tier",
      "Keep database utilization below 70% via cache-aside",
    ],
    defaultWorkload: {
      incomingRps: 10000,
      readWriteRatio: 0.99,
      spikeMultiplier: 2.0,
    },
    baselineArchitecture: {
      label: "Baseline (Unindexed DB, No Cache Hit, 1 API Replica)",
      nodes: [
        {
          id: "client-1",
          type: "client",
          label: "Global Users",
          position: { x: 40, y: 150 },
          properties: { replicas: 1, capacityRpsPerReplica: 50000, baseLatencyMs: 0 },
        },
        {
          id: "lb-1",
          type: "load_balancer",
          label: "Load Balancer",
          position: { x: 250, y: 150 },
          properties: { replicas: 1, capacityRpsPerReplica: 25000, baseLatencyMs: 2 },
        },
        {
          id: "api-1",
          type: "api_server",
          label: "Redirect API",
          position: { x: 470, y: 150 },
          properties: { replicas: 1, capacityRpsPerReplica: 4500, baseLatencyMs: 8 },
        },
        {
          id: "cache-1",
          type: "cache",
          label: "Redis Cache",
          position: { x: 700, y: 50 },
          properties: {
            replicas: 1,
            capacityRpsPerReplica: 30000,
            baseLatencyMs: 1.5,
            cacheHitRatio: 0,
          },
        },
        {
          id: "db-1",
          type: "database",
          label: "URL Database",
          position: { x: 700, y: 240 },
          properties: {
            replicas: 1,
            capacityRpsPerReplica: 2200,
            baseLatencyMs: 22,
            dbIndexEnabled: false,
            readReplicaCount: 0,
          },
        },
      ],
      edges: [
        { id: "e1", source: "client-1", target: "lb-1" },
        { id: "e2", source: "lb-1", target: "api-1" },
        { id: "e3", source: "api-1", target: "cache-1", label: "Lookup" },
        { id: "e4", source: "api-1", target: "db-1", label: "Miss / Write" },
      ],
    },
    optimizedArchitecture: {
      label: "Optimized (4 API Replicas, 92% Cache Hit, Indexed DB + Read Replica)",
      nodes: [
        {
          id: "client-1",
          type: "client",
          label: "Global Users",
          position: { x: 40, y: 150 },
          properties: { replicas: 1, capacityRpsPerReplica: 50000, baseLatencyMs: 0 },
        },
        {
          id: "lb-1",
          type: "load_balancer",
          label: "Load Balancer",
          position: { x: 250, y: 150 },
          properties: { replicas: 2, capacityRpsPerReplica: 30000, baseLatencyMs: 1.5 },
        },
        {
          id: "api-1",
          type: "api_server",
          label: "Redirect API",
          position: { x: 470, y: 150 },
          properties: { replicas: 4, capacityRpsPerReplica: 4500, baseLatencyMs: 6 },
        },
        {
          id: "cache-1",
          type: "cache",
          label: "Redis Cache",
          position: { x: 700, y: 50 },
          properties: {
            replicas: 2,
            capacityRpsPerReplica: 30000,
            baseLatencyMs: 1.2,
            cacheHitRatio: 0.92,
          },
        },
        {
          id: "db-1",
          type: "database",
          label: "URL Database",
          position: { x: 700, y: 240 },
          properties: {
            replicas: 1,
            capacityRpsPerReplica: 2500,
            baseLatencyMs: 18,
            dbIndexEnabled: true,
            readReplicaCount: 1,
          },
        },
      ],
      edges: [
        { id: "e1", source: "client-1", target: "lb-1" },
        { id: "e2", source: "lb-1", target: "api-1" },
        { id: "e3", source: "api-1", target: "cache-1", label: "Cache-Aside" },
        { id: "e4", source: "api-1", target: "db-1", label: "Miss (8%) + Writes" },
      ],
    },
    failureScenarios: [
      {
        id: "cache-outage",
        label: "Cache Stampede / Redis Down",
        description: "Disables cache so 100% of redirect reads fall through to the database.",
        injection: { failedNodeIds: ["cache-1"], cacheDisabled: true },
      },
      {
        id: "viral-spike",
        label: "2x Viral Link Spike",
        description: "Doubles incoming redirect traffic to 20,000 RPS.",
        injection: { failedNodeIds: [], spikeActive: true },
      },
    ],
    optimizationTips: [
      "Increase Redis cache hit ratio above 85% to cut database QPS by nearly 10x.",
      "Scale Redirect API to 3+ replicas behind the Load Balancer to eliminate API saturation.",
      "Enable B-Tree indexing on short_code to double lookup throughput and halve query latency.",
    ],
    keyLessons: [
      "Read-heavy systems benefit exponentially from high cache hit ratios: 90% hit ratio reduces DB load by 10x.",
      "Stateless API tiers scale linearly with replicas as long as the Load Balancer distributes traffic.",
      "Database indexes turn O(N) table scans into O(log N) lookups, directly lowering tail latency.",
    ],
  },

  // =========================================================================
  // CASE 2: REAL-TIME CHAT APPLICATION
  // =========================================================================
  {
    slug: "real-time-chat",
    title: "Real-Time Chat Application",
    shortDescription:
      "Support thousands of concurrent users exchanging messages with WebSockets, message queues, and backpressure.",
    difficulty: "Intermediate",
    concepts: [
      "WebSockets",
      "Message Queues",
      "Connection Management",
      "Horizontal Scaling",
      "Backpressure",
    ],
    problemStatement:
      "Design a real-time chat backend supporting thousands of concurrent WebSocket connections where bursts of group messages must be buffered and delivered reliably.",
    realWorldRequirements: [
      "Bursty fan-out traffic in active channels",
      "Slow message persistence or downstream delivery causes queue buildup",
      "System must recover gracefully after a processing delay without crashing",
    ],
    functionalRequirements: [
      "Maintain persistent WebSocket connections on Gateway/API nodes",
      "Enqueue outbound messages into a message broker",
      "Persist chat history asynchronously via worker consumers",
    ],
    nonFunctionalRequirements: [
      "Handle 4,000+ concurrent messages/sec with < 100ms delivery latency",
      "Prevent queue overflow during transient consumer slowdowns",
      "Scale gateway and worker replicas independently",
    ],
    defaultWorkload: {
      incomingRps: 4000,
      readWriteRatio: 0.3,
      spikeMultiplier: 2.2,
      processingDelayMs: 25,
    },
    baselineArchitecture: {
      label: "Baseline (1 Gateway, Small Queue, Slow Single Worker)",
      nodes: [
        {
          id: "client-1",
          type: "client",
          label: "Chat Clients",
          position: { x: 30, y: 150 },
          properties: { replicas: 1, capacityRpsPerReplica: 30000, baseLatencyMs: 0 },
        },
        {
          id: "lb-1",
          type: "load_balancer",
          label: "WS Load Balancer",
          position: { x: 210, y: 150 },
          properties: { replicas: 1, capacityRpsPerReplica: 15000, baseLatencyMs: 2 },
        },
        {
          id: "api-1",
          type: "api_server",
          label: "WebSocket Gateway",
          position: { x: 400, y: 150 },
          properties: { replicas: 1, capacityRpsPerReplica: 3200, baseLatencyMs: 10 },
        },
        {
          id: "mq-1",
          type: "message_queue",
          label: "Message Broker",
          position: { x: 600, y: 150 },
          properties: {
            replicas: 1,
            capacityRpsPerReplica: 8000,
            baseLatencyMs: 4,
            maxQueueDepth: 2500,
          },
        },
        {
          id: "worker-1",
          type: "worker",
          label: "Delivery Workers",
          position: { x: 800, y: 80 },
          properties: { replicas: 1, capacityRpsPerReplica: 2200, baseLatencyMs: 14 },
        },
        {
          id: "db-1",
          type: "database",
          label: "Message Store",
          position: { x: 800, y: 240 },
          properties: {
            replicas: 1,
            capacityRpsPerReplica: 5000,
            baseLatencyMs: 12,
            dbIndexEnabled: true,
          },
        },
      ],
      edges: [
        { id: "e1", source: "client-1", target: "lb-1" },
        { id: "e2", source: "lb-1", target: "api-1" },
        { id: "e3", source: "api-1", target: "mq-1", label: "Publish" },
        { id: "e4", source: "mq-1", target: "worker-1", label: "Consume" },
        { id: "e5", source: "worker-1", target: "db-1", label: "Persist" },
      ],
    },
    optimizedArchitecture: {
      label: "Optimized (3 WS Gateways, Buffered Queue, 3 Workers)",
      nodes: [
        {
          id: "client-1",
          type: "client",
          label: "Chat Clients",
          position: { x: 30, y: 150 },
          properties: { replicas: 1, capacityRpsPerReplica: 30000, baseLatencyMs: 0 },
        },
        {
          id: "lb-1",
          type: "load_balancer",
          label: "WS Load Balancer",
          position: { x: 210, y: 150 },
          properties: { replicas: 2, capacityRpsPerReplica: 15000, baseLatencyMs: 2 },
        },
        {
          id: "api-1",
          type: "api_server",
          label: "WebSocket Gateway",
          position: { x: 400, y: 150 },
          properties: { replicas: 3, capacityRpsPerReplica: 3200, baseLatencyMs: 8 },
        },
        {
          id: "mq-1",
          type: "message_queue",
          label: "Message Broker",
          position: { x: 600, y: 150 },
          properties: {
            replicas: 1,
            capacityRpsPerReplica: 15000,
            baseLatencyMs: 3,
            maxQueueDepth: 10000,
          },
        },
        {
          id: "worker-1",
          type: "worker",
          label: "Delivery Workers",
          position: { x: 800, y: 80 },
          properties: { replicas: 3, capacityRpsPerReplica: 2500, baseLatencyMs: 10 },
        },
        {
          id: "db-1",
          type: "database",
          label: "Message Store",
          position: { x: 800, y: 240 },
          properties: {
            replicas: 1,
            capacityRpsPerReplica: 8000,
            baseLatencyMs: 10,
            dbIndexEnabled: true,
          },
        },
      ],
      edges: [
        { id: "e1", source: "client-1", target: "lb-1" },
        { id: "e2", source: "lb-1", target: "api-1" },
        { id: "e3", source: "api-1", target: "mq-1", label: "Publish" },
        { id: "e4", source: "mq-1", target: "worker-1", label: "Consume" },
        { id: "e5", source: "worker-1", target: "db-1", label: "Persist" },
      ],
    },
    failureScenarios: [
      {
        id: "processing-delay",
        label: "Consumer Processing Delay (+80ms)",
        description: "Simulates slow downstream delivery causing rapid queue depth growth.",
        injection: { failedNodeIds: [], addedLatencyMs: 80 },
      },
      {
        id: "burst-spike",
        label: "Group Chat Burst (2.2x)",
        description: "Sudden burst of concurrent messages testing queue backpressure.",
        injection: { failedNodeIds: [], spikeActive: true },
      },
    ],
    optimizationTips: [
      "Scale Delivery Workers so total drain capacity exceeds peak incoming message rate.",
      "Increase WebSocket Gateway replicas to handle concurrent connection fan-in.",
      "Size Message Broker maxQueueDepth to absorb short bursts without dropping messages.",
    ],
    keyLessons: [
      "When producer rate exceeds consumer drain rate, queue depth grows linearly until backpressure or drops occur.",
      "Scaling worker replicas increases drain rate and allows an overloaded queue to recover.",
      "Separating WebSocket gateways from persistence workers isolates connection handling from DB slowdowns.",
    ],
  },

  // =========================================================================
  // CASE 3: VIDEO STREAMING PLATFORM
  // =========================================================================
  {
    slug: "video-streaming",
    title: "Video Streaming Platform",
    shortDescription:
      "Deliver video segments to thousands of viewers without overloading origin servers or object storage.",
    difficulty: "Intermediate",
    concepts: [
      "CDN & Edge Caching",
      "Object Storage",
      "Read-Heavy Workloads",
      "Load Balancing",
      "Content Delivery",
    ],
    problemStatement:
      "Design a video-on-demand streaming delivery pipeline that serves 8,000+ segment requests/sec without saturating origin servers or object storage.",
    realWorldRequirements: [
      "95%+ of traffic consists of immutable video chunk reads (HLS/DASH segments)",
      "Origin servers have limited bandwidth compared to edge CDN caches",
      "Popular videos create massive hot-spot traffic",
    ],
    functionalRequirements: [
      "Route viewer segment requests through an Edge CDN Cache",
      "Fetch uncached segments from Origin API and Object Storage",
      "Serve high-throughput concurrent streams",
    ],
    nonFunctionalRequirements: [
      "Minimize origin server load and object storage egress",
      "Keep segment fetch latency low under heavy traffic",
      "Absorb 2x prime-time traffic spikes without dropped frames",
    ],
    defaultWorkload: {
      incomingRps: 8000,
      readWriteRatio: 0.98,
      spikeMultiplier: 2.0,
    },
    baselineArchitecture: {
      label: "Baseline (Low CDN Hit 20%, Single Origin)",
      nodes: [
        {
          id: "client-1",
          type: "client",
          label: "Video Viewers",
          position: { x: 40, y: 150 },
          properties: { replicas: 1, capacityRpsPerReplica: 50000, baseLatencyMs: 0 },
        },
        {
          id: "cache-1",
          type: "cache",
          label: "CDN Edge Cache",
          position: { x: 250, y: 150 },
          properties: {
            replicas: 1,
            capacityRpsPerReplica: 25000,
            baseLatencyMs: 4,
            cacheHitRatio: 0.2,
          },
        },
        {
          id: "lb-1",
          type: "load_balancer",
          label: "Origin LB",
          position: { x: 460, y: 150 },
          properties: { replicas: 1, capacityRpsPerReplica: 15000, baseLatencyMs: 2 },
        },
        {
          id: "api-1",
          type: "api_server",
          label: "Origin Server",
          position: { x: 660, y: 150 },
          properties: { replicas: 1, capacityRpsPerReplica: 3000, baseLatencyMs: 18 },
        },
        {
          id: "storage-1",
          type: "object_storage",
          label: "Object Storage (S3)",
          position: { x: 860, y: 150 },
          properties: { replicas: 1, capacityRpsPerReplica: 3500, baseLatencyMs: 32 },
        },
      ],
      edges: [
        { id: "e1", source: "client-1", target: "cache-1" },
        { id: "e2", source: "cache-1", target: "lb-1", label: "Cache Miss" },
        { id: "e3", source: "lb-1", target: "api-1" },
        { id: "e4", source: "api-1", target: "storage-1", label: "Fetch Chunk" },
      ],
    },
    optimizedArchitecture: {
      label: "Optimized (90% CDN Edge Hit, 3 Origin Replicas)",
      nodes: [
        {
          id: "client-1",
          type: "client",
          label: "Video Viewers",
          position: { x: 40, y: 150 },
          properties: { replicas: 1, capacityRpsPerReplica: 50000, baseLatencyMs: 0 },
        },
        {
          id: "cache-1",
          type: "cache",
          label: "CDN Edge Cache",
          position: { x: 250, y: 150 },
          properties: {
            replicas: 2,
            capacityRpsPerReplica: 25000,
            baseLatencyMs: 3,
            cacheHitRatio: 0.9,
          },
        },
        {
          id: "lb-1",
          type: "load_balancer",
          label: "Origin LB",
          position: { x: 460, y: 150 },
          properties: { replicas: 2, capacityRpsPerReplica: 15000, baseLatencyMs: 2 },
        },
        {
          id: "api-1",
          type: "api_server",
          label: "Origin Server",
          position: { x: 660, y: 150 },
          properties: { replicas: 3, capacityRpsPerReplica: 3000, baseLatencyMs: 14 },
        },
        {
          id: "storage-1",
          type: "object_storage",
          label: "Object Storage (S3)",
          position: { x: 860, y: 150 },
          properties: { replicas: 2, capacityRpsPerReplica: 3500, baseLatencyMs: 28 },
        },
      ],
      edges: [
        { id: "e1", source: "client-1", target: "cache-1" },
        { id: "e2", source: "cache-1", target: "lb-1", label: "10% Miss" },
        { id: "e3", source: "lb-1", target: "api-1" },
        { id: "e4", source: "api-1", target: "storage-1", label: "Fetch Chunk" },
      ],
    },
    failureScenarios: [
      {
        id: "cdn-bypass",
        label: "CDN Cache Bypass / Cold Cache",
        description: "Forces 100% of video segment requests to hit Origin & Object Storage.",
        injection: { failedNodeIds: [], cacheDisabled: true },
      },
      {
        id: "primetime-surge",
        label: "Prime-Time Traffic Surge (2x)",
        description: "Doubles viewer requests to 16,000 RPS.",
        injection: { failedNodeIds: [], spikeActive: true },
      },
    ],
    optimizationTips: [
      "Keep CDN Edge Cache hit ratio >= 85% to shield Origin Servers and Object Storage.",
      "Add Origin Server replicas behind the Load Balancer to handle cache-miss bursts.",
    ],
    keyLessons: [
      "Edge caching is mandatory for media delivery: serving immutable video chunks from CDN cuts origin load by an order of magnitude.",
      "Without a high cache hit ratio, origin servers and object storage saturate rapidly during traffic spikes.",
    ],
  },

  // =========================================================================
  // CASE 4: E-COMMERCE PLATFORM
  // =========================================================================
  {
    slug: "e-commerce-platform",
    title: "E-Commerce Platform",
    shortDescription:
      "Survive sudden flash-sale traffic spikes while keeping checkout and order processing reliable.",
    difficulty: "Advanced",
    concepts: [
      "API Scaling",
      "Database Capacity",
      "Message Queues",
      "Asynchronous Processing",
      "Backpressure",
    ],
    problemStatement:
      "Design an e-commerce platform that handles normal catalog browsing alongside sudden 3x flash-sale traffic spikes without saturating the transactional database.",
    realWorldRequirements: [
      "Mixed workload: 80% catalog browsing reads, 20% checkout/order writes",
      "Flash sales trigger sudden 3x traffic spikes",
      "Synchronous order writes can lock and saturate the database",
    ],
    functionalRequirements: [
      "Serve product catalog reads with low latency",
      "Accept checkout orders and process them reliably",
      "Decouple order fulfillment via an asynchronous message queue",
    ],
    nonFunctionalRequirements: [
      "Zero dropped checkout requests during flash-sale spikes",
      "Protect the transactional database from write saturation",
      "Maintain fast browsing latency even while orders queue up",
    ],
    defaultWorkload: {
      incomingRps: 3500,
      readWriteRatio: 0.8,
      spikeMultiplier: 3.0,
    },
    baselineArchitecture: {
      label: "Baseline (Synchronous DB Writes, 2 API Replicas)",
      nodes: [
        {
          id: "client-1",
          type: "client",
          label: "Shoppers",
          position: { x: 40, y: 150 },
          properties: { replicas: 1, capacityRpsPerReplica: 40000, baseLatencyMs: 0 },
        },
        {
          id: "lb-1",
          type: "load_balancer",
          label: "Edge LB",
          position: { x: 230, y: 150 },
          properties: { replicas: 1, capacityRpsPerReplica: 20000, baseLatencyMs: 2 },
        },
        {
          id: "api-1",
          type: "api_server",
          label: "Storefront API",
          position: { x: 440, y: 150 },
          properties: { replicas: 2, capacityRpsPerReplica: 3000, baseLatencyMs: 12 },
        },
        {
          id: "db-1",
          type: "database",
          label: "Commerce DB",
          position: { x: 680, y: 150 },
          properties: {
            replicas: 1,
            capacityRpsPerReplica: 3500,
            baseLatencyMs: 20,
            dbIndexEnabled: false,
            readReplicaCount: 0,
          },
        },
      ],
      edges: [
        { id: "e1", source: "client-1", target: "lb-1" },
        { id: "e2", source: "lb-1", target: "api-1" },
        { id: "e3", source: "api-1", target: "db-1", label: "All Reads + Writes" },
      ],
    },
    optimizedArchitecture: {
      label: "Optimized (4 API Replicas, Async Order Queue + Workers, Indexed DB)",
      nodes: [
        {
          id: "client-1",
          type: "client",
          label: "Shoppers",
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
          label: "Storefront API",
          position: { x: 400, y: 150 },
          properties: { replicas: 4, capacityRpsPerReplica: 3000, baseLatencyMs: 10 },
        },
        {
          id: "db-1",
          type: "database",
          label: "Commerce DB",
          position: { x: 630, y: 60 },
          properties: {
            replicas: 1,
            capacityRpsPerReplica: 3800,
            baseLatencyMs: 16,
            dbIndexEnabled: true,
            readReplicaCount: 1,
          },
        },
        {
          id: "mq-1",
          type: "message_queue",
          label: "Order Queue",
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
          label: "Order Workers",
          position: { x: 840, y: 240 },
          properties: { replicas: 3, capacityRpsPerReplica: 1200, baseLatencyMs: 15 },
        },
      ],
      edges: [
        { id: "e1", source: "client-1", target: "lb-1" },
        { id: "e2", source: "lb-1", target: "api-1" },
        { id: "e3", source: "api-1", target: "db-1", label: "Catalog Reads" },
        { id: "e4", source: "api-1", target: "mq-1", label: "Async Orders" },
        { id: "e5", source: "mq-1", target: "worker-1", label: "Process" },
        { id: "e6", source: "worker-1", target: "db-1", label: "Commit Order" },
      ],
    },
    failureScenarios: [
      {
        id: "flash-sale-spike",
        label: "Flash Sale 3x Spike",
        description: "Triples incoming traffic to 10,500 RPS to test DB saturation vs async queue.",
        injection: { failedNodeIds: [], spikeActive: true },
      },
      {
        id: "db-degraded",
        label: "Database Slowdown (+60ms)",
        description: "Simulates lock contention on the Commerce DB.",
        injection: { failedNodeIds: [], addedLatencyMs: 60 },
      },
    ],
    optimizationTips: [
      "Offload checkout writes to an async Order Queue so spikes buffer instead of crashing the DB.",
      "Enable DB indexing and read replicas for catalog browsing.",
      "Scale Storefront API replicas to handle 3x flash-sale RPS.",
    ],
    keyLessons: [
      "Synchronous writes during flash sales saturate databases and cause cascading timeouts.",
      "Asynchronous queues absorb bursty order traffic and let workers commit at a controlled pace.",
    ],
  },

  // =========================================================================
  // CASE 5: NOTIFICATION DELIVERY SYSTEM
  // =========================================================================
  {
    slug: "notification-delivery",
    title: "Notification Delivery System",
    shortDescription:
      "Send high-volume notifications reliably using worker pools, rate limiting, retries, and dead-letter handling.",
    difficulty: "Advanced",
    concepts: [
      "Message Queues",
      "Worker Replicas",
      "Retry Mechanisms",
      "Rate Limiting",
      "Dead-Letter Queues",
    ],
    problemStatement:
      "Design a notification pipeline (email, SMS, push) processing 6,000 jobs/sec while handling third-party provider failures, retries, and rate limits.",
    realWorldRequirements: [
      "Downstream notification providers can fail transiently or enforce rate limits",
      "Failed deliveries must be retried without causing an infinite retry storm",
      "Permanently failed jobs must be tracked in a Dead-Letter Queue (DLQ)",
    ],
    functionalRequirements: [
      "Accept notification dispatch requests via API into a durable queue",
      "Process jobs using horizontally scalable worker replicas",
      "Track successful deliveries, retries, and permanently failed jobs",
    ],
    nonFunctionalRequirements: [
      "Sustain 6,000 jobs/sec throughput with bounded queue depth",
      "Protect downstream providers with configurable rate limits",
      "Recover cleanly when provider failure rates spike",
    ],
    defaultWorkload: {
      incomingRps: 6000,
      readWriteRatio: 0.1,
      spikeMultiplier: 1.8,
      processingDelayMs: 20,
    },
    baselineArchitecture: {
      label: "Baseline (2 Workers, Tight Rate Limit, Small Queue)",
      nodes: [
        {
          id: "client-1",
          type: "client",
          label: "Event Producers",
          position: { x: 40, y: 150 },
          properties: { replicas: 1, capacityRpsPerReplica: 30000, baseLatencyMs: 0 },
        },
        {
          id: "api-1",
          type: "api_server",
          label: "Notification API",
          position: { x: 250, y: 150 },
          properties: { replicas: 2, capacityRpsPerReplica: 4000, baseLatencyMs: 8 },
        },
        {
          id: "mq-1",
          type: "message_queue",
          label: "Notification Queue",
          position: { x: 480, y: 150 },
          properties: {
            replicas: 1,
            capacityRpsPerReplica: 8000,
            baseLatencyMs: 4,
            maxQueueDepth: 3000,
          },
        },
        {
          id: "worker-1",
          type: "worker",
          label: "Sender Workers",
          position: { x: 720, y: 150 },
          properties: {
            replicas: 2,
            capacityRpsPerReplica: 2000,
            baseLatencyMs: 18,
            retryMaxAttempts: 2,
            rateLimitRps: 3800,
          },
        },
      ],
      edges: [
        { id: "e1", source: "client-1", target: "api-1" },
        { id: "e2", source: "api-1", target: "mq-1", label: "Enqueue" },
        { id: "e3", source: "mq-1", target: "worker-1", label: "Dispatch" },
      ],
    },
    optimizedArchitecture: {
      label: "Optimized (5 Workers, Buffered Queue, Tuned Rate Limit)",
      nodes: [
        {
          id: "client-1",
          type: "client",
          label: "Event Producers",
          position: { x: 40, y: 150 },
          properties: { replicas: 1, capacityRpsPerReplica: 30000, baseLatencyMs: 0 },
        },
        {
          id: "api-1",
          type: "api_server",
          label: "Notification API",
          position: { x: 250, y: 150 },
          properties: { replicas: 3, capacityRpsPerReplica: 4000, baseLatencyMs: 6 },
        },
        {
          id: "mq-1",
          type: "message_queue",
          label: "Notification Queue",
          position: { x: 480, y: 150 },
          properties: {
            replicas: 1,
            capacityRpsPerReplica: 15000,
            baseLatencyMs: 3,
            maxQueueDepth: 12000,
          },
        },
        {
          id: "worker-1",
          type: "worker",
          label: "Sender Workers",
          position: { x: 720, y: 150 },
          properties: {
            replicas: 5,
            capacityRpsPerReplica: 2000,
            baseLatencyMs: 14,
            retryMaxAttempts: 3,
            rateLimitRps: 9500,
          },
        },
      ],
      edges: [
        { id: "e1", source: "client-1", target: "api-1" },
        { id: "e2", source: "api-1", target: "mq-1", label: "Enqueue" },
        { id: "e3", source: "mq-1", target: "worker-1", label: "Dispatch" },
      ],
    },
    failureScenarios: [
      {
        id: "provider-degraded",
        label: "Provider 25% Failure + Retries",
        description: "Simulates 25% downstream provider failures, triggering retries and DLQ jobs.",
        injection: { failedNodeIds: [], providerFailureRate: 0.25 },
      },
      {
        id: "worker-crash",
        label: "Worker Pool Offline",
        description: "Takes Sender Workers offline so jobs accumulate in the queue.",
        injection: { failedNodeIds: ["worker-1"] },
      },
    ],
    optimizationTips: [
      "Provision enough worker replicas to absorb both primary jobs and retry amplification.",
      "Set rateLimitRps high enough for target throughput while protecting downstream providers.",
      "Use bounded retries (e.g. 3 attempts) so failing jobs move to a DLQ instead of looping forever.",
    ],
    keyLessons: [
      "Retries amplify queue load during provider outages—capacity planning must account for retry overhead.",
      "Rate limiting protects downstream providers, while queues buffer the resulting backpressure.",
      "Dead-letter queues isolate poison pills so healthy notifications keep flowing.",
    ],
  },
];

export function getCaseBySlug(slug: string): SystemDesignCase | undefined {
  return SYSTEM_DESIGN_CASES.find((c) => c.slug === slug);
}
