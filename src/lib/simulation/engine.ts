import type {
  ArchitectureComparison,
  BottleneckFinding,
  FailureInjection,
  NodeTickMetrics,
  SimulationState,
  SystemEdgeConfig,
  SystemNodeConfig,
  TickMetrics,
  WorkloadConfig,
} from "./types";

export const DOCUMENTED_P95_METHOD =
  "p95 = avgLatencyMs * (1.45 + 1.8 * min(maxUtilization, 1.5)^2), capturing deterministic M/M/1-style tail-latency skew as component utilization approaches saturation.";

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function createInitialSimulationState(
  nodes: SystemNodeConfig[]
): SimulationState {
  const queueDepthByNode: Record<string, number> = {};
  const retryBufferByNode: Record<string, number> = {};
  for (const n of nodes) {
    if (n.type === "message_queue") {
      queueDepthByNode[n.id] = 0;
      retryBufferByNode[n.id] = 0;
    }
  }
  return {
    tick: 0,
    queueDepthByNode,
    retryBufferByNode,
    cumulativeDelivered: 0,
    cumulativeDropped: 0,
    cumulativeFailedJobs: 0,
  };
}

function getEffectiveCapacity(
  node: SystemNodeConfig,
  workload: WorkloadConfig,
  failure: FailureInjection
): number {
  if (failure.failedNodeIds.includes(node.id)) {
    return 0;
  }

  const replicas = Math.max(0, node.properties.replicas);
  const perReplica = Math.max(1, node.properties.capacityRpsPerReplica);
  let total = replicas * perReplica;

  if (node.type === "database" || node.type === "read_replica") {
    const readReplicas =
      node.type === "database"
        ? Math.max(0, node.properties.readReplicaCount ?? 0)
        : 0;
    const readShare = clamp(workload.readWriteRatio, 0, 1);
    const replicaBoost = 1 + readReplicas * 0.8 * readShare;
    const indexBoost = node.properties.dbIndexEnabled ? 2.4 : 1.0;
    total = total * replicaBoost * indexBoost;
  }

  if (node.type === "worker" && workload.processingDelayMs && workload.processingDelayMs > 20) {
    const delayFactor = clamp(40 / workload.processingDelayMs, 0.12, 1);
    total = total * delayFactor;
  }

  if (node.properties.rateLimitRps && node.properties.rateLimitRps > 0) {
    total = Math.min(total, node.properties.rateLimitRps);
  }

  return Math.round(total);
}

function getNodeLatencyMs(
  node: SystemNodeConfig,
  utilization: number,
  failure: FailureInjection
): number {
  if (failure.failedNodeIds.includes(node.id)) {
    return 0;
  }

  let base = node.properties.baseLatencyMs;
  if (
    (node.type === "database" || node.type === "read_replica") &&
    node.properties.dbIndexEnabled
  ) {
    base = base * 0.45;
  }
  if (node.type === "worker" && failure.addedLatencyMs) {
    base += failure.addedLatencyMs;
  }
  if (node.type === "api_server" && failure.addedLatencyMs) {
    base += failure.addedLatencyMs * 0.5;
  }

  const clampedU = Math.min(utilization, 0.95);
  const queueingDelay = base * (clampedU / (1 - clampedU)) * 0.65;
  const overloadPenalty = utilization > 1 ? (utilization - 1) * 110 : 0;

  return Number((base + queueingDelay + overloadPenalty).toFixed(2));
}

export function stepSimulation(
  nodes: SystemNodeConfig[],
  edges: SystemEdgeConfig[],
  workload: WorkloadConfig,
  failure: FailureInjection,
  prevState: SimulationState
): { nextState: SimulationState; metrics: TickMetrics } {
  const nextTick = prevState.tick + 1;
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const outgoing = new Map<string, SystemNodeConfig[]>();

  for (const edge of edges) {
    const target = nodeMap.get(edge.target);
    if (!target) continue;
    const list = outgoing.get(edge.source) ?? [];
    list.push(target);
    outgoing.set(edge.source, list);
  }

  const spikeMultiplier = failure.spikeActive
    ? Math.max(1, workload.spikeMultiplier ?? 2.5)
    : 1;
  const totalIncomingRps = Math.max(
    0,
    Math.round(workload.incomingRps * spikeMultiplier)
  );

  const clientNodes = nodes.filter((n) => n.type === "client");
  const rpsByNode: Record<string, number> = {};
  for (const n of nodes) rpsByNode[n.id] = 0;

  if (clientNodes.length > 0) {
    const perClient = totalIncomingRps / clientNodes.length;
    for (const c of clientNodes) {
      rpsByNode[c.id] = perClient;
    }
  }

  // BFS/topological propagation order
  const inDegree = new Map<string, number>();
  for (const n of nodes) inDegree.set(n.id, 0);
  for (const e of edges) {
    if (nodeMap.has(e.target) && nodeMap.has(e.source)) {
      inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
    }
  }

  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }

  const topoOrder: SystemNodeConfig[] = [];
  while (queue.length > 0) {
    const id = queue.shift()!;
    const node = nodeMap.get(id);
    if (node) topoOrder.push(node);
    for (const target of outgoing.get(id) ?? []) {
      const nextDeg = (inDegree.get(target.id) ?? 1) - 1;
      inDegree.set(target.id, nextDeg);
      if (nextDeg === 0) queue.push(target.id);
    }
  }

  // Include any remaining nodes if graph has cycles
  for (const n of nodes) {
    if (!topoOrder.some((t) => t.id === n.id)) topoOrder.push(n);
  }

  const nextQueueDepth = { ...prevState.queueDepthByNode };
  const nextRetryBuffer = { ...prevState.retryBufferByNode };
  const nodeMetrics: Record<string, NodeTickMetrics> = {};

  let tickDropped = 0;
  let tickDelivered = 0;
  let tickFailedJobs = 0;
  let dbLoadRps = 0;
  let originLoadRps = 0;
  let maxUtilization = 0;
  let weightedLatencySum = 0;
  let latencyWeightSum = 0;

  const readRatio = clamp(workload.readWriteRatio, 0, 1);

  for (const node of topoOrder) {
    const isFailed = failure.failedNodeIds.includes(node.id);
    const incoming = rpsByNode[node.id] ?? 0;
    const capacity = getEffectiveCapacity(node, workload, failure);
    const targets = outgoing.get(node.id) ?? [];

    let forwarded = 0;
    let droppedHere = 0;
    let nodeQueueDepth = 0;

    if (node.type === "client") {
      forwarded = incoming;
    } else if (node.type === "message_queue") {
      const retryIn = prevState.retryBufferByNode[node.id] ?? 0;
      nextRetryBuffer[node.id] = 0;
      const totalArrival = incoming + retryIn;
      const maxDepth = Math.max(100, node.properties.maxQueueDepth ?? 5000);
      const currentDepth = prevState.queueDepthByNode[node.id] ?? 0;

      if (isFailed) {
        droppedHere = totalArrival;
        nodeQueueDepth = currentDepth;
        forwarded = 0;
      } else {
        // Drain rate is bounded by downstream consumer capacities (and queue capacity)
        const downstreamCapacity = targets.reduce(
          (sum, t) => sum + getEffectiveCapacity(t, workload, failure),
          0
        );
        const effectiveDrainCap = Math.min(
          capacity,
          targets.length > 0 ? downstreamCapacity : capacity
        );
        const totalInQueue = currentDepth + totalArrival;
        const drained = Math.min(totalInQueue, effectiveDrainCap);
        const remaining = totalInQueue - drained;
        droppedHere = Math.max(0, remaining - maxDepth);
        nodeQueueDepth = Math.min(maxDepth, remaining);
        nextQueueDepth[node.id] = nodeQueueDepth;
        forwarded = drained;
      }
    } else {
      if (capacity <= 0) {
        droppedHere = incoming;
        forwarded = 0;
      } else {
        droppedHere = Math.max(0, incoming - capacity);
        forwarded = Math.min(incoming, capacity);
      }
    }

    const utilization =
      node.type === "client"
        ? 0
        : capacity > 0
        ? incoming / capacity
        : incoming > 0
        ? 2
        : 0;

    if (node.type !== "client" && utilization > maxUtilization) {
      maxUtilization = utilization;
    }

    const latencyMs =
      node.type === "client" ? 0 : getNodeLatencyMs(node, utilization, failure);

    if (node.type === "database" || node.type === "read_replica") {
      dbLoadRps += forwarded;
    }
    if (node.type === "object_storage") {
      originLoadRps += forwarded;
    }

    // Worker provider failure & retry amplification
    if (node.type === "worker" && forwarded > 0) {
      const failRate = clamp(failure.providerFailureRate ?? 0, 0, 0.95);
      const failedAttempts = forwarded * failRate;
      const succeeded = forwarded - failedAttempts;
      const retries = Math.max(0, node.properties.retryMaxAttempts ?? 0);

      if (retries > 0 && failedAttempts > 0) {
        // Fraction of failed jobs retried into upstream queue; remainder exhaust retries -> DLQ
        const retryFraction = retries / (retries + 1);
        const toRetry = Math.round(failedAttempts * retryFraction);
        const permanentFail = Math.round(failedAttempts - toRetry);
        tickFailedJobs += permanentFail;

        const upstreamQueue = edges.find((e) => e.target === node.id)?.source;
        if (upstreamQueue && nextRetryBuffer[upstreamQueue] !== undefined) {
          nextRetryBuffer[upstreamQueue] += toRetry;
        }
      } else {
        tickFailedJobs += Math.round(failedAttempts);
      }
      tickDelivered += Math.round(succeeded);
    }

    tickDropped += droppedHere;

    if (node.type !== "client" && forwarded > 0) {
      weightedLatencySum += latencyMs * forwarded;
      latencyWeightSum += forwarded;
    }

    nodeMetrics[node.id] = {
      nodeId: node.id,
      label: node.label,
      type: node.type,
      incomingRps: Math.round(incoming),
      capacityRps: capacity,
      utilization: Number(utilization.toFixed(3)),
      latencyMs,
      droppedRps: Math.round(droppedHere),
      queueDepth: Math.round(nodeQueueDepth),
      failed: isFailed,
    };

    // Route forwarded traffic to downstream targets
    if (forwarded > 0 && targets.length > 0) {
      if (node.type === "cache" || node.type === "cdn") {
        const hitRatio =
          isFailed || failure.cacheDisabled
            ? 0
            : clamp(node.properties.cacheHitRatio ?? 0.85, 0, 0.99);
        const cacheMissTraffic = forwarded * (1 - readRatio * hitRatio);
        const perTarget = cacheMissTraffic / targets.length;
        for (const t of targets) {
          rpsByNode[t.id] += perTarget;
        }
      } else if (node.type === "api_server") {
        const cacheTargets = targets.filter((t) => t.type === "cache");
        const dbTargets = targets.filter((t) => t.type === "database");
        const replicaTargets = targets.filter((t) => t.type === "read_replica");
        const queueTargets = targets.filter((t) => t.type === "message_queue");
        const storageTargets = targets.filter((t) => t.type === "object_storage");

        // Cache-aside pattern: API -> Cache AND API -> DB/ReadReplica
        if (cacheTargets.length > 0 && (dbTargets.length > 0 || replicaTargets.length > 0)) {
          const primaryCache = cacheTargets[0];
          const cacheFailed = failure.failedNodeIds.includes(primaryCache.id);
          const hitRatio =
            cacheFailed || failure.cacheDisabled
              ? 0
              : clamp(primaryCache.properties.cacheHitRatio ?? 0.85, 0, 0.99);

          const readTraffic = forwarded * readRatio;
          const writeTraffic = forwarded * (1 - readRatio);

          for (const c of cacheTargets) {
            rpsByNode[c.id] += readTraffic / cacheTargets.length;
          }
          const remainingReads = readTraffic * (1 - hitRatio);
          if (replicaTargets.length > 0 && dbTargets.length > 0) {
            // Split remaining reads across read replicas + primary, writes to primary
            for (const r of replicaTargets) {
              rpsByNode[r.id] += (remainingReads * 0.8) / replicaTargets.length;
            }
            for (const d of dbTargets) {
              rpsByNode[d.id] += (remainingReads * 0.2 + writeTraffic) / dbTargets.length;
            }
          } else {
            const readWriteTargets = dbTargets.length > 0 ? dbTargets : replicaTargets;
            for (const d of readWriteTargets) {
              rpsByNode[d.id] += (remainingReads + writeTraffic) / readWriteTargets.length;
            }
          }
          for (const q of queueTargets) {
            rpsByNode[q.id] += writeTraffic / queueTargets.length;
          }
        } else if (replicaTargets.length > 0 && dbTargets.length > 0) {
          // Read/Write split between Read Replicas and Primary DB
          const readTraffic = forwarded * readRatio;
          const writeTraffic = forwarded * (1 - readRatio);
          for (const r of replicaTargets) {
            rpsByNode[r.id] += readTraffic / replicaTargets.length;
          }
          for (const d of dbTargets) {
            rpsByNode[d.id] += writeTraffic / dbTargets.length;
          }
          for (const q of queueTargets) {
            rpsByNode[q.id] += writeTraffic / queueTargets.length;
          }
        } else if (queueTargets.length > 0 && dbTargets.length > 0) {
          // Read/Write split: reads -> DB, writes/orders -> Message Queue
          const readTraffic = forwarded * readRatio;
          const writeTraffic = forwarded * (1 - readRatio);
          for (const d of dbTargets) {
            rpsByNode[d.id] += readTraffic / dbTargets.length;
          }
          for (const q of queueTargets) {
            rpsByNode[q.id] += writeTraffic / queueTargets.length;
          }
        } else {
          const allTargets = [
            ...cacheTargets,
            ...dbTargets,
            ...replicaTargets,
            ...queueTargets,
            ...storageTargets,
          ];
          const perTarget = forwarded / Math.max(1, allTargets.length);
          for (const t of allTargets) {
            rpsByNode[t.id] += perTarget;
          }
        }
      } else {
        const perTarget = forwarded / targets.length;
        for (const t of targets) {
          rpsByNode[t.id] += perTarget;
        }
      }
    }
  }

  // If there are no workers, delivered count is successful end-to-end throughput
  const hasWorkers = nodes.some((n) => n.type === "worker");
  const effectiveDelivered = hasWorkers
    ? tickDelivered
    : Math.max(0, totalIncomingRps - Math.round(tickDropped));

  const throughputRps = Math.max(0, totalIncomingRps - Math.round(tickDropped));
  const totalQueueDepth = Object.values(nextQueueDepth).reduce((a, b) => a + b, 0);

  // Average path latency scaled by active hop count
  const activeNodes = Object.values(nodeMetrics).filter(
    (m) => m.type !== "client" && m.incomingRps > 0 && !m.failed
  );
  const avgNodeLatency =
    latencyWeightSum > 0 ? weightedLatencySum / latencyWeightSum : 0;
  const hopCount = Math.max(1, Math.min(activeNodes.length, 4));
  const avgLatencyMs = Number((avgNodeLatency * hopCount).toFixed(1));
  const cappedMaxU = Math.min(maxUtilization, 1.5);
  const p95LatencyMs = Number(
    (avgLatencyMs * (1.45 + 1.8 * cappedMaxU * cappedMaxU)).toFixed(1)
  );

  const errorRatePercent =
    totalIncomingRps > 0
      ? Number(
          clamp(
            ((tickDropped + tickFailedJobs) / totalIncomingRps) * 100,
            0,
            100
          ).toFixed(2)
        )
      : 0;

  const nextState: SimulationState = {
    tick: nextTick,
    queueDepthByNode: nextQueueDepth,
    retryBufferByNode: nextRetryBuffer,
    cumulativeDelivered: prevState.cumulativeDelivered + effectiveDelivered,
    cumulativeDropped: prevState.cumulativeDropped + Math.round(tickDropped),
    cumulativeFailedJobs: prevState.cumulativeFailedJobs + tickFailedJobs,
  };

  return {
    nextState,
    metrics: {
      tick: nextTick,
      incomingRps: totalIncomingRps,
      throughputRps,
      avgLatencyMs,
      p95LatencyMs,
      errorRatePercent,
      queueDepth: Math.round(totalQueueDepth),
      droppedRequests: Math.round(tickDropped),
      deliveredCount: effectiveDelivered,
      failedJobsCount: tickFailedJobs,
      dbLoadRps: Math.round(dbLoadRps),
      originLoadRps: Math.round(originLoadRps),
      maxUtilization: Number(maxUtilization.toFixed(2)),
      nodeMetrics,
    },
  };
}

export function runSimulationTicks(
  nodes: SystemNodeConfig[],
  edges: SystemEdgeConfig[],
  workload: WorkloadConfig,
  failure: FailureInjection,
  ticks = 5
): TickMetrics[] {
  let state = createInitialSimulationState(nodes);
  const history: TickMetrics[] = [];
  for (let i = 0; i < ticks; i++) {
    const result = stepSimulation(nodes, edges, workload, failure, state);
    state = result.nextState;
    history.push(result.metrics);
  }
  return history;
}

export function detectBottlenecks(
  nodes: SystemNodeConfig[],
  metrics: TickMetrics
): BottleneckFinding[] {
  const findings: BottleneckFinding[] = [];

  for (const node of nodes) {
    const m = metrics.nodeMetrics[node.id];
    if (!m || node.type === "client") continue;

    if (m.failed) {
      findings.push({
        nodeId: node.id,
        label: node.label,
        severity: "critical",
        utilizationPercent: 100,
        reason: `${node.label} is offline (failed), dropping ${m.droppedRps.toLocaleString()} RPS.`,
      });
      continue;
    }

    const utilPct = Math.round(m.utilization * 100);
    if (m.utilization >= 0.95) {
      findings.push({
        nodeId: node.id,
        label: node.label,
        severity: "critical",
        utilizationPercent: utilPct,
        reason: `${node.label} is saturated at ${utilPct}% utilization (${m.incomingRps.toLocaleString()} / ${m.capacityRps.toLocaleString()} RPS), dropping ${m.droppedRps.toLocaleString()} RPS.`,
      });
    } else if (m.utilization >= 0.78) {
      findings.push({
        nodeId: node.id,
        label: node.label,
        severity: "warning",
        utilizationPercent: utilPct,
        reason: `${node.label} is approaching capacity at ${utilPct}% utilization, increasing queueing delay.`,
      });
    }
  }

  return findings;
}

export function generateRecommendations(
  nodes: SystemNodeConfig[],
  metrics: TickMetrics
): string[] {
  const recs: string[] = [];

  for (const node of nodes) {
    const m = metrics.nodeMetrics[node.id];
    if (!m || node.type === "client") continue;

    if (node.type === "api_server" && m.utilization > 0.8) {
      recs.push(
        `Scale "${node.label}" horizontally by adding more replicas (currently ${node.properties.replicas}).`
      );
    }
    if (node.type === "cache" && (node.properties.cacheHitRatio ?? 0) < 0.7) {
      recs.push(
        `Increase cache hit ratio on "${node.label}" (currently ${Math.round(
          (node.properties.cacheHitRatio ?? 0) * 100
        )}%) to offload downstream database/origin traffic.`
      );
    }
    if (node.type === "database" && m.utilization > 0.75) {
      if (!node.properties.dbIndexEnabled) {
        recs.push(
          `Enable database indexing on "${node.label}" to reduce lookup latency and increase read throughput.`
        );
      }
      if ((node.properties.readReplicaCount ?? 0) === 0) {
        recs.push(
          `Add read replicas to "${node.label}" to distribute read-heavy query load.`
        );
      }
    }
    if (node.type === "message_queue" && m.queueDepth > 500) {
      recs.push(
        `Queue "${node.label}" is backing up (${m.queueDepth.toLocaleString()} items). Add worker replicas or increase consumer throughput.`
      );
    }
    if (node.type === "worker" && m.utilization > 0.8) {
      recs.push(
        `Add worker replicas to "${node.label}" to drain queued jobs faster and prevent backpressure.`
      );
    }
  }

  if (recs.length === 0) {
    recs.push(
      "Architecture is operating within healthy utilization bounds (<78%) with minimal queueing delay."
    );
  }

  return recs;
}

export function compareArchitectures(
  baselineNodes: SystemNodeConfig[],
  baselineEdges: SystemEdgeConfig[],
  optimizedNodes: SystemNodeConfig[],
  optimizedEdges: SystemEdgeConfig[],
  workload: WorkloadConfig,
  failure: FailureInjection = { failedNodeIds: [] }
): ArchitectureComparison {
  const baseTicks = runSimulationTicks(
    baselineNodes,
    baselineEdges,
    workload,
    failure,
    5
  );
  const optTicks = runSimulationTicks(
    optimizedNodes,
    optimizedEdges,
    workload,
    failure,
    5
  );

  const baseline = baseTicks[baseTicks.length - 1];
  const optimized = optTicks[optTicks.length - 1];

  const pct = (from: number, to: number) =>
    from > 0 ? Number((((to - from) / from) * 100).toFixed(1)) : 0;

  return {
    baseline,
    optimized,
    throughputDeltaPercent: pct(baseline.throughputRps, optimized.throughputRps),
    avgLatencyDeltaPercent: pct(baseline.avgLatencyMs, optimized.avgLatencyMs),
    p95LatencyDeltaPercent: pct(baseline.p95LatencyMs, optimized.p95LatencyMs),
    errorRateDeltaPoints: Number(
      (optimized.errorRatePercent - baseline.errorRatePercent).toFixed(2)
    ),
    dbLoadDeltaPercent: pct(baseline.dbLoadRps, optimized.dbLoadRps),
  };
}

export interface DiagnosticFeedback {
  type: "success" | "warning" | "error";
  title: string;
  reason: string;
}

export function generateDiagnosticFeedback(
  nodes: SystemNodeConfig[],
  metrics: TickMetrics
): DiagnosticFeedback[] {
  const feedback: DiagnosticFeedback[] = [];

  for (const node of nodes) {
    const m = metrics.nodeMetrics[node.id];
    if (!m || node.type === "client") continue;

    if (node.type === "database" && m.utilization > 0.85) {
      feedback.push({
        type: "error",
        title: "Your database is receiving too many read/write requests.",
        reason: `${node.label} is at ${Math.round(
          m.utilization * 100
        )}% utilization (${m.incomingRps.toLocaleString()} / ${m.capacityRps.toLocaleString()} RPS). Add a Cache, enable B-Tree indexing, or route reads to a Read Replica.`,
      });
    }

    if (node.type === "api_server") {
      if (m.utilization > 0.85) {
        feedback.push({
          type: "error",
          title: "Your API server has insufficient capacity.",
          reason: `${node.label} is receiving ${m.incomingRps.toLocaleString()} RPS but can only process ${m.capacityRps.toLocaleString()} RPS. Increase replicas behind a Load Balancer.`,
        });
      } else if (node.properties.replicas === 1) {
        feedback.push({
          type: "warning",
          title: "Your architecture contains a single point of failure.",
          reason: `${node.label} has only 1 replica. If that instance crashes or restarts, 100% of requests fail.`,
        });
      }
    }

    if ((node.type === "cache" || node.type === "cdn") && !m.failed) {
      const hit = node.properties.cacheHitRatio ?? 0;
      if (hit >= 0.7 && m.incomingRps > 0) {
        feedback.push({
          type: "success",
          title: `Your ${node.type === "cdn" ? "CDN" : "cache"} is reducing downstream read traffic.`,
          reason: `${node.label} is serving ${Math.round(
            hit * 100
          )}% of reads in memory, shielding origin/database nodes from ${Math.round(
            m.incomingRps * hit
          ).toLocaleString()} RPS.`,
        });
      }
    }

    if (node.type === "message_queue" && m.queueDepth > 500) {
      feedback.push({
        type: "warning",
        title: "Your queue is growing faster than workers can process messages.",
        reason: `${node.label} currently holds ${m.queueDepth.toLocaleString()} queued items. Add Worker replicas or increase consumer capacity.`,
      });
    }
  }

  return feedback;
}
