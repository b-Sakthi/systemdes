import type {
  ComponentType,
  SystemEdgeConfig,
  SystemNodeConfig,
  ValidationIssue,
  ValidationResult,
} from "./types";

const ALLOWED_TARGETS: Record<ComponentType, ComponentType[]> = {
  client: ["load_balancer", "api_server", "cache", "cdn"],
  load_balancer: ["api_server", "cache", "object_storage"],
  api_server: [
    "cache",
    "database",
    "read_replica",
    "message_queue",
    "object_storage",
  ],
  cache: ["database", "read_replica", "object_storage", "api_server", "load_balancer"],
  cdn: ["load_balancer", "api_server", "object_storage", "cache"],
  database: [],
  read_replica: [],
  message_queue: ["worker", "api_server", "database"],
  worker: ["database", "object_storage", "message_queue", "cache", "read_replica"],
  object_storage: [],
};

export function isValidConnection(
  sourceType: ComponentType,
  targetType: ComponentType
): boolean {
  return ALLOWED_TARGETS[sourceType]?.includes(targetType) ?? false;
}

export function validateArchitecture(
  nodes: SystemNodeConfig[],
  edges: SystemEdgeConfig[]
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const nodeMap = new Map<string, SystemNodeConfig>();

  for (const node of nodes) {
    nodeMap.set(node.id, node);
  }

  const hasClient = nodes.some((n) => n.type === "client");
  if (!hasClient) {
    issues.push({
      severity: "error",
      message: "Architecture must include at least one Client traffic source.",
    });
  }

  const connectedNodeIds = new Set<string>();

  for (const edge of edges) {
    if (edge.source === edge.target) {
      issues.push({
        severity: "error",
        edgeId: edge.id,
        message: `Self-loop detected on node "${edge.source}".`,
      });
      continue;
    }

    const sourceNode = nodeMap.get(edge.source);
    const targetNode = nodeMap.get(edge.target);

    if (!sourceNode || !targetNode) {
      issues.push({
        severity: "error",
        edgeId: edge.id,
        message: `Edge "${edge.id}" references a missing source or target node.`,
      });
      continue;
    }

    connectedNodeIds.add(sourceNode.id);
    connectedNodeIds.add(targetNode.id);

    if (!isValidConnection(sourceNode.type, targetNode.type)) {
      issues.push({
        severity: "error",
        edgeId: edge.id,
        message: `Invalid connection: ${sourceNode.type} ("${sourceNode.label}") cannot connect directly to ${targetNode.type} ("${targetNode.label}").`,
      });
    }
  }

  for (const node of nodes) {
    if (nodes.length > 1 && !connectedNodeIds.has(node.id)) {
      issues.push({
        severity: "warning",
        nodeId: node.id,
        message: `Component "${node.label}" is disconnected from the request path.`,
      });
    }
    if (node.type === "api_server" && node.properties.replicas === 1) {
      issues.push({
        severity: "warning",
        nodeId: node.id,
        message: `"${node.label}" has only 1 replica (single point of failure).`,
      });
    }
  }

  return {
    valid: !issues.some((i) => i.severity === "error"),
    issues,
  };
}
