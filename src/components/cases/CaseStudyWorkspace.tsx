"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Cpu,
  Eye,
  Hammer,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Sparkles,
  StepForward,
  Wrench,
} from "lucide-react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import type { SystemDesignCase } from "@/lib/cases/types";
import type {
  FailureInjection,
  SimulationState,
  SystemEdgeConfig,
  SystemNodeConfig,
  TickMetrics,
  WorkloadConfig,
} from "@/lib/simulation/types";
import { validateArchitecture } from "@/lib/simulation/validator";
import {
  compareArchitectures,
  createInitialSimulationState,
  detectBottlenecks,
  DOCUMENTED_P95_METHOD,
  generateRecommendations,
  stepSimulation,
} from "@/lib/simulation/engine";
import { useAppTheme } from "@/components/ui/ThemeProvider";
import { Badge, Panel, difficultyToVariant } from "@/components/ui/Primitives";
import { CaseArchitectureDiagram } from "./CaseArchitectureDiagram";
import { InteractiveArchitectureBuilder } from "@/components/builder/InteractiveArchitectureBuilder";

function cloneNodes(nodes: SystemNodeConfig[]): SystemNodeConfig[] {
  return nodes.map((n) => ({
    ...n,
    position: { ...n.position },
    properties: { ...n.properties },
  }));
}

type InspectorTab = "workload" | "component" | "failures";
type DetailsTab = "specs" | "lessons";

export function CaseStudyWorkspace({
  caseStudy,
}: {
  caseStudy: SystemDesignCase;
}) {
  const { isDark } = useAppTheme();
  const [mode, setMode] = useState<"explore" | "build">("explore");
  const [buildHintLevel, setBuildHintLevel] = useState<number>(0);
  const [revealRefInBuild, setRevealRefInBuild] = useState(false);
  const [preset, setPreset] = useState<"baseline" | "optimized">("baseline");
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("workload");
  const [detailsTab, setDetailsTab] = useState<DetailsTab>("specs");

  const [nodes, setNodes] = useState<SystemNodeConfig[]>(() =>
    cloneNodes(caseStudy.baselineArchitecture.nodes)
  );
  const [edges, setEdges] = useState<SystemEdgeConfig[]>(
    caseStudy.baselineArchitecture.edges
  );
  const [workload, setWorkload] = useState<WorkloadConfig>(() => ({
    ...caseStudy.defaultWorkload,
  }));
  const [failure, setFailure] = useState<FailureInjection>({
    failedNodeIds: [],
    cacheDisabled: false,
    addedLatencyMs: 0,
    providerFailureRate: 0,
    spikeActive: false,
  });

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    caseStudy.baselineArchitecture.nodes[2]?.id ?? null
  );
  const [running, setRunning] = useState(false);
  const [simState, setSimState] = useState<SimulationState>(() =>
    createInitialSimulationState(caseStudy.baselineArchitecture.nodes)
  );
  const [history, setHistory] = useState<TickMetrics[]>(() => {
    const init = createInitialSimulationState(
      caseStudy.baselineArchitecture.nodes
    );
    const first = stepSimulation(
      caseStudy.baselineArchitecture.nodes,
      caseStudy.baselineArchitecture.edges,
      caseStudy.defaultWorkload,
      { failedNodeIds: [] },
      init
    );
    return [first.metrics];
  });

  const advanceTick = useCallback(() => {
    setSimState((prev) => {
      const { nextState, metrics } = stepSimulation(
        nodes,
        edges,
        workload,
        failure,
        prev
      );
      setHistory((h) => [...h.slice(-29), metrics]);
      return nextState;
    });
  }, [nodes, edges, workload, failure]);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(advanceTick, 800);
    return () => clearInterval(timer);
  }, [running, advanceTick]);

  const loadPreset = (modeArg: "baseline" | "optimized") => {
    setRunning(false);
    setPreset(modeArg);
    const arch =
      modeArg === "baseline"
        ? caseStudy.baselineArchitecture
        : caseStudy.optimizedArchitecture;
    const nextNodes = cloneNodes(arch.nodes);
    setNodes(nextNodes);
    setEdges(arch.edges);
    setSelectedNodeId(nextNodes[2]?.id ?? nextNodes[0]?.id ?? null);
    const init = createInitialSimulationState(nextNodes);
    const first = stepSimulation(nextNodes, arch.edges, workload, failure, init);
    setSimState(first.nextState);
    setHistory([first.metrics]);
  };

  const handleReset = () => {
    setRunning(false);
    setFailure({
      failedNodeIds: [],
      cacheDisabled: false,
      addedLatencyMs: 0,
      providerFailureRate: 0,
      spikeActive: false,
    });
    setWorkload({ ...caseStudy.defaultWorkload });
    const arch =
      preset === "baseline"
        ? caseStudy.baselineArchitecture
        : caseStudy.optimizedArchitecture;
    const nextNodes = cloneNodes(arch.nodes);
    setNodes(nextNodes);
    setEdges(arch.edges);
    const init = createInitialSimulationState(nextNodes);
    const first = stepSimulation(
      nextNodes,
      arch.edges,
      caseStudy.defaultWorkload,
      { failedNodeIds: [] },
      init
    );
    setSimState(first.nextState);
    setHistory([first.metrics]);
  };

  const handleSelectNode = (nodeId: string) => {
    setSelectedNodeId(nodeId);
    setInspectorTab("component");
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

  const toggleNodeFailure = (nodeId: string) => {
    setFailure((prev) => {
      const exists = prev.failedNodeIds.includes(nodeId);
      return {
        ...prev,
        failedNodeIds: exists
          ? prev.failedNodeIds.filter((id) => id !== nodeId)
          : [...prev.failedNodeIds, nodeId],
      };
    });
  };

  const applyFailureScenario = (scenarioId: string) => {
    const found = caseStudy.failureScenarios.find((s) => s.id === scenarioId);
    if (!found) return;
    setFailure({
      failedNodeIds: [...found.injection.failedNodeIds],
      cacheDisabled: found.injection.cacheDisabled ?? false,
      addedLatencyMs: found.injection.addedLatencyMs ?? 0,
      providerFailureRate: found.injection.providerFailureRate ?? 0,
      spikeActive: found.injection.spikeActive ?? false,
    });
  };

  const latest = history[history.length - 1];
  const validation = useMemo(
    () => validateArchitecture(nodes, edges),
    [nodes, edges]
  );
  const bottlenecks = useMemo(
    () => (latest ? detectBottlenecks(nodes, latest) : []),
    [nodes, latest]
  );
  const recommendations = useMemo(
    () => (latest ? generateRecommendations(nodes, latest) : []),
    [nodes, latest]
  );
  const comparison = useMemo(
    () =>
      compareArchitectures(
        caseStudy.baselineArchitecture.nodes,
        caseStudy.baselineArchitecture.edges,
        caseStudy.optimizedArchitecture.nodes,
        caseStudy.optimizedArchitecture.edges,
        workload,
        failure
      ),
    [caseStudy, workload, failure]
  );

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? null;

  const comparisonChartData = [
    {
      metric: "Throughput",
      Baseline: comparison.baseline.throughputRps,
      Optimized: comparison.optimized.throughputRps,
    },
    {
      metric: "Avg ms",
      Baseline: comparison.baseline.avgLatencyMs,
      Optimized: comparison.optimized.avgLatencyMs,
    },
    {
      metric: "p95 ms",
      Baseline: comparison.baseline.p95LatencyMs,
      Optimized: comparison.optimized.p95LatencyMs,
    },
    {
      metric: "DB Load",
      Baseline: comparison.baseline.dbLoadRps,
      Optimized: comparison.optimized.dbLoadRps,
    },
  ];

  const activeFailureCount =
    failure.failedNodeIds.length +
    (failure.cacheDisabled ? 1 : 0) +
    (failure.addedLatencyMs ? 1 : 0) +
    (failure.providerFailureRate ? 1 : 0) +
    (failure.spikeActive ? 1 : 0);

  return (
    <div className="space-y-5">
      {/* Header + Mode Switcher + Transport */}
      <Panel className="p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <Link
              href="/cases"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--bento-muted)] hover:text-[var(--bento-text)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Case Studies
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight">
                {caseStudy.title}
              </h1>
              <Badge variant={difficultyToVariant(caseStudy.difficulty)}>
                {caseStudy.difficulty}
              </Badge>
              <span className="text-xs font-mono text-[var(--bento-muted)]">
                Tick #{simState.tick}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--bento-muted)] max-w-3xl">
              {caseStudy.problemStatement}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex rounded-full bg-[var(--bento-surface)] p-1">
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setMode("build");
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                  mode === "build"
                    ? "bg-[var(--bento-dark-pill)] text-white"
                    : "text-[var(--bento-muted)] hover:text-[var(--bento-text)]"
                }`}
              >
                <Hammer className="h-3.5 w-3.5" /> Build Mode
              </button>
              <button
                type="button"
                onClick={() => setMode("explore")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                  mode === "explore"
                    ? "bg-[var(--bento-dark-pill)] text-white"
                    : "text-[var(--bento-muted)] hover:text-[var(--bento-text)]"
                }`}
              >
                <Eye className="h-3.5 w-3.5" /> Explore Mode
              </button>
            </div>

            {mode === "explore" && (
              <>
                <div className="inline-flex rounded-full bg-[var(--bento-surface)] p-1">
                  <button
                    type="button"
                    onClick={() => loadPreset("baseline")}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer ${
                      preset === "baseline"
                        ? "bg-[var(--bento-card)] shadow-sm text-[var(--bento-text)]"
                        : "text-[var(--bento-muted)]"
                    }`}
                  >
                    Baseline
                  </button>
                  <button
                    type="button"
                    onClick={() => loadPreset("optimized")}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer ${
                      preset === "optimized"
                        ? "bg-[#22C55E]/20 text-[#15803D] dark:text-[#4ADE80]"
                        : "text-[var(--bento-muted)]"
                    }`}
                  >
                    Optimized
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setRunning((r) => !r)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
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
                      <Play className="h-3.5 w-3.5 fill-current" /> Run
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={advanceTick}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-[var(--bento-surface)] text-xs font-medium cursor-pointer"
                >
                  <StepForward className="h-3.5 w-3.5" /> Step
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-[var(--bento-surface)] text-xs font-medium text-[var(--bento-muted)] hover:text-[var(--bento-text)] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset
                </button>
              </>
            )}
          </div>
        </div>
      </Panel>

      {mode === "build" ? (
        <div className="space-y-5">
          <Panel className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-[var(--bento-surface)] p-4 space-y-1.5">
              <div className="text-xs font-semibold">
                Build Mode Requirements (
                {caseStudy.defaultWorkload.incomingRps.toLocaleString()} RPS)
              </div>
              <ul className="space-y-1 text-xs text-[var(--bento-muted)]">
                {caseStudy.nonFunctionalRequirements.map((r) => (
                  <li key={r}>• {r}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl bg-[var(--bento-surface)] p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D97706]">
                  <Lightbulb className="h-3.5 w-3.5" />
                  Guided Hints ({buildHintLevel}/{caseStudy.optimizationTips.length})
                </span>
                <div className="flex items-center gap-2">
                  {buildHintLevel < caseStudy.optimizationTips.length && (
                    <button
                      type="button"
                      onClick={() => setBuildHintLevel((l) => l + 1)}
                      className="px-3 py-1 rounded-full bg-[var(--bento-card)] border border-[var(--bento-border)] text-xs font-medium cursor-pointer"
                    >
                      Next Hint
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setRevealRefInBuild((r) => !r)}
                    className="px-3 py-1 rounded-full bg-[var(--bento-card)] border border-[var(--bento-border)] text-xs font-medium text-[#1F8A4C] dark:text-[#B8F23C] cursor-pointer"
                  >
                    {revealRefInBuild ? "Hide Reference" : "Reveal Reference"}
                  </button>
                </div>
              </div>
              {buildHintLevel > 0 && (
                <ul className="space-y-1.5 text-xs">
                  {caseStudy.optimizationTips
                    .slice(0, buildHintLevel)
                    .map((tip, i) => (
                      <li
                        key={tip}
                        className="p-2.5 rounded-xl bg-[var(--bento-card)] border border-[#F59E0B]/30"
                      >
                        <span className="font-semibold text-[#D97706]">
                          Hint {i + 1}:{" "}
                        </span>
                        {tip}
                      </li>
                    ))}
                </ul>
              )}
              {revealRefInBuild && (
                <div className="p-3 rounded-xl bg-[#22C55E]/10 border border-[#22C55E]/30 text-xs tabular-nums">
                  Reference: {caseStudy.optimizedArchitecture.label} — Throughput:{" "}
                  {comparison.optimized.throughputRps.toLocaleString()} rps, Avg:{" "}
                  {comparison.optimized.avgLatencyMs}ms, Errors:{" "}
                  {comparison.optimized.errorRatePercent}%
                </div>
              )}
            </div>
          </Panel>

          <InteractiveArchitectureBuilder
            initialNodes={[]}
            initialEdges={[]}
            initialWorkload={caseStudy.defaultWorkload}
            enablePersistence={false}
          />
        </div>
      ) : (
        <>
          {/* Live Telemetry Strip */}
          {latest && (
            <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {[
                {
                  label: "Throughput",
                  value: `${latest.throughputRps.toLocaleString()} rps`,
                  tone: "text-[#16A34A]",
                },
                {
                  label: "Avg Latency",
                  value: `${latest.avgLatencyMs} ms`,
                  tone: "",
                },
                {
                  label: "Est. p95",
                  value: `${latest.p95LatencyMs} ms`,
                  tone: "text-[#0284C7] dark:text-[#38BDF8]",
                  title: DOCUMENTED_P95_METHOD,
                },
                {
                  label: "Error Rate",
                  value: `${latest.errorRatePercent}%`,
                  tone:
                    latest.errorRatePercent > 0
                      ? "text-[#DC2626]"
                      : "text-[#16A34A]",
                },
                {
                  label: "Queue Depth",
                  value: latest.queueDepth.toLocaleString(),
                  tone: "text-[#D97706]",
                },
                {
                  label: "Dropped",
                  value: latest.droppedRequests.toLocaleString(),
                  tone: latest.droppedRequests > 0 ? "text-[#DC2626]" : "",
                },
                {
                  label: "DB / Origin",
                  value: `${(
                    latest.dbLoadRps + latest.originLoadRps
                  ).toLocaleString()} rps`,
                  tone: "",
                },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  title={kpi.title}
                  className="bento-card p-3.5 space-y-1"
                >
                  <div className="text-[11px] text-[var(--bento-muted)]">
                    {kpi.label}
                  </div>
                  <div
                    className={`text-base font-semibold tabular-nums ${kpi.tone}`}
                  >
                    {kpi.value}
                  </div>
                </div>
              ))}
            </section>
          )}

          {/* Architecture Canvas + Docked Inspector */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Panel className="lg:col-span-8 p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold">
                  Topology Canvas · Click any node to configure
                </span>
                <Badge variant={validation.valid ? "ok" : "crit"}>
                  {validation.valid ? "Connections Valid" : "Invalid Connections"}
                </Badge>
              </div>

              <CaseArchitectureDiagram
                nodes={nodes}
                edges={edges}
                nodeMetrics={latest?.nodeMetrics}
                selectedNodeId={selectedNodeId}
                onSelectNode={handleSelectNode}
                running={running}
              />

              <p className="text-[11px] text-[var(--bento-muted)]">
                p95 estimate method: {DOCUMENTED_P95_METHOD}
              </p>
            </Panel>

            <Panel className="lg:col-span-4 overflow-hidden flex flex-col">
              <div className="grid grid-cols-3 border-b border-[var(--bento-border)] bg-[var(--bento-surface)]/50">
                {(
                  [
                    { id: "workload", label: "Workload", icon: Sliders },
                    { id: "component", label: "Node", icon: Wrench },
                    { id: "failures", label: "Failures", icon: ShieldAlert },
                  ] as const
                ).map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setInspectorTab(t.id)}
                      className={`flex items-center justify-center gap-1.5 py-3 text-xs font-medium cursor-pointer border-b-2 ${
                        inspectorTab === t.id
                          ? "border-[#1F8A4C] text-[var(--bento-text)] bg-[var(--bento-card)]"
                          : "border-transparent text-[var(--bento-muted)]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {t.label}
                      {t.id === "failures" && activeFailureCount > 0 && (
                        <span className="px-1.5 rounded-full bg-[#EF4444]/15 text-[#DC2626] text-[10px]">
                          {activeFailureCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="p-4 flex-1 space-y-4">
                {inspectorTab === "workload" && (
                  <div className="space-y-4">
                    <div>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-[var(--bento-muted)]">
                          Incoming Traffic
                        </span>
                        <span className="font-semibold tabular-nums">
                          {workload.incomingRps.toLocaleString()} RPS
                        </span>
                      </div>
                      <input
                        type="range"
                        min={500}
                        max={25000}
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
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-[var(--bento-muted)]">
                          Read / Write Mix
                        </span>
                        <span className="font-semibold tabular-nums">
                          {Math.round(workload.readWriteRatio * 100)}% Read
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

                    {workload.processingDelayMs !== undefined && (
                      <div>
                        <div className="flex justify-between text-xs mb-1.5">
                          <span className="text-[var(--bento-muted)]">
                            Processing Delay
                          </span>
                          <span className="font-semibold text-[#D97706] tabular-nums">
                            {workload.processingDelayMs} ms
                          </span>
                        </div>
                        <input
                          type="range"
                          min={10}
                          max={160}
                          step={5}
                          value={workload.processingDelayMs}
                          onChange={(e) =>
                            setWorkload((w) => ({
                              ...w,
                              processingDelayMs: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-[#F59E0B]"
                        />
                      </div>
                    )}

                    <div className="pt-3 border-t border-[var(--bento-border)] flex flex-wrap gap-1.5">
                      {caseStudy.concepts.map((c) => (
                        <span
                          key={c}
                          className="px-2.5 py-0.5 rounded-full bg-[var(--bento-surface)] text-[11px] text-[var(--bento-muted)]"
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {inspectorTab === "component" && (
                  <div className="space-y-4">
                    {!selectedNode || selectedNode.type === "client" ? (
                      <p className="text-xs text-[var(--bento-muted)]">
                        Click a server, cache, queue, database, or worker node on
                        the canvas to configure its properties.
                      </p>
                    ) : (
                      <>
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-sm font-semibold">
                              {selectedNode.label}
                            </div>
                            <div className="text-[11px] uppercase text-[var(--bento-muted)]">
                              {selectedNode.type.replace("_", " ")}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleNodeFailure(selectedNode.id)}
                            className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer ${
                              failure.failedNodeIds.includes(selectedNode.id)
                                ? "bg-[#EF4444]/15 text-[#DC2626]"
                                : "bg-[var(--bento-surface)] text-[var(--bento-muted)]"
                            }`}
                          >
                            {failure.failedNodeIds.includes(selectedNode.id)
                              ? "Restore Node"
                              : "Fail Node"}
                          </button>
                        </div>

                        <div className="flex items-center justify-between text-xs pt-2 border-t border-[var(--bento-border)]">
                          <span className="text-[var(--bento-muted)]">
                            Replicas
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                updateNodeProperty(
                                  selectedNode.id,
                                  "replicas",
                                  Math.max(1, selectedNode.properties.replicas - 1)
                                )
                              }
                              className="w-7 h-7 rounded-full bg-[var(--bento-surface)] cursor-pointer"
                            >
                              -
                            </button>
                            <span className="w-6 text-center font-semibold tabular-nums">
                              {selectedNode.properties.replicas}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateNodeProperty(
                                  selectedNode.id,
                                  "replicas",
                                  Math.min(12, selectedNode.properties.replicas + 1)
                                )
                              }
                              className="w-7 h-7 rounded-full bg-[var(--bento-surface)] cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        {selectedNode.type === "cache" && (
                          <div>
                            <div className="flex justify-between text-xs mb-1.5">
                              <span className="text-[var(--bento-muted)]">
                                Cache Hit Ratio
                              </span>
                              <span className="font-semibold text-[#16A34A] tabular-nums">
                                {Math.round(
                                  (selectedNode.properties.cacheHitRatio ?? 0) *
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
                                (selectedNode.properties.cacheHitRatio ?? 0) *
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
                          <div className="space-y-3">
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
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-[var(--bento-muted)]">
                                Read Replicas
                              </span>
                              <input
                                type="number"
                                min={0}
                                max={6}
                                value={selectedNode.properties.readReplicaCount ?? 0}
                                onChange={(e) =>
                                  updateNodeProperty(
                                    selectedNode.id,
                                    "readReplicaCount",
                                    Math.max(0, Number(e.target.value))
                                  )
                                }
                                className="w-16 px-2.5 py-1 rounded-full bg-[var(--bento-surface)] text-right tabular-nums"
                              />
                            </div>
                          </div>
                        )}

                        {selectedNode.type === "worker" && (
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[var(--bento-muted)]">
                              Rate Limit (RPS)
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
                              className="w-24 px-2.5 py-1 rounded-full bg-[var(--bento-surface)] text-right tabular-nums"
                            />
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {inspectorTab === "failures" && (
                  <div className="space-y-2.5">
                    {caseStudy.failureScenarios.map((sc) => (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => applyFailureScenario(sc.id)}
                        className="w-full text-left p-3 rounded-2xl bg-[var(--bento-surface)] hover:ring-1 hover:ring-[#EF4444]/60 transition-all cursor-pointer"
                      >
                        <div className="text-xs font-semibold">{sc.label}</div>
                        <div className="text-[11px] text-[var(--bento-muted)] mt-0.5">
                          {sc.description}
                        </div>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setFailure({
                          failedNodeIds: [],
                          cacheDisabled: false,
                          addedLatencyMs: 0,
                          providerFailureRate: 0,
                          spikeActive: false,
                        })
                      }
                      className="w-full py-2 rounded-full bg-[var(--bento-surface)] text-xs font-medium text-[var(--bento-muted)] hover:text-[var(--bento-text)] cursor-pointer"
                    >
                      Clear All Injected Failures
                    </button>
                  </div>
                )}
              </div>
            </Panel>
          </div>

          {/* Live Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Panel className="p-5">
              <div className="flex items-center gap-2 mb-3">
                <Activity className="h-4 w-4 text-[#1F8A4C] dark:text-[#B8F23C]" />
                <h2 className="text-sm font-semibold">
                  Throughput vs Incoming RPS
                </h2>
              </div>
              <div className="h-52">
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
                      fontSize={11}
                    />
                    <YAxis
                      stroke={isDark ? "#9CA3AF" : "#6B7280"}
                      fontSize={11}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? "#16191C" : "#FFFFFF",
                        borderColor: "var(--bento-border)",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="incomingRps"
                      name="Incoming RPS"
                      stroke={isDark ? "#9CA3AF" : "#6B7280"}
                      dot={false}
                      strokeWidth={1.5}
                    />
                    <Line
                      type="monotone"
                      dataKey="throughputRps"
                      name="Throughput RPS"
                      stroke="#1F8A4C"
                      dot={false}
                      strokeWidth={2.2}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Panel>

            <Panel className="p-5">
              <div className="flex items-center gap-2 mb-3">
                <Cpu className="h-4 w-4 text-[#D97706]" />
                <h2 className="text-sm font-semibold">
                  Latency (Avg &amp; Est. p95) &amp; Queue Depth
                </h2>
              </div>
              <div className="h-52">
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
                      fontSize={11}
                    />
                    <YAxis
                      stroke={isDark ? "#9CA3AF" : "#6B7280"}
                      fontSize={11}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? "#16191C" : "#FFFFFF",
                        borderColor: "var(--bento-border)",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="avgLatencyMs"
                      name="Avg Latency (ms)"
                      stroke="#0284C7"
                      dot={false}
                      strokeWidth={2}
                    />
                    <Line
                      type="monotone"
                      dataKey="p95LatencyMs"
                      name="Est. p95 (ms)"
                      stroke="#D97706"
                      dot={false}
                      strokeWidth={1.5}
                    />
                    <Line
                      type="monotone"
                      dataKey="queueDepth"
                      name="Queue Depth"
                      stroke="#DC2626"
                      dot={false}
                      strokeWidth={1.5}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>

          {/* Bottlenecks & Recommendations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Panel className="p-5 space-y-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-[#D97706]" />
                <h2 className="text-sm font-semibold">Bottleneck Detection</h2>
              </div>
              {bottlenecks.length === 0 ? (
                <div className="flex items-center gap-2 text-xs text-[#16A34A] bg-[#22C55E]/10 rounded-2xl p-3">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  All components operating within nominal capacity.
                </div>
              ) : (
                <div className="space-y-2">
                  {bottlenecks.map((b) => (
                    <div
                      key={b.nodeId}
                      className={`p-3 rounded-2xl border text-xs ${
                        b.severity === "critical"
                          ? "border-[#EF4444]/40 bg-[#EF4444]/10"
                          : "border-[#F59E0B]/40 bg-[#F59E0B]/10"
                      }`}
                    >
                      <span className="font-semibold">{b.label}: </span>
                      {b.reason}
                    </div>
                  ))}
                </div>
              )}
            </Panel>

            <Panel className="p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#1F8A4C] dark:text-[#B8F23C]" />
                <h2 className="text-sm font-semibold">
                  Optimization Recommendations
                </h2>
              </div>
              <ul className="space-y-2 text-xs">
                {recommendations.map((rec) => (
                  <li
                    key={rec}
                    className="p-3 rounded-2xl bg-[var(--bento-surface)]"
                  >
                    {rec}
                  </li>
                ))}
              </ul>
            </Panel>
          </div>

          {/* Before-and-After Comparison + Requirements & Lessons */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Panel className="lg:col-span-7 p-5 space-y-4">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#1F8A4C] dark:text-[#B8F23C]" />
                <h2 className="text-sm font-semibold">
                  Baseline vs Optimized ({workload.incomingRps.toLocaleString()}{" "}
                  RPS)
                </h2>
              </div>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={comparisonChartData}>
                    <CartesianGrid
                      stroke={
                        isDark ? "rgba(255,255,255,0.08)" : "rgba(17,24,39,0.08)"
                      }
                      strokeDasharray="3 3"
                    />
                    <XAxis
                      dataKey="metric"
                      stroke={isDark ? "#9CA3AF" : "#6B7280"}
                      fontSize={11}
                    />
                    <YAxis
                      stroke={isDark ? "#9CA3AF" : "#6B7280"}
                      fontSize={11}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? "#16191C" : "#FFFFFF",
                        borderColor: "var(--bento-border)",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar
                      dataKey="Baseline"
                      fill="#1A1A1A"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="Optimized"
                      fill="#B8F23C"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs tabular-nums">
                <div className="p-3 rounded-2xl bg-[var(--bento-surface)]">
                  <div className="text-[11px] text-[var(--bento-muted)]">
                    Throughput
                  </div>
                  <div className="font-semibold text-[#16A34A]">
                    {comparison.throughputDeltaPercent >= 0 ? "+" : ""}
                    {comparison.throughputDeltaPercent}%
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-[var(--bento-surface)]">
                  <div className="text-[11px] text-[var(--bento-muted)]">
                    Avg Latency
                  </div>
                  <div className="font-semibold text-[#0284C7] dark:text-[#38BDF8]">
                    {comparison.avgLatencyDeltaPercent}%
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-[var(--bento-surface)]">
                  <div className="text-[11px] text-[var(--bento-muted)]">
                    Error Delta
                  </div>
                  <div className="font-semibold text-[#16A34A]">
                    {comparison.errorRateDeltaPoints} pts
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-[var(--bento-surface)]">
                  <div className="text-[11px] text-[var(--bento-muted)]">
                    DB Load
                  </div>
                  <div className="font-semibold text-[#16A34A]">
                    {comparison.dbLoadDeltaPercent}%
                  </div>
                </div>
              </div>
            </Panel>

            <Panel className="lg:col-span-5 overflow-hidden flex flex-col">
              <div className="grid grid-cols-2 border-b border-[var(--bento-border)] bg-[var(--bento-surface)]/50">
                <button
                  type="button"
                  onClick={() => setDetailsTab("specs")}
                  className={`flex items-center justify-center gap-1.5 py-3 text-xs font-medium cursor-pointer border-b-2 ${
                    detailsTab === "specs"
                      ? "border-[#1F8A4C] text-[var(--bento-text)] bg-[var(--bento-card)]"
                      : "border-transparent text-[var(--bento-muted)]"
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Requirements
                </button>
                <button
                  type="button"
                  onClick={() => setDetailsTab("lessons")}
                  className={`flex items-center justify-center gap-1.5 py-3 text-xs font-medium cursor-pointer border-b-2 ${
                    detailsTab === "lessons"
                      ? "border-[#1F8A4C] text-[var(--bento-text)] bg-[var(--bento-card)]"
                      : "border-transparent text-[var(--bento-muted)]"
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Key Lessons
                </button>
              </div>

              <div className="p-5 text-xs space-y-3">
                {detailsTab === "specs" ? (
                  <>
                    <div>
                      <div className="font-semibold mb-1">
                        Real-World Context
                      </div>
                      <ul className="space-y-1 text-[var(--bento-muted)]">
                        {caseStudy.realWorldRequirements.map((r) => (
                          <li key={r}>• {r}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className="font-semibold mb-1">Functional</div>
                      <ul className="space-y-1 text-[var(--bento-text)]">
                        {caseStudy.functionalRequirements.map((r) => (
                          <li key={r}>• {r}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className="font-semibold mb-1">Non-Functional</div>
                      <ul className="space-y-1 text-[var(--bento-muted)]">
                        {caseStudy.nonFunctionalRequirements.map((r) => (
                          <li key={r}>• {r}</li>
                        ))}
                      </ul>
                    </div>
                  </>
                ) : (
                  <ul className="space-y-2.5">
                    {caseStudy.keyLessons.map((lesson) => (
                      <li
                        key={lesson}
                        className="p-3 rounded-2xl bg-[var(--bento-surface)] leading-relaxed"
                      >
                        {lesson}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
