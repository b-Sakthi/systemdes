"use client";

import {
  useState,
  useCallback,
  useMemo,
  useEffect,
  useRef,
  type DragEvent,
} from "react";
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  Position,
  MarkerType,
  type Node,
  type Edge,
  type Connection,
  type OnNodesChange,
  type OnEdgesChange,
  type NodeProps,
  type ReactFlowInstance,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Cog,
  Cpu,
  Database,
  FolderOpen,
  Globe,
  GripVertical,
  HardDrive,
  Layers,
  MessageSquare,
  Pause,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Search,
  Server,
  Sliders,
  Sparkles,
  StepForward,
  Trash2,
  Undo2,
  Wrench,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import type {
  ComponentType,
  NodeTickMetrics,
  SimulationState,
  SystemEdgeConfig,
  SystemNodeConfig,
  TickMetrics,
  WorkloadConfig,
} from "@/lib/simulation/types";
import {
  COMPONENT_PALETTE,
  PALETTE_CATEGORIES,
  getPaletteItem,
  type ComponentCategory,
} from "@/lib/simulation/defaults";
import {
  isValidConnection,
  validateArchitecture,
} from "@/lib/simulation/validator";
import {
  createInitialSimulationState,
  detectBottlenecks,
  DOCUMENTED_P95_METHOD,
  generateDiagnosticFeedback,
  generateRecommendations,
  stepSimulation,
} from "@/lib/simulation/engine";
import { useAppTheme } from "@/components/ui/ThemeProvider";

interface BuilderNodeData extends Record<string, unknown> {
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

const CATEGORY_ACCENT: Record<ComponentCategory, string> = {
  Ingress: "text-[#0284C7] dark:text-[#38BDF8]",
  "Compute & Async": "text-[#7C3AED] dark:text-[#A78BFA]",
  "Caching & Edge": "text-[#16A34A] dark:text-[#4ADE80]",
  Storage: "text-[#D97706] dark:text-[#FBBF24]",
};

function getTypeCategory(type: ComponentType): ComponentCategory {
  return getPaletteItem(type).category;
}

function BuilderNode({ data }: NodeProps<Node<BuilderNodeData>>) {
  const Icon = ICONS[data.componentType] ?? Server;
  const category = getTypeCategory(data.componentType);
  const m = data.metrics;
  const utilPct = m ? Math.round(m.utilization * 100) : 0;
  const isFailed = m?.failed ?? false;

  const healthLabel = isFailed
    ? "Failed"
    : utilPct >= 95
    ? "Overloaded"
    : utilPct >= 75
    ? "Warning"
    : "Healthy";

  const ledClass = isFailed
    ? "bg-[#DC2626]"
    : utilPct >= 95
    ? "bg-[#DC2626]"
    : utilPct >= 75
    ? "bg-[#D97706]"
    : "bg-[#16A34A]";

  const borderClass = isFailed
    ? "border-[#EF4444]"
    : utilPct >= 95
    ? "border-[#EF4444]"
    : utilPct >= 75
    ? "border-[#F59E0B]"
    : data.selected
    ? "border-[#1F8A4C] ring-2 ring-[#B8F23C]"
    : "border-[var(--bento-border)]";

  return (
    <div
      className={`min-w-[192px] rounded-2xl border bg-[var(--bento-card)] px-3.5 py-2.5 shadow-sm transition-all ${borderClass}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!w-2.5 !h-2.5 !bg-[#1F8A4C] !border-[var(--bento-card)]"
      />
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`h-2 w-2 rounded-full shrink-0 ${ledClass}`}
            title={healthLabel}
          />
          <Icon className={`h-3.5 w-3.5 shrink-0 ${CATEGORY_ACCENT[category]}`} />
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

      <div className="mt-1 flex items-center justify-between text-[10px] uppercase tracking-wider text-[var(--bento-muted)]">
        <span>{data.componentType.replace("_", " ")}</span>
        {m && data.componentType !== "client" && (
          <span
            className={
              isFailed || utilPct >= 95
                ? "text-[#DC2626] font-medium"
                : utilPct >= 75
                ? "text-[#D97706] font-medium"
                : "text-[#16A34A] font-medium"
            }
          >
            {healthLabel}
          </span>
        )}
      </div>

      {m && data.componentType !== "client" && (
        <div className="mt-2 pt-1.5 border-t border-[var(--bento-border)] space-y-1">
          <div className="flex items-center justify-between text-[11px] tabular-nums">
            <span className="text-[var(--bento-muted)]">
              {m.incomingRps.toLocaleString()} rps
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

const NODE_TYPES = { builderNode: BuilderNode };

interface BuilderNodeConfig extends SystemNodeConfig {
  measured?: { width?: number; height?: number };
}

function normalizeNode(
  raw: Partial<SystemNodeConfig>,
  index: number
): BuilderNodeConfig {
  const type = (raw.type ?? "api_server") as ComponentType;
  const defaults = getPaletteItem(type);
  return {
    id: raw.id ?? `${type}-${index + 1}`,
    type,
    label: raw.label ?? defaults.label,
    position: raw.position ?? {
      x: 60 + (index % 4) * 210,
      y: 80 + Math.floor(index / 4) * 140,
    },
    properties: {
      ...defaults.defaultProperties,
      ...(raw.properties ?? {}),
    },
  };
}

interface SavedDesignSummary {
  id: string;
  name: string;
  description: string;
  nodeCount: number;
  nodesJson: SystemNodeConfig[];
  edgesJson: SystemEdgeConfig[];
}

interface GraphSnapshot {
  nodes: BuilderNodeConfig[];
  edges: SystemEdgeConfig[];
}

export function InteractiveArchitectureBuilder({
  initialNodes = [],
  initialEdges = [],
  initialWorkload = { incomingRps: 4000, readWriteRatio: 0.85 },
  enablePersistence = true,
  onArchitectureChange,
}: {
  initialNodes?: SystemNodeConfig[];
  initialEdges?: SystemEdgeConfig[];
  initialWorkload?: WorkloadConfig;
  enablePersistence?: boolean;
  onArchitectureChange?: (
    nodes: SystemNodeConfig[],
    edges: SystemEdgeConfig[],
    workload: WorkloadConfig,
    latestMetrics: TickMetrics | null
  ) => void;
}) {
  const { isDark } = useAppTheme();
  const [nodes, setNodes] = useState<BuilderNodeConfig[]>(() =>
    initialNodes.map((n, i) => normalizeNode(n, i))
  );
  const [edges, setEdges] = useState<SystemEdgeConfig[]>(initialEdges);
  const [undoStack, setUndoStack] = useState<GraphSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<GraphSnapshot[]>([]);

  const [workload, setWorkload] = useState<WorkloadConfig>(initialWorkload);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [connectionAlert, setConnectionAlert] = useState<string | null>(null);

  const [paletteOpen, setPaletteOpen] = useState(true);
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [bottomDrawerOpen, setBottomDrawerOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState("");

  const [running, setRunning] = useState(false);
  const [simState, setSimState] = useState<SimulationState>(() =>
    createInitialSimulationState(initialNodes)
  );
  const [history, setHistory] = useState<TickMetrics[]>([]);

  const [designName, setDesignName] = useState("Untitled Architecture");
  const [savedDesigns, setSavedDesigns] = useState<SavedDesignSummary[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [toast, setToast] = useState<{
    type: "info" | "success" | "error";
    message: string;
  } | null>(null);

  const rfInstance = useRef<ReactFlowInstance<Node<BuilderNodeData>, Edge> | null>(
    null
  );

  const showToast = useCallback(
    (type: "info" | "success" | "error", message: string) => {
      setToast({ type, message });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const commitSnapshot = useCallback(
    (nextNodes: BuilderNodeConfig[], nextEdges: SystemEdgeConfig[]) => {
      setUndoStack((prev) => [...prev.slice(-19), { nodes, edges }]);
      setRedoStack([]);
      setNodes(nextNodes);
      setEdges(nextEdges);
    },
    [nodes, edges]
  );

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, { nodes, edges }]);
    setUndoStack((u) => u.slice(0, -1));
    setNodes(prev.nodes);
    setEdges(prev.edges);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, { nodes, edges }]);
    setRedoStack((r) => r.slice(0, -1));
    setNodes(next.nodes);
    setEdges(next.edges);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
  };

  const loadSavedDesigns = useCallback(async () => {
    if (!enablePersistence) return;
    try {
      const res = await fetch("/api/designs", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          designs?: Parameters<typeof setSavedDesigns>[0] extends infer T ? T : never;
        };
        setSavedDesigns(data.designs ?? []);
      }
    } catch {
      // Ignore network errors silently
    }
  }, [enablePersistence]);

  useEffect(() => {
    void loadSavedDesigns();
  }, [loadSavedDesigns]);

  const advanceTick = useCallback(() => {
    setSimState((prev) => {
      const { nextState, metrics } = stepSimulation(
        nodes,
        edges,
        workload,
        { failedNodeIds: [] },
        prev
      );
      setHistory((h) => [...h.slice(-24), metrics]);
      return nextState;
    });
  }, [nodes, edges, workload]);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(advanceTick, 800);
    return () => clearInterval(timer);
  }, [running, advanceTick]);

  const latest = history[history.length - 1] ?? null;

  useEffect(() => {
    onArchitectureChange?.(nodes, edges, workload, latest);
  }, [nodes, edges, workload, latest, onArchitectureChange]);

  const addComponent = useCallback(
    (type: ComponentType, position?: { x: number; y: number }) => {
      const item = getPaletteItem(type);
      const id = `${type}-${Date.now().toString(36).slice(-4)}-${
        nodes.length + 1
      }`;
      const pos = position ?? {
        x: 60 + ((nodes.length * 160) % 540),
        y: 80 + Math.floor(nodes.length / 4) * 120,
      };
      const newNode: BuilderNodeConfig = {
        id,
        type,
        label: item.label,
        position: pos,
        properties: { ...item.defaultProperties },
      };
      commitSnapshot([...nodes, newNode], edges);
      setSelectedNodeId(id);
      setSelectedEdgeId(null);
      setInspectorOpen(true);
      setMobilePaletteOpen(false);
      setConnectionAlert(null);
    },
    [nodes, edges, commitSnapshot]
  );

  const onDragStart = (event: DragEvent<HTMLButtonElement>, type: ComponentType) => {
    event.dataTransfer.setData("application/systemlab-type", type);
    event.dataTransfer.effectAllowed = "move";
  };

  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const type = event.dataTransfer.getData(
      "application/systemlab-type"
    ) as ComponentType;
    if (!type) return;

    const position = rfInstance.current
      ? rfInstance.current.screenToFlowPosition({
          x: event.clientX,
          y: event.clientY,
        })
      : { x: 200, y: 150 };

    addComponent(type, position);
  };

  const onNodesChange: OnNodesChange<Node<BuilderNodeData>> = useCallback(
    (changes) => {
      setNodes((prev) => {
        let next = [...prev];
        for (const change of changes) {
          if (change.type === "position" && change.position) {
            next = next.map((n) =>
              n.id === change.id ? { ...n, position: change.position! } : n
            );
          } else if (change.type === "dimensions" && change.dimensions) {
            next = next.map((n) =>
              n.id === change.id ? { ...n, measured: change.dimensions } : n
            );
          } else if (change.type === "remove") {
            next = next.filter((n) => n.id !== change.id);
          }
        }
        return next;
      });
    },
    []
  );

  const onEdgesChange: OnEdgesChange<Edge> = useCallback((changes) => {
    setEdges((prev) => {
      let next = [...prev];
      for (const change of changes) {
        if (change.type === "remove") {
          next = next.filter((e) => e.id !== change.id);
        }
      }
      return next;
    });
  }, []);

  const onConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      const src = nodes.find((n) => n.id === connection.source);
      const tgt = nodes.find((n) => n.id === connection.target);
      if (!src || !tgt) return;

      if (!isValidConnection(src.type, tgt.type)) {
        const msg = `Invalid connection: ${src.label} (${src.type}) cannot connect directly to ${tgt.label} (${tgt.type}).`;
        setConnectionAlert(msg);
        showToast("error", msg);
        return;
      }

      const duplicate = edges.some(
        (e) => e.source === src.id && e.target === tgt.id
      );
      if (duplicate) return;

      setConnectionAlert(null);
      commitSnapshot(nodes, [
        ...edges,
        {
          id: `e-${src.id}-${tgt.id}-${Date.now().toString(36).slice(-3)}`,
          source: src.id,
          target: tgt.id,
        },
      ]);
      showToast("info", `Connected ${src.label} → ${tgt.label}`);
    },
    [nodes, edges, commitSnapshot, showToast]
  );

  const removeSelected = () => {
    if (selectedNodeId) {
      commitSnapshot(
        nodes.filter((n) => n.id !== selectedNodeId),
        edges.filter(
          (e) => e.source !== selectedNodeId && e.target !== selectedNodeId
        )
      );
      setSelectedNodeId(null);
    } else if (selectedEdgeId) {
      commitSnapshot(
        nodes,
        edges.filter((e) => e.id !== selectedEdgeId)
      );
      setSelectedEdgeId(null);
    }
  };

  const clearCanvas = () => {
    setRunning(false);
    commitSnapshot([], []);
    setHistory([]);
    setSimState(createInitialSimulationState([]));
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setConnectionAlert(null);
  };

  const handleSaveDesign = async () => {
    const trimmed = designName.trim();
    if (!trimmed) {
      showToast("error", "Enter a design name before saving.");
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch("/api/designs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          description: `${nodes.length} components, ${edges.length} connections`,
          nodes,
          edges,
        }),
      });
      if (res.ok) {
        showToast("success", `Saved "${trimmed}" to PostgreSQL.`);
        void loadSavedDesigns();
      } else {
        showToast("error", "Failed to save design.");
      }
    } catch {
      showToast("error", "Error saving design.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoadDesign = (d: SavedDesignSummary) => {
    setRunning(false);
    const rawNodes = Array.isArray(d.nodesJson) ? d.nodesJson : [];
    const loadedNodes = rawNodes.map((n, i) => normalizeNode(n, i));
    const loadedEdges = Array.isArray(d.edgesJson) ? d.edgesJson : [];
    commitSnapshot(loadedNodes, loadedEdges);
    setDesignName(d.name);
    setSimState(createInitialSimulationState(loadedNodes));
    setHistory([]);
    setSelectedNodeId(loadedNodes[0]?.id ?? null);
    setConnectionAlert(null);
    showToast("success", `Loaded "${d.name}".`);
  };

  const updateNodeProperty = (
    nodeId: string,
    key: keyof SystemNodeConfig["properties"],
    value: number | boolean
  ) => {
    setNodes((prev) =>
      prev.map((n) =>
        n.id === nodeId
          ? { ...n, properties: { ...n.properties, [key]: value } }
          : n
      )
    );
  };

  const validation = useMemo(
    () => validateArchitecture(nodes, edges),
    [nodes, edges]
  );
  const bottlenecks = useMemo(
    () => (latest ? detectBottlenecks(nodes, latest) : []),
    [nodes, latest]
  );
  const diagnostics = useMemo(
    () => (latest ? generateDiagnosticFeedback(nodes, latest) : []),
    [nodes, latest]
  );
  const recommendations = useMemo(
    () => (latest ? generateRecommendations(nodes, latest) : []),
    [nodes, latest]
  );

  const rfNodes: Node<BuilderNodeData>[] = useMemo(
    () =>
      nodes.map((n) => ({
        id: n.id,
        type: "builderNode",
        position: n.position,
        measured: n.measured,
        data: {
          label: n.label,
          componentType: n.type,
          replicas: n.properties.replicas,
          selected: n.id === selectedNodeId,
          metrics: latest?.nodeMetrics[n.id],
        },
      })),
    [nodes, selectedNodeId, latest]
  );

  const rfEdges: Edge[] = useMemo(
    () =>
      edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        label: e.label,
        selected: e.id === selectedEdgeId,
        animated: running,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: e.id === selectedEdgeId ? "#F59E0B" : "#1F8A4C",
          width: 14,
          height: 14,
        },
        style: {
          stroke: e.id === selectedEdgeId ? "#F59E0B" : "#1F8A4C",
          strokeWidth: e.id === selectedEdgeId ? 2.2 : 1.75,
        },
      })),
    [edges, selectedEdgeId, running]
  );

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? null;

  const filteredPalette = useMemo(() => {
    const q = paletteQuery.trim().toLowerCase();
    if (!q) return COMPONENT_PALETTE;
    return COMPONENT_PALETTE.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
    );
  }, [paletteQuery]);

  const simStatusLabel = running
    ? `Running · Tick #${simState.tick}`
    : simState.tick > 0
    ? `Paused · Tick #${simState.tick}`
    : "Idle";

  return (
    <div className="bento-card overflow-hidden flex flex-col">
      {/* Compact Bento Toolbar */}
      <div className="px-4 py-3 border-b border-[var(--bento-border)] bg-[var(--bento-card)] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {enablePersistence && (
            <input
              type="text"
              aria-label="Architecture design name"
              value={designName}
              onChange={(e) => setDesignName(e.target.value)}
              className="px-3.5 py-1.5 rounded-full border border-[var(--bento-border)] bg-[var(--bento-surface)] focus:ring-2 focus:ring-[#B8F23C] outline-none text-xs font-medium w-44"
            />
          )}

          <div className="inline-flex items-center rounded-full bg-[var(--bento-surface)] p-0.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              className="p-1.5 rounded-full text-[var(--bento-muted)] hover:text-[var(--bento-text)] disabled:opacity-30 cursor-pointer"
              title="Undo"
              aria-label="Undo"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              className="p-1.5 rounded-full text-[var(--bento-muted)] hover:text-[var(--bento-text)] disabled:opacity-30 cursor-pointer"
              title="Redo"
              aria-label="Redo"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          {enablePersistence && (
            <>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleSaveDesign()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--bento-surface)] hover:opacity-90 disabled:opacity-50 text-xs font-medium cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8F23C]"
              >
                <Save className="h-3.5 w-3.5 text-[#16A34A]" />
                {isSaving ? "Saving..." : "Save"}
              </button>

              {savedDesigns.length > 0 && (
                <div className="relative inline-flex items-center">
                  <FolderOpen className="h-3.5 w-3.5 text-[var(--bento-muted)] absolute left-3 pointer-events-none" />
                  <select
                    aria-label="Load saved design"
                    defaultValue=""
                    onChange={(e) => {
                      const found = savedDesigns.find(
                        (d) => d.id === e.target.value
                      );
                      if (found) handleLoadDesign(found);
                    }}
                    className="pl-8 pr-3 py-1.5 rounded-full bg-[var(--bento-surface)] text-xs font-medium text-[var(--bento-text)] outline-none focus:ring-2 focus:ring-[#B8F23C]"
                  >
                    <option value="" disabled>
                      Load design...
                    </option>
                    {savedDesigns.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.nodeCount})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium ${
              running
                ? "bg-[#22C55E]/15 text-[#15803D] dark:text-[#4ADE80]"
                : simState.tick > 0
                ? "bg-[#F59E0B]/15 text-[#B45309] dark:text-[#FBBF24]"
                : "bg-[var(--bento-surface)] text-[var(--bento-muted)]"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                running
                  ? "bg-[#16A34A] animate-pulse"
                  : simState.tick > 0
                  ? "bg-[#D97706]"
                  : "bg-[var(--bento-muted)]"
              }`}
            />
            {simStatusLabel}
          </span>

          <button
            type="button"
            disabled={!validation.valid || nodes.length === 0}
            onClick={() => {
              if (!running && history.length === 0) advanceTick();
              setRunning((r) => !r);
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer disabled:opacity-40 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8F23C] ${
              running
                ? "bg-[#F59E0B] text-[#111827]"
                : "bg-[#B8F23C] hover:bg-[#A7E22C] text-[#111827]"
            }`}
          >
            {running ? (
              <>
                <Pause className="h-3.5 w-3.5" /> Pause
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" /> Simulate
              </>
            )}
          </button>

          <button
            type="button"
            disabled={!validation.valid || nodes.length === 0}
            onClick={advanceTick}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--bento-surface)] text-xs font-medium disabled:opacity-40 cursor-pointer"
          >
            <StepForward className="h-3.5 w-3.5" /> Step
          </button>

          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setHistory([]);
              setSimState(createInitialSimulationState(nodes));
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--bento-surface)] text-xs font-medium text-[var(--bento-muted)] hover:text-[var(--bento-text)] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>

          <button
            type="button"
            onClick={() => setMobilePaletteOpen((o) => !o)}
            className="lg:hidden inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--bento-dark-pill)] text-white text-xs font-medium cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Components
          </button>

          <button
            type="button"
            onClick={clearCanvas}
            className="px-3 py-1.5 rounded-full bg-[var(--bento-surface)] text-xs font-medium text-[var(--bento-muted)] hover:text-[#DC2626] cursor-pointer"
          >
            Clear
          </button>
        </div>
      </div>

      {connectionAlert && (
        <div className="px-4 py-2 border-b border-[var(--bento-border)] bg-[#EF4444]/10 text-xs font-medium text-[#DC2626]">
          {connectionAlert}
        </div>
      )}

      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 md:bottom-5 right-5 z-50 px-4 py-2.5 rounded-full border text-xs font-medium shadow-lg ${
            toast.type === "error"
              ? "border-[#EF4444]/40 bg-[#FEF2F2] text-[#B91C1C]"
              : toast.type === "success"
              ? "border-[#22C55E]/40 bg-[#F0FDF4] text-[#15803D]"
              : "border-[var(--bento-border)] bg-[var(--bento-card)] text-[var(--bento-text)]"
          }`}
        >
          {toast.message}
        </div>
      )}

      {/* 3-Panel Engineering Workspace */}
      <div className="flex flex-col lg:flex-row min-h-[460px] lg:h-[calc(100vh-15rem)]">
        {mobilePaletteOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/40 lg:hidden"
            onClick={() => setMobilePaletteOpen(false)}
          />
        )}
        <aside
          className={`${
            mobilePaletteOpen
              ? "fixed inset-y-0 left-0 z-50 w-72 shadow-xl flex"
              : "hidden lg:flex"
          } lg:order-1 border-r border-[var(--bento-border)] bg-[var(--bento-card)] flex-col shrink-0 transition-all ${
            paletteOpen ? "lg:w-64" : "lg:w-11"
          }`}
        >
          <div className="px-3 py-2.5 border-b border-[var(--bento-border)] flex items-center justify-between">
            {paletteOpen && (
              <span className="text-xs font-semibold text-[var(--bento-text)]">
                Components
              </span>
            )}
            <button
              type="button"
              onClick={() => setPaletteOpen((o) => !o)}
              className="p-1 rounded-full text-[var(--bento-muted)] hover:text-[var(--bento-text)] cursor-pointer"
              aria-label="Toggle component library"
            >
              {paletteOpen ? (
                <ChevronLeft className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </button>
          </div>

          {paletteOpen && (
            <div className="p-3 space-y-3 overflow-y-auto flex-1">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-[var(--bento-muted)] absolute left-3 top-2.5 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search components..."
                  value={paletteQuery}
                  onChange={(e) => setPaletteQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 rounded-full bg-[var(--bento-surface)] text-xs text-[var(--bento-text)] placeholder:text-[var(--bento-muted)] focus:ring-2 focus:ring-[#B8F23C] outline-none"
                />
              </div>

              {PALETTE_CATEGORIES.map((category) => {
                const items = filteredPalette.filter(
                  (i) => i.category === category
                );
                if (items.length === 0) return null;
                return (
                  <div key={category} className="space-y-1.5">
                    <div className="text-[11px] font-medium text-[var(--bento-muted)] px-1">
                      {category}
                    </div>
                    <div className="space-y-1">
                      {items.map((item) => {
                        const Icon = ICONS[item.type];
                        return (
                          <button
                            key={item.type}
                            type="button"
                            draggable
                            onDragStart={(e) => onDragStart(e, item.type)}
                            onClick={() => addComponent(item.type)}
                            title={item.description}
                            className="w-full group flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[var(--bento-surface)] hover:bg-[#B8F23C]/25 text-left cursor-grab active:cursor-grabbing transition-colors"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <GripVertical className="h-3 w-3 text-[var(--bento-muted)] hidden lg:block shrink-0" />
                              <Icon
                                className={`h-3.5 w-3.5 shrink-0 ${
                                  CATEGORY_ACCENT[item.category]
                                }`}
                              />
                              <span className="text-xs font-medium text-[var(--bento-text)] truncate">
                                {item.label}
                              </span>
                            </span>
                            <Plus className="h-3.5 w-3.5 text-[var(--bento-muted)] group-hover:text-[var(--bento-text)] shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </aside>

        {/* Center Canvas */}
        <section
          className="order-1 lg:order-2 h-[420px] min-h-[420px] lg:h-full lg:min-h-0 lg:flex-1 min-w-0 bg-[var(--bento-shell)] relative"
          onDragOver={onDragOver}
          onDrop={onDrop}
        >
          <div className="absolute top-3 left-3 z-10 pointer-events-none flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-[var(--bento-card)] border border-[var(--bento-border)] text-[11px] font-medium shadow-sm tabular-nums">
              {nodes.length} nodes · {edges.length} edges
            </span>
            <span
              className={`px-3 py-1 rounded-full border text-[11px] font-medium shadow-sm ${
                validation.valid
                  ? "border-[#22C55E]/30 bg-[var(--bento-card)] text-[#16A34A]"
                  : "border-[#EF4444]/40 bg-[var(--bento-card)] text-[#DC2626]"
              }`}
            >
              {validation.valid ? "Topology Valid" : "Check Connections"}
            </span>
          </div>

          {nodes.length === 0 && (
            <div className="absolute inset-0 z-10 pointer-events-none flex items-center justify-center p-6 text-center">
              <div className="max-w-sm rounded-[24px] border border-[var(--bento-border)] bg-[var(--bento-card)] p-5 shadow-sm space-y-1.5">
                <div className="text-xs font-semibold text-[#1F8A4C] dark:text-[#B8F23C]">
                  Architecture Canvas Ready
                </div>
                <p className="text-xs text-[var(--bento-muted)] leading-relaxed">
                  Drag or click a <strong className="text-[var(--bento-text)]">Client</strong>{" "}
                  and <strong className="text-[var(--bento-text)]">API Server</strong> from
                  the Component Library, then connect their handles to start
                  simulating.
                </p>
              </div>
            </div>
          )}

          <ReactFlow
            nodes={rfNodes}
            edges={rfEdges}
            nodeTypes={NODE_TYPES}
            onInit={(inst) => {
              rfInstance.current = inst;
            }}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_, node) => {
              setSelectedNodeId(node.id);
              setSelectedEdgeId(null);
              setInspectorOpen(true);
            }}
            onEdgeClick={(_, edge) => {
              setSelectedEdgeId(edge.id);
              setSelectedNodeId(null);
            }}
            onPaneClick={() => {
              setSelectedNodeId(null);
              setSelectedEdgeId(null);
            }}
            deleteKeyCode={["Delete", "Backspace"]}
            proOptions={{ hideAttribution: true }}
          >
            <Background
              variant={BackgroundVariant.Dots}
              color={isDark ? "#374151" : "#CBD5E1"}
              gap={22}
              size={1.2}
            />
            <Controls />
          </ReactFlow>
        </section>

        {/* Right Properties Inspector */}
        <aside
          className={`order-3 border-t lg:border-t-0 lg:border-l border-[var(--bento-border)] bg-[var(--bento-card)] flex flex-col shrink-0 transition-all ${
            inspectorOpen ? "w-full lg:w-72" : "w-full lg:w-11"
          }`}
        >
          <div className="px-3 py-2.5 border-b border-[var(--bento-border)] flex items-center justify-between">
            <button
              type="button"
              onClick={() => setInspectorOpen((o) => !o)}
              className="p-1 rounded-full text-[var(--bento-muted)] hover:text-[var(--bento-text)] cursor-pointer"
              aria-label="Toggle inspector"
            >
              {inspectorOpen ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
            {inspectorOpen && (
              <span className="text-xs font-semibold text-[var(--bento-text)]">
                {selectedNode ? "Properties Inspector" : "Workload & Guide"}
              </span>
            )}
          </div>

          {inspectorOpen && (
            <div className="p-4 space-y-5 overflow-y-auto flex-1">
              {selectedNode ? (
                <>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[#1F8A4C] dark:text-[#B8F23C] uppercase">
                        {selectedNode.type.replace("_", " ")}
                      </span>
                      <span className="font-mono text-[var(--bento-muted)]">
                        {selectedNode.id}
                      </span>
                    </div>
                    <input
                      type="text"
                      aria-label="Node label"
                      value={selectedNode.label}
                      onChange={(e) =>
                        setNodes((prev) =>
                          prev.map((n) =>
                            n.id === selectedNode.id
                              ? { ...n, label: e.target.value }
                              : n
                          )
                        )
                      }
                      className="w-full px-3.5 py-2 rounded-full bg-[var(--bento-surface)] focus:ring-2 focus:ring-[#B8F23C] outline-none text-xs font-medium"
                    />
                  </div>

                  {selectedNode.type !== "client" && (
                    <div className="pt-3 border-t border-[var(--bento-border)] space-y-3">
                      <div className="flex items-center gap-1.5 text-xs font-semibold">
                        <Wrench className="h-3.5 w-3.5 text-[#1F8A4C]" />
                        Capacity &amp; Scaling
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--bento-muted)]">Replicas</span>
                        <input
                          type="number"
                          min={1}
                          max={16}
                          value={selectedNode.properties.replicas}
                          onChange={(e) =>
                            updateNodeProperty(
                              selectedNode.id,
                              "replicas",
                              Math.max(1, Number(e.target.value))
                            )
                          }
                          className="w-16 px-2.5 py-1 rounded-full bg-[var(--bento-surface)] text-right tabular-nums"
                        />
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--bento-muted)]">
                          Cap / Replica
                        </span>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={500}
                            max={50000}
                            step={500}
                            value={selectedNode.properties.capacityRpsPerReplica}
                            onChange={(e) =>
                              updateNodeProperty(
                                selectedNode.id,
                                "capacityRpsPerReplica",
                                Math.max(500, Number(e.target.value))
                              )
                            }
                            className="w-20 px-2.5 py-1 rounded-full bg-[var(--bento-surface)] text-right tabular-nums"
                          />
                          <span className="text-[11px] text-[var(--bento-muted)]">
                            rps
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--bento-muted)]">
                          Base Latency
                        </span>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={0}
                            max={500}
                            step={1}
                            value={selectedNode.properties.baseLatencyMs}
                            onChange={(e) =>
                              updateNodeProperty(
                                selectedNode.id,
                                "baseLatencyMs",
                                Math.max(0, Number(e.target.value))
                              )
                            }
                            className="w-16 px-2.5 py-1 rounded-full bg-[var(--bento-surface)] text-right tabular-nums"
                          />
                          <span className="text-[11px] text-[var(--bento-muted)]">
                            ms
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {(selectedNode.type === "cache" ||
                    selectedNode.type === "cdn" ||
                    selectedNode.type === "database" ||
                    selectedNode.type === "message_queue" ||
                    selectedNode.type === "worker") && (
                    <div className="pt-3 border-t border-[var(--bento-border)] space-y-3">
                      <div className="text-xs font-semibold">
                        Component Settings
                      </div>

                      {(selectedNode.type === "cache" ||
                        selectedNode.type === "cdn") && (
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-[var(--bento-muted)]">
                              Hit Ratio
                            </span>
                            <span className="font-semibold text-[#16A34A] tabular-nums">
                              {Math.round(
                                (selectedNode.properties.cacheHitRatio ?? 0.85) *
                                  100
                              )}
                              %
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={98}
                            step={2}
                            value={Math.round(
                              (selectedNode.properties.cacheHitRatio ?? 0.85) *
                                100
                            )}
                            onChange={(e) =>
                              updateNodeProperty(
                                selectedNode.id,
                                "cacheHitRatio",
                                Number(e.target.value) / 100
                              )
                            }
                            className="w-full accent-[#1F8A4C]"
                          />
                        </div>
                      )}

                      {selectedNode.type === "database" && (
                        <label className="flex items-center justify-between text-xs cursor-pointer">
                          <span className="text-[var(--bento-muted)]">
                            B-Tree Index Enabled
                          </span>
                          <input
                            type="checkbox"
                            checked={Boolean(
                              selectedNode.properties.dbIndexEnabled
                            )}
                            onChange={(e) =>
                              updateNodeProperty(
                                selectedNode.id,
                                "dbIndexEnabled",
                                e.target.checked
                              )
                            }
                            className="accent-[#1F8A4C] h-4 w-4"
                          />
                        </label>
                      )}

                      {selectedNode.type === "message_queue" && (
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[var(--bento-muted)]">
                            Max Queue
                          </span>
                          <input
                            type="number"
                            min={500}
                            max={50000}
                            step={500}
                            value={selectedNode.properties.maxQueueDepth ?? 5000}
                            onChange={(e) =>
                              updateNodeProperty(
                                selectedNode.id,
                                "maxQueueDepth",
                                Math.max(500, Number(e.target.value))
                              )
                            }
                            className="w-20 px-2.5 py-1 rounded-full bg-[var(--bento-surface)] text-right tabular-nums"
                          />
                        </div>
                      )}

                      {selectedNode.type === "worker" && (
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[var(--bento-muted)]">
                            Rate Limit
                          </span>
                          <input
                            type="number"
                            min={500}
                            max={25000}
                            step={500}
                            value={selectedNode.properties.rateLimitRps ?? 10000}
                            onChange={(e) =>
                              updateNodeProperty(
                                selectedNode.id,
                                "rateLimitRps",
                                Math.max(500, Number(e.target.value))
                              )
                            }
                            className="w-20 px-2.5 py-1 rounded-full bg-[var(--bento-surface)] text-right tabular-nums"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <div className="pt-3 border-t border-[var(--bento-border)]">
                    <button
                      type="button"
                      onClick={removeSelected}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#EF4444]/10 hover:bg-[#EF4444]/20 text-xs font-medium text-[#DC2626] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove Component
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <Sliders className="h-3.5 w-3.5 text-[#1F8A4C]" />
                      Workload Configuration
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-[var(--bento-muted)]">
                          Incoming RPS
                        </span>
                        <span className="font-semibold tabular-nums">
                          {workload.incomingRps.toLocaleString()} rps
                        </span>
                      </div>
                      <input
                        type="range"
                        min={500}
                        max={20000}
                        step={500}
                        value={workload.incomingRps}
                        onChange={(e) =>
                          setWorkload((w) => ({
                            ...w,
                            incomingRps: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-[#1F8A4C]"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-[var(--bento-muted)]">
                          Read / Write
                        </span>
                        <span className="font-semibold tabular-nums">
                          {Math.round(workload.readWriteRatio * 100)}% /{" "}
                          {100 - Math.round(workload.readWriteRatio * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={Math.round(workload.readWriteRatio * 100)}
                        onChange={(e) =>
                          setWorkload((w) => ({
                            ...w,
                            readWriteRatio: Number(e.target.value) / 100,
                          }))
                        }
                        className="w-full accent-[#1F8A4C]"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { label: "Read 95/5", ratio: 0.95 },
                        { label: "Mix 70/30", ratio: 0.7 },
                        { label: "Write 20/80", ratio: 0.2 },
                      ].map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() =>
                            setWorkload((w) => ({
                              ...w,
                              readWriteRatio: p.ratio,
                            }))
                          }
                          className="px-2 py-1 rounded-full bg-[var(--bento-surface)] hover:bg-[#B8F23C] hover:text-[#111827] text-[11px] font-medium cursor-pointer"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {selectedEdgeId && (
                    <div className="pt-3 border-t border-[var(--bento-border)]">
                      <button
                        type="button"
                        onClick={removeSelected}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#EF4444]/10 text-xs font-medium text-[#DC2626] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove Selected Edge
                      </button>
                    </div>
                  )}

                  <div className="pt-3 border-t border-[var(--bento-border)] space-y-1 text-xs text-[var(--bento-muted)]">
                    <div className="font-semibold text-[var(--bento-text)]">
                      Inspector Tip
                    </div>
                    <p className="leading-relaxed">
                      Click any node on the canvas to configure replicas,
                      capacity, latency, and caching settings.
                    </p>
                  </div>
                </>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* Bottom Telemetry Strip & Collapsible Analytics Drawer */}
      <div className="border-t border-[var(--bento-border)] bg-[var(--bento-card)]">
        <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
            <div>
              <span className="text-[var(--bento-muted)] mr-1.5">Throughput:</span>
              <span className="font-semibold text-[#16A34A]">
                {latest ? `${latest.throughputRps.toLocaleString()} rps` : "—"}
              </span>
            </div>
            <div>
              <span className="text-[var(--bento-muted)] mr-1.5">Avg:</span>
              <span className="font-semibold">
                {latest ? `${latest.avgLatencyMs} ms` : "—"}
              </span>
            </div>
            <div title={DOCUMENTED_P95_METHOD}>
              <span className="text-[var(--bento-muted)] mr-1.5">Est. p95:</span>
              <span className="font-semibold text-[#0284C7] dark:text-[#38BDF8]">
                {latest ? `${latest.p95LatencyMs} ms` : "—"}
              </span>
            </div>
            <div>
              <span className="text-[var(--bento-muted)] mr-1.5">Errors:</span>
              <span
                className={`font-semibold ${
                  latest && latest.errorRatePercent > 0
                    ? "text-[#DC2626]"
                    : "text-[#16A34A]"
                }`}
              >
                {latest ? `${latest.errorRatePercent}%` : "—"}
              </span>
            </div>
            <div>
              <span className="text-[var(--bento-muted)] mr-1.5">Queue:</span>
              <span className="font-semibold text-[#D97706]">
                {latest ? latest.queueDepth.toLocaleString() : "—"}
              </span>
            </div>
            <div>
              <span className="text-[var(--bento-muted)] mr-1.5">Dropped:</span>
              <span
                className={`font-semibold ${
                  latest && latest.droppedRequests > 0 ? "text-[#DC2626]" : ""
                }`}
              >
                {latest ? latest.droppedRequests.toLocaleString() : "—"}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setBottomDrawerOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--bento-surface)] text-xs font-medium cursor-pointer"
          >
            <Activity className="h-3.5 w-3.5 text-[#1F8A4C] dark:text-[#B8F23C]" />
            <span>Diagnostics &amp; Charts</span>
            {bottomDrawerOpen ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {bottomDrawerOpen && (
          <div className="p-4 border-t border-[var(--bento-border)] bg-[var(--bento-shell)] grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <AlertTriangle className="h-3.5 w-3.5 text-[#D97706]" />
                Bottlenecks &amp; Validation
              </div>
              {validation.issues.length === 0 &&
              bottlenecks.length === 0 &&
              diagnostics.length === 0 ? (
                <div className="flex items-center gap-2 text-xs text-[#16A34A]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>No active bottlenecks or validation errors.</span>
                </div>
              ) : (
                <div className="space-y-1.5 max-h-44 overflow-y-auto text-xs">
                  {validation.issues.map((issue, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-2xl border border-[#F59E0B]/30 bg-[#F59E0B]/10"
                    >
                      {issue.message}
                    </div>
                  ))}
                  {diagnostics.map((d, idx) => (
                    <div
                      key={idx}
                      className={`p-2.5 rounded-2xl border ${
                        d.type === "error"
                          ? "border-[#EF4444]/40 bg-[#EF4444]/10"
                          : d.type === "warning"
                          ? "border-[#F59E0B]/40 bg-[#F59E0B]/10"
                          : "border-[#22C55E]/40 bg-[#22C55E]/10"
                      }`}
                    >
                      <div className="font-semibold">{d.title}</div>
                      <div className="text-[var(--bento-muted)]">{d.reason}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Sparkles className="h-3.5 w-3.5 text-[#1F8A4C]" />
                Recommendations
              </div>
              <ul className="space-y-1.5 text-xs max-h-44 overflow-y-auto">
                {recommendations.length === 0 ? (
                  <li className="text-[var(--bento-muted)]">
                    Run simulation to generate architectural recommendations.
                  </li>
                ) : (
                  recommendations.map((rec) => (
                    <li
                      key={rec}
                      className="p-2.5 rounded-2xl bg-[var(--bento-card)] border border-[var(--bento-border)]"
                    >
                      {rec}
                    </li>
                  ))
                )}
              </ul>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold">Simulation History</div>
              <div className="h-40 rounded-2xl bg-[var(--bento-card)] border border-[var(--bento-border)] p-2">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={history}>
                    <CartesianGrid
                      stroke={
                        isDark ? "rgba(255,255,255,0.08)" : "rgba(17,24,39,0.08)"
                      }
                      strokeDasharray="3 3"
                    />
                    <XAxis
                      dataKey="tick"
                      stroke={isDark ? "#9CA3AF" : "#6B7280"}
                      fontSize={10}
                    />
                    <YAxis
                      stroke={isDark ? "#9CA3AF" : "#6B7280"}
                      fontSize={10}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? "#16191C" : "#FFFFFF",
                        borderColor: "var(--bento-border)",
                        borderRadius: "12px",
                        fontSize: "11px",
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="throughputRps"
                      name="Throughput"
                      stroke="#1F8A4C"
                      dot={false}
                      strokeWidth={2}
                    />
                    <Line
                      type="monotone"
                      dataKey="avgLatencyMs"
                      name="Avg ms"
                      stroke="#0284C7"
                      dot={false}
                      strokeWidth={1.5}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
