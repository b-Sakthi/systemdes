"use client";

import { useMemo } from "react";
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  Position,
  MarkerType,
  type NodeProps,
  type Node,
  type Edge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  Cpu,
  Database,
  Globe,
  HardDrive,
  Layers,
  MessageSquare,
  Server,
  ShieldAlert,
  Cog,
} from "lucide-react";
import type {
  ComponentType,
  NodeTickMetrics,
  SystemEdgeConfig,
  SystemNodeConfig,
} from "@/lib/simulation/types";

interface SystemNodeData extends Record<string, unknown> {
  label: string;
  componentType: ComponentType;
  replicas: number;
  selected: boolean;
  metrics?: NodeTickMetrics;
}

const ICONS: Record<ComponentType, React.ComponentType<{ className?: string }>> = {
  client: Globe,
  load_balancer: Layers,
  api_server: Server,
  cache: Cpu,
  cdn: Globe,
  database: Database,
  read_replica: Database,
  message_queue: MessageSquare,
  object_storage: HardDrive,
  worker: Cog,
};

function SystemNode({ data }: NodeProps<Node<SystemNodeData>>) {
  const Icon = ICONS[data.componentType] ?? Server;
  const m = data.metrics;
  const utilPct = m ? Math.round(m.utilization * 100) : 0;
  const isFailed = m?.failed ?? false;

  const borderClass = isFailed
    ? "border-[#EF4444] bg-[#EF4444]/10"
    : utilPct >= 95
    ? "border-[#EF4444]"
    : utilPct >= 75
    ? "border-[#F59E0B]"
    : data.selected
    ? "border-[#1F8A4C] ring-2 ring-[#B8F23C]"
    : "border-[var(--bento-border)]";

  const ledColor = isFailed
    ? "bg-[#EF4444]"
    : utilPct >= 95
    ? "bg-[#EF4444]"
    : utilPct >= 75
    ? "bg-[#F59E0B]"
    : "bg-[#16A34A]";

  return (
    <div
      className={`min-w-[185px] rounded-2xl border bg-[var(--bento-card)] px-3.5 py-2.5 shadow-sm transition-all cursor-pointer ${borderClass}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!w-2.5 !h-2.5 !bg-[#1F8A4C] !border-[var(--bento-card)]"
      />

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`h-2 w-2 rounded-full shrink-0 ${ledColor}`} />
          <Icon className="h-3.5 w-3.5 text-[#1F8A4C] dark:text-[#B8F23C] shrink-0" />
          <span className="text-xs font-semibold text-[var(--bento-text)] truncate">
            {data.label}
          </span>
        </div>
        {data.componentType !== "client" && (
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-[var(--bento-surface)] text-[var(--bento-muted)] shrink-0">
            x{data.replicas}
          </span>
        )}
      </div>

      <div className="mt-0.5 text-[10px] uppercase tracking-wider text-[var(--bento-muted)]">
        {data.componentType.replace("_", " ")}
      </div>

      {m && data.componentType !== "client" && (
        <div className="mt-2 pt-2 border-t border-[var(--bento-border)] space-y-1.5">
          {isFailed ? (
            <div className="flex items-center gap-1 text-[10px] font-mono text-[#DC2626]">
              <ShieldAlert className="h-3 w-3" />
              OFFLINE
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-[11px] tabular-nums">
                <span className="text-[var(--bento-muted)]">
                  {m.incomingRps.toLocaleString()} rps · {m.latencyMs}ms
                </span>
                <span
                  className={
                    utilPct >= 95
                      ? "text-[#DC2626] font-semibold"
                      : utilPct >= 75
                      ? "text-[#D97706] font-semibold"
                      : "text-[#16A34A] font-semibold"
                  }
                >
                  {utilPct}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[var(--bento-surface)] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    utilPct >= 95
                      ? "bg-[#EF4444]"
                      : utilPct >= 75
                      ? "bg-[#F59E0B]"
                      : "bg-[#1F8A4C]"
                  }`}
                  style={{ width: `${Math.min(100, utilPct)}%` }}
                />
              </div>
              {data.componentType === "message_queue" && (
                <div className="flex items-center justify-between text-[10px] font-medium text-[#D97706] tabular-nums">
                  <span>Queue Depth</span>
                  <span>{m.queueDepth.toLocaleString()}</span>
                </div>
              )}
            </>
          )}
        </div>
      )}

      <Handle
        type="source"
        position={Position.Right}
        className="!w-2.5 !h-2.5 !bg-[#1F8A4C] !border-[var(--bento-card)]"
      />
    </div>
  );
}

const NODE_TYPES = { systemNode: SystemNode };

export function CaseArchitectureDiagram({
  nodes,
  edges,
  nodeMetrics,
  selectedNodeId,
  onSelectNode,
  running = false,
}: {
  nodes: SystemNodeConfig[];
  edges: SystemEdgeConfig[];
  nodeMetrics?: Record<string, NodeTickMetrics>;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  running?: boolean;
}) {
  const rfNodes: Node<SystemNodeData>[] = useMemo(
    () =>
      nodes.map((n) => ({
        id: n.id,
        type: "systemNode",
        position: n.position,
        data: {
          label: n.label,
          componentType: n.type,
          replicas: n.properties.replicas,
          selected: n.id === selectedNodeId,
          metrics: nodeMetrics?.[n.id],
        },
      })),
    [nodes, nodeMetrics, selectedNodeId]
  );

  const rfEdges: Edge[] = useMemo(
    () =>
      edges.map((e) => {
        const sourceFailed = nodeMetrics?.[e.source]?.failed ?? false;
        const targetFailed = nodeMetrics?.[e.target]?.failed ?? false;
        const strokeColor =
          sourceFailed || targetFailed ? "#EF4444" : "#1F8A4C";

        return {
          id: e.id,
          source: e.source,
          target: e.target,
          label: e.label,
          animated: running && !sourceFailed && !targetFailed,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: strokeColor,
            width: 14,
            height: 14,
          },
          style: {
            stroke: strokeColor,
            strokeWidth: 1.75,
            strokeDasharray: sourceFailed || targetFailed ? "4 4" : undefined,
          },
          labelStyle: {
            fill: "var(--bento-muted)",
            fontSize: 10,
            fontFamily: "var(--font-sans), sans-serif",
          },
          labelBgStyle: { fill: "var(--bento-card)", fillOpacity: 0.95 },
          labelBgPadding: [6, 3] as [number, number],
        };
      }),
    [edges, nodeMetrics, running]
  );

  return (
    <div className="h-[380px] sm:h-[440px] w-full rounded-[20px] border border-[var(--bento-border)] bg-[var(--bento-shell)] overflow-hidden">
      <ReactFlow
        nodes={rfNodes}
        edges={rfEdges}
        nodeTypes={NODE_TYPES}
        onNodeClick={(_, node) => onSelectNode(node.id)}
        fitView
        fitViewOptions={{ padding: 0.22 }}
        proOptions={{ hideAttribution: true }}
        nodesDraggable={false}
        nodesConnectable={false}
      >
        <Background
          variant={BackgroundVariant.Dots}
          color="#9CA3AF"
          gap={20}
          size={1}
        />
        <Controls />
      </ReactFlow>
    </div>
  );
}
