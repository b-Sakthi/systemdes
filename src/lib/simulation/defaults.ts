import type { ComponentProperties, ComponentType } from "./types";

export type ComponentCategory =
  | "Ingress"
  | "Compute & Async"
  | "Caching & Edge"
  | "Storage";

export interface PaletteItem {
  type: ComponentType;
  label: string;
  category: ComponentCategory;
  description: string;
  defaultProperties: ComponentProperties;
}

export const COMPONENT_PALETTE: PaletteItem[] = [
  {
    type: "client",
    label: "Client",
    category: "Ingress",
    description: "Traffic source generating HTTP/WebSocket requests",
    defaultProperties: {
      replicas: 1,
      capacityRpsPerReplica: 50000,
      baseLatencyMs: 0,
    },
  },
  {
    type: "load_balancer",
    label: "Load Balancer",
    category: "Ingress",
    description: "Distributes incoming traffic across healthy API replicas",
    defaultProperties: {
      replicas: 1,
      capacityRpsPerReplica: 25000,
      baseLatencyMs: 2,
    },
  },
  {
    type: "cdn",
    label: "CDN",
    category: "Caching & Edge",
    description: "Edge cache for static assets and video segments",
    defaultProperties: {
      replicas: 2,
      capacityRpsPerReplica: 30000,
      baseLatencyMs: 3,
      cacheHitRatio: 0.9,
    },
  },
  {
    type: "cache",
    label: "Cache",
    category: "Caching & Edge",
    description: "In-memory key-value cache (e.g. Redis) to offload DB reads",
    defaultProperties: {
      replicas: 1,
      capacityRpsPerReplica: 25000,
      baseLatencyMs: 1.5,
      cacheHitRatio: 0.85,
    },
  },
  {
    type: "api_server",
    label: "API Server",
    category: "Compute & Async",
    description: "Stateless request handler and business logic tier",
    defaultProperties: {
      replicas: 1,
      capacityRpsPerReplica: 4000,
      baseLatencyMs: 8,
    },
  },
  {
    type: "message_queue",
    label: "Message Queue",
    category: "Compute & Async",
    description: "Durable buffer for async jobs and traffic bursts",
    defaultProperties: {
      replicas: 1,
      capacityRpsPerReplica: 10000,
      baseLatencyMs: 3,
      maxQueueDepth: 5000,
    },
  },
  {
    type: "worker",
    label: "Worker",
    category: "Compute & Async",
    description: "Background consumer processing queued messages",
    defaultProperties: {
      replicas: 1,
      capacityRpsPerReplica: 2500,
      baseLatencyMs: 14,
      retryMaxAttempts: 2,
      rateLimitRps: 10000,
    },
  },
  {
    type: "database",
    label: "Database",
    category: "Storage",
    description: "Primary relational or document database",
    defaultProperties: {
      replicas: 1,
      capacityRpsPerReplica: 2500,
      baseLatencyMs: 18,
      dbIndexEnabled: false,
      readReplicaCount: 0,
    },
  },
  {
    type: "read_replica",
    label: "Read Replica",
    category: "Storage",
    description: "Read-only database replica for read-heavy scaling",
    defaultProperties: {
      replicas: 1,
      capacityRpsPerReplica: 2500,
      baseLatencyMs: 14,
      dbIndexEnabled: true,
    },
  },
  {
    type: "object_storage",
    label: "Object Storage",
    category: "Storage",
    description: "Durable blob storage for media and files (e.g. S3)",
    defaultProperties: {
      replicas: 1,
      capacityRpsPerReplica: 4000,
      baseLatencyMs: 28,
    },
  },
];

export const PALETTE_CATEGORIES: ComponentCategory[] = [
  "Ingress",
  "Compute & Async",
  "Caching & Edge",
  "Storage",
];

export function getPaletteItem(type: ComponentType): PaletteItem {
  return (
    COMPONENT_PALETTE.find((item) => item.type === type) ?? COMPONENT_PALETTE[0]
  );
}
