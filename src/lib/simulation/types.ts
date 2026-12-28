export type ComponentType =
  | "client"
  | "load_balancer"
  | "api_server"
  | "cache"
  | "cdn"
  | "database"
  | "read_replica"
  | "message_queue"
  | "object_storage"
  | "worker";

export interface ComponentProperties {
  replicas: number;
  capacityRpsPerReplica: number;
  baseLatencyMs: number;
  cacheHitRatio?: number; // 0..1
  maxQueueDepth?: number;
  retryMaxAttempts?: number;
  rateLimitRps?: number;
  dbIndexEnabled?: boolean;
  readReplicaCount?: number;
}

export interface SystemNodeConfig {
  id: string;
  type: ComponentType;
  label: string;
  position: { x: number; y: number };
  properties: ComponentProperties;
}

export interface SystemEdgeConfig {
  id: string;
  source: string;
  target: string;
  label?: string;
}

export interface WorkloadConfig {
  incomingRps: number;
  readWriteRatio: number; // 0..1 (fraction of read requests)
  spikeMultiplier?: number;
  processingDelayMs?: number;
}

export interface FailureInjection {
  failedNodeIds: string[];
  cacheDisabled?: boolean;
  addedLatencyMs?: number;
  providerFailureRate?: number; // 0..1
  spikeActive?: boolean;
}

export interface ValidationIssue {
  severity: "error" | "warning";
  message: string;
  edgeId?: string;
  nodeId?: string;
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}

export interface NodeTickMetrics {
  nodeId: string;
  label: string;
  type: ComponentType;
  incomingRps: number;
  capacityRps: number;
  utilization: number; // 0..N
  latencyMs: number;
  droppedRps: number;
  queueDepth: number;
  failed: boolean;
}

export interface TickMetrics {
  tick: number;
  incomingRps: number;
  throughputRps: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  errorRatePercent: number;
  queueDepth: number;
  droppedRequests: number;
  deliveredCount: number;
  failedJobsCount: number;
  dbLoadRps: number;
  originLoadRps: number;
  maxUtilization: number;
  nodeMetrics: Record<string, NodeTickMetrics>;
}

export interface SimulationState {
  tick: number;
  queueDepthByNode: Record<string, number>;
  retryBufferByNode: Record<string, number>;
  cumulativeDelivered: number;
  cumulativeDropped: number;
  cumulativeFailedJobs: number;
}

export interface BottleneckFinding {
  nodeId: string;
  label: string;
  severity: "warning" | "critical";
  utilizationPercent: number;
  reason: string;
}

export interface ArchitectureComparison {
  baseline: TickMetrics;
  optimized: TickMetrics;
  throughputDeltaPercent: number;
  avgLatencyDeltaPercent: number;
  p95LatencyDeltaPercent: number;
  errorRateDeltaPoints: number;
  dbLoadDeltaPercent: number;
}
