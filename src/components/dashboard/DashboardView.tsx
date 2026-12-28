"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Boxes,
  Check,
  Clock,
  Database,
  Filter,
  Gauge,
  Layers,
  MoreHorizontal,
  MoreVertical,
  Play,
  Plus,
  Search,
  Server,
  Trophy,
  Zap,
} from "lucide-react";
import type { DashboardData } from "@/lib/db/dashboard";
import { SYSTEM_DESIGN_CASES, getCaseBySlug } from "@/lib/cases/cases";
import { runSimulationTicks } from "@/lib/simulation/engine";
import { useAppTheme } from "@/components/ui/ThemeProvider";
import { Badge, ProgressBar, difficultyToVariant } from "@/components/ui/Primitives";
import {
  TrafficServedChart,
  useCountUp,
  type TrafficBucket,
} from "./BentoCharts";

type DifficultyFilter = "All" | "Beginner" | "Intermediate" | "Advanced";
type SimStatus = "Completed" | "In Progress" | "Failed";

interface SimulationRunRow {
  id: string;
  runId: string;
  scenario: string;
  caseSlug: string;
  peakRps: number;
  status: SimStatus;
  date: string;
}

const RECENT_SIM_RUNS: SimulationRunRow[] = [
  {
    id: "run-1",
    runId: "RUN_000076",
    scenario: "URL Shortener · Cache-Aside",
    caseSlug: "url-shortener",
    peakRps: 10240,
    status: "Completed",
    date: "07 Dec, 2026 06:15 PM",
  },
  {
    id: "run-2",
    runId: "RUN_000075",
    scenario: "E-Commerce · 3x Flash Sale",
    caseSlug: "e-commerce-platform",
    peakRps: 10500,
    status: "Failed",
    date: "07 Dec, 2026 04:40 PM",
  },
  {
    id: "run-3",
    runId: "RUN_000074",
    scenario: "Video Streaming · CDN Edge",
    caseSlug: "video-streaming",
    peakRps: 8000,
    status: "Completed",
    date: "07 Dec, 2026 02:10 PM",
  },
  {
    id: "run-4",
    runId: "RUN_000073",
    scenario: "Real-Time Chat · Queue Burst",
    caseSlug: "real-time-chat",
    peakRps: 8800,
    status: "In Progress",
    date: "06 Dec, 2026 09:15 PM",
  },
  {
    id: "run-5",
    runId: "RUN_000072",
    scenario: "Notification Delivery · Retry Pool",
    caseSlug: "notification-delivery",
    peakRps: 6000,
    status: "Completed",
    date: "06 Dec, 2026 11:30 AM",
  },
];

const CASE_ESTIMATED_MINUTES: Record<string, number> = {
  "url-shortener": 15,
  "real-time-chat": 20,
  "video-streaming": 18,
  "e-commerce-platform": 25,
  "notification-delivery": 22,
};

export function DashboardView({ data }: { data: DashboardData }) {
  const { isDark } = useAppTheme();
  const [greeting, setGreeting] = useState("Good evening, Sakthi");
  const [simSearch, setSimSearch] = useState("");
  const [simStatusFilter, setSimStatusFilter] = useState<SimStatus | "All">(
    "All"
  );
  const [selectedRunIds, setSelectedRunIds] = useState<string[]>(["run-4"]);
  const [showAllRuns, setShowAllRuns] = useState(false);
  const [difficultyFilter, setDifficultyFilter] =
    useState<DifficultyFilter>("All");

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting("Good morning, Sakthi");
    else if (hour < 17) setGreeting("Good afternoon, Sakthi");
    else setGreeting("Good evening, Sakthi");
  }, []);

  const { liveMetrics, chartBuckets } = useMemo(() => {
    const urlCase = getCaseBySlug("url-shortener") ?? SYSTEM_DESIGN_CASES[0];
    const optTicks = runSimulationTicks(
      urlCase.optimizedArchitecture.nodes,
      urlCase.optimizedArchitecture.edges,
      urlCase.defaultWorkload,
      { failedNodeIds: [] },
      3
    );
    const latest = optTicks[optTicks.length - 1];

    const buckets: TrafficBucket[] = [
      6000, 7500, 9000, 10000, 11500, 13000, 11000, 9500,
    ].map((rps, idx) => {
      const t = runSimulationTicks(
        urlCase.baselineArchitecture.nodes,
        urlCase.baselineArchitecture.edges,
        { ...urlCase.defaultWorkload, incomingRps: rps },
        { failedNodeIds: [] },
        2
      );
      const last = t[t.length - 1];
      return {
        bucket: `T${idx + 1}`,
        served: last.throughputRps,
        dropped: last.droppedRequests,
      };
    });

    return {
      liveMetrics: {
        throughputRps: latest.throughputRps,
        p95LatencyMs: latest.p95LatencyMs,
        cacheHitPercent: 92,
        errorRatePercent: latest.errorRatePercent,
      },
      chartBuckets: buckets,
    };
  }, []);

  const throughputDisplay = useCountUp(liveMetrics.throughputRps, 0);
  const p95Display = useCountUp(liveMetrics.p95LatencyMs, 1);
  const cacheDisplay = useCountUp(liveMetrics.cacheHitPercent, 0);
  const errorDisplay = useCountUp(liveMetrics.errorRatePercent, 1);

  const filteredRuns = useMemo(() => {
    return RECENT_SIM_RUNS.filter((r) => {
      const matchesQuery =
        !simSearch.trim() ||
        r.scenario.toLowerCase().includes(simSearch.toLowerCase()) ||
        r.runId.toLowerCase().includes(simSearch.toLowerCase());
      const matchesStatus =
        simStatusFilter === "All" || r.status === simStatusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [simSearch, simStatusFilter]);

  const visibleRuns = showAllRuns ? filteredRuns : filteredRuns.slice(0, 5);

  const filteredCases = useMemo(() => {
    if (difficultyFilter === "All") return SYSTEM_DESIGN_CASES;
    return SYSTEM_DESIGN_CASES.filter((c) => c.difficulty === difficultyFilter);
  }, [difficultyFilter]);

  const toggleRunSelect = (id: string) => {
    setSelectedRunIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const activeChallenge = data.challenges[0];
  const challengeHref = activeChallenge
    ? `/challenges/${activeChallenge.slug}`
    : "/challenges/build-url-shortener";

  const statusDotColor = (status: SimStatus) => {
    if (status === "Completed") return "bg-[#16A34A]";
    if (status === "In Progress") return "bg-[#D97706]";
    return "bg-[#DC2626]";
  };

  const cycleStatusFilter = () => {
    const order: (SimStatus | "All")[] = [
      "All",
      "Completed",
      "In Progress",
      "Failed",
    ];
    const next = order[(order.indexOf(simStatusFilter) + 1) % order.length];
    setSimStatusFilter(next);
  };

  return (
    <div className="space-y-5">
      {/* Greeting */}
      <section className="px-1">
        <h1 className="text-3xl sm:text-[38px] font-light tracking-tight leading-tight">
          {greeting}
        </h1>
        <p className="text-sm text-[var(--bento-muted)] mt-1">
          Stay on top of your simulations, track progress and spot bottlenecks.
        </p>
      </section>

      {/* ROW 1: Current Challenge + 2x2 Live Metrics + Traffic Served vs Dropped */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-4">
        <section
          id="saved-topologies"
          className="bento-card bento-card-interactive xl:col-span-4 p-5 sm:p-6 flex flex-col justify-between gap-5"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-[var(--bento-muted)]">
                Current Challenge
              </span>
              <Badge
                variant={difficultyToVariant(
                  activeChallenge?.difficulty ?? "Beginner"
                )}
              >
                {activeChallenge?.difficulty ?? "Beginner"}
              </Badge>
            </div>

            <h2 className="text-2xl sm:text-[26px] font-semibold tracking-tight leading-snug">
              {activeChallenge?.title ?? "Build a URL Shortener"}
            </h2>

            <div className="flex items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#22C55E]/15 text-[#15803D] dark:text-[#4ADE80] font-medium tabular-nums">
                <ArrowUpRight className="h-3 w-3" />
                {data.progress.completionPercent}%
              </span>
              <span className="text-[var(--bento-muted)]">
                {data.progress.passedChallenges}/{data.progress.totalChallenges}{" "}
                challenges passed
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <Link
                href={challengeHref}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#B8F23C] hover:bg-[#A7E22C] active:scale-[0.99] text-sm font-semibold text-[#111827] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8F23C] focus-visible:ring-offset-2"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Continue
              </Link>
              <Link
                href="/builder"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[var(--bento-surface)] hover:opacity-90 active:scale-[0.99] text-sm font-medium text-[var(--bento-text)] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8F23C] focus-visible:ring-offset-2"
              >
                <Boxes className="h-3.5 w-3.5" />
                Open Builder
              </Link>
            </div>
          </div>

          <div className="pt-4 border-t border-[var(--bento-border)] space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">
                Saved Topologies{" "}
                <span className="text-[var(--bento-muted)] font-normal">
                  | Total {data.recentDesigns.length}
                </span>
              </span>
              <Link
                href="/builder"
                className="text-xs font-medium text-[#1F8A4C] dark:text-[#B8F23C] hover:underline"
              >
                New +
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {data.recentDesigns.length === 0 ? (
                <Link
                  href="/builder"
                  className="col-span-full rounded-2xl bg-[var(--bento-surface)] p-3 text-xs text-[var(--bento-muted)] hover:opacity-90"
                >
                  No saved topologies yet. Open Builder to create one →
                </Link>
              ) : (
                data.recentDesigns.slice(0, 3).map((d, idx) => (
                  <Link
                    key={d.id}
                    href="/builder"
                    className="rounded-2xl bg-[var(--bento-surface)] p-2.5 flex flex-col justify-between gap-1.5 hover:opacity-90 transition-opacity"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-medium truncate">
                        {d.name}
                      </span>
                      <MoreVertical className="h-3 w-3 text-[var(--bento-muted)] shrink-0" />
                    </div>
                    <div className="text-xs font-semibold tabular-nums">
                      {d.nodeCount} nodes
                    </div>
                    <span
                      className={`text-[10px] font-medium ${
                        idx < 2 ? "text-[#16A34A]" : "text-[var(--bento-muted)]"
                      }`}
                    >
                      {idx < 2 ? "Active" : "Saved"}
                    </span>
                  </Link>
                ))
              )}
            </div>
          </div>
        </section>

        {/* Middle 2x2 Live Simulation Metric Tiles */}
        <section className="xl:col-span-4 grid grid-cols-2 gap-4">
          <div className="bento-card bento-card-interactive p-5 text-white bg-gradient-to-br from-[#1F8A4C] to-[#0B3D2A] border-transparent flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-white/90">
                Throughput
              </span>
              <span className="h-8 w-8 rounded-full bg-white/15 flex items-center justify-center">
                <Zap className="h-4 w-4 text-[#B8F23C]" />
              </span>
            </div>
            <div className="text-[28px] sm:text-[32px] font-semibold tabular-nums tracking-tight leading-none">
              {throughputDisplay}
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-white/15 text-[#B8F23C] font-medium tabular-nums">
                <ArrowUpRight className="h-3 w-3" /> 12%
              </span>
              <span className="text-white/75">this run</span>
            </div>
          </div>

          <div className="bento-card bento-card-interactive p-5 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[var(--bento-muted)]">
                Est. p95 Latency
              </span>
              <span className="h-8 w-8 rounded-full bg-[var(--bento-surface)] flex items-center justify-center">
                <Gauge className="h-4 w-4" />
              </span>
            </div>
            <div className="text-[28px] sm:text-[32px] font-semibold tabular-nums tracking-tight leading-none">
              {p95Display}
              <span className="text-base font-normal text-[var(--bento-muted)] ml-1">
                ms
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#22C55E]/15 text-[#15803D] dark:text-[#4ADE80] font-medium tabular-nums">
                <ArrowDownRight className="h-3 w-3" /> 18%
              </span>
              <span className="text-[var(--bento-muted)]">this run</span>
            </div>
          </div>

          <div className="bento-card bento-card-interactive p-5 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[var(--bento-muted)]">
                Cache Hit Ratio
              </span>
              <span className="h-8 w-8 rounded-full bg-[var(--bento-surface)] flex items-center justify-center">
                <Database className="h-4 w-4" />
              </span>
            </div>
            <div className="text-[28px] sm:text-[32px] font-semibold tabular-nums tracking-tight leading-none">
              {cacheDisplay}%
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#22C55E]/15 text-[#15803D] dark:text-[#4ADE80] font-medium tabular-nums">
                <ArrowUpRight className="h-3 w-3" /> 8%
              </span>
              <span className="text-[var(--bento-muted)]">this run</span>
            </div>
          </div>

          <div className="bento-card bento-card-interactive p-5 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[var(--bento-muted)]">
                Error Rate
              </span>
              <span className="h-8 w-8 rounded-full bg-[var(--bento-surface)] flex items-center justify-center">
                <AlertCircle className="h-4 w-4" />
              </span>
            </div>
            <div className="text-[28px] sm:text-[32px] font-semibold tabular-nums tracking-tight leading-none">
              {errorDisplay}%
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#EF4444]/15 text-[#B91C1C] dark:text-[#F87171] font-medium tabular-nums">
                <ArrowDownRight className="h-3 w-3" /> 4%
              </span>
              <span className="text-[var(--bento-muted)]">this run</span>
            </div>
          </div>
        </section>

        {/* Right Card: Traffic Served vs Dropped */}
        <section className="bento-card bento-card-interactive md:col-span-2 xl:col-span-4 p-5 sm:p-6 flex flex-col justify-between gap-3">
          <div>
            <h2 className="text-lg font-medium">Traffic Served vs Dropped</h2>
            <div className="flex items-center justify-between gap-2 mt-1">
              <span className="text-xs text-[var(--bento-muted)]">
                URL Shortener load buckets (RPS)
              </span>
              <div className="flex items-center gap-3 text-xs">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#B8F23C]" />
                  Served
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#1A1A1A] dark:bg-[#4B5563]" />
                  Dropped
                </span>
              </div>
            </div>
          </div>

          <TrafficServedChart data={chartBuckets} isDark={isDark} />
        </section>
      </div>

      {/* ROW 2: Curriculum Progress + Featured Cases (left) & Recent Simulations (right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-4 space-y-4">
          <section className="bento-card bento-card-interactive p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-medium">Curriculum Progress</h2>
              <Link
                href="/learn"
                className="text-xs font-medium text-[#1F8A4C] dark:text-[#B8F23C] hover:underline"
              >
                Open Learn
              </Link>
            </div>

            <ProgressBar
              value={data.progress.completedLessons}
              max={Math.max(1, data.progress.totalLessons)}
            />

            <div className="flex items-center justify-between text-xs tabular-nums">
              <span>
                <strong className="font-semibold">
                  {data.progress.completedLessons} of{" "}
                  {data.progress.totalLessons}
                </strong>{" "}
                <span className="text-[var(--bento-muted)]">lessons</span>
              </span>
              <span className="font-semibold">
                {data.progress.completionPercent}%
              </span>
            </div>
          </section>

          <section className="bento-card bento-card-interactive p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-medium flex items-center gap-2">
                <Layers className="h-4 w-4 text-[var(--bento-muted)]" />
                Featured Cases
              </h2>
              <Link
                href="/cases"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--bento-surface)] text-xs font-medium hover:opacity-90"
              >
                <Plus className="h-3 w-3" /> Explore
              </Link>
            </div>

            <div className="flex gap-3 overflow-x-auto pb-1">
              {SYSTEM_DESIGN_CASES.slice(0, 3).map((c, idx) => (
                <Link
                  key={c.slug}
                  href={`/cases/${c.slug}`}
                  className={`min-w-[205px] rounded-[20px] p-4 text-white flex flex-col justify-between gap-5 shrink-0 transition-transform hover:-translate-y-0.5 ${
                    idx === 1
                      ? "bg-gradient-to-br from-[#1F8A4C] to-[#0B3D2A]"
                      : idx === 0
                      ? "bg-gradient-to-br from-[#23272F] to-[#111317]"
                      : "bg-gradient-to-br from-[#2C3440] to-[#181C22]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-full bg-white text-[#111827] text-[11px] font-medium">
                      {idx === 0 ? "Active" : c.difficulty}
                    </span>
                    <span className="font-mono text-[11px] text-white/75">
                      CASE {String(idx + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <div>
                    <div className="text-sm font-semibold leading-snug">
                      {c.title}
                    </div>
                    <div className="text-xs text-white/75 mt-1 tabular-nums">
                      {c.defaultWorkload.incomingRps.toLocaleString()} RPS
                      target
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        </div>

        <section className="bento-card xl:col-span-8 p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-lg font-medium">Recent Simulations</h2>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-[var(--bento-muted)] absolute left-3 top-2.5 pointer-events-none" />
                <input
                  id="sim-search-input"
                  type="text"
                  placeholder="Search runs..."
                  value={simSearch}
                  onChange={(e) => setSimSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 rounded-full bg-[var(--bento-surface)] text-xs text-[var(--bento-text)] placeholder:text-[var(--bento-muted)] outline-none focus:ring-2 focus:ring-[#B8F23C] w-44"
                />
              </div>
              <button
                type="button"
                onClick={cycleStatusFilter}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--bento-surface)] text-xs font-medium text-[var(--bento-text)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8F23C]"
              >
                <Filter className="h-3.5 w-3.5" />
                Filter: {simStatusFilter}
              </button>
            </div>
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[var(--bento-surface)] text-[var(--bento-muted)]">
                  <th className="py-2.5 pl-3 pr-2 rounded-l-xl w-8">
                    <span className="sr-only">Select</span>
                  </th>
                  <th className="py-2.5 px-2 font-medium">Run ID</th>
                  <th className="py-2.5 px-2 font-medium">Scenario</th>
                  <th className="py-2.5 px-2 font-medium">Peak RPS</th>
                  <th className="py-2.5 px-2 font-medium">Status</th>
                  <th className="py-2.5 px-2 font-medium">Date</th>
                  <th className="py-2.5 pl-2 pr-3 rounded-r-xl text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--bento-border)]">
                {visibleRuns.map((row) => {
                  const selected = selectedRunIds.includes(row.id);
                  return (
                    <tr
                      key={row.id}
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          toggleRunSelect(row.id);
                        }
                      }}
                      className={`transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8F23C] ${
                        selected
                          ? "bg-[var(--bento-surface)]/80"
                          : "hover:bg-[var(--bento-surface)]/40"
                      }`}
                    >
                      <td className="py-3 pl-3 pr-2">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={selected}
                          aria-label={`Select ${row.runId}`}
                          onClick={() => toggleRunSelect(row.id)}
                          className={`h-4 w-4 rounded flex items-center justify-center border cursor-pointer ${
                            selected
                              ? "bg-[#1A1A1A] border-[#1A1A1A] text-white"
                              : "border-[var(--bento-muted)]/40 bg-transparent"
                          }`}
                        >
                          {selected && <Check className="h-3 w-3" />}
                        </button>
                      </td>
                      <td className="py-3 px-2 font-mono text-[11px]">
                        {row.runId}
                      </td>
                      <td className="py-3 px-2">
                        <Link
                          href={`/cases/${row.caseSlug}`}
                          className="inline-flex items-center gap-2 font-medium hover:underline"
                        >
                          <span className="h-6 w-6 rounded-lg bg-[var(--bento-surface)] flex items-center justify-center text-[#1F8A4C] dark:text-[#B8F23C]">
                            <Server className="h-3.5 w-3.5" />
                          </span>
                          {row.scenario}
                        </Link>
                      </td>
                      <td className="py-3 px-2 font-semibold tabular-nums">
                        {row.peakRps.toLocaleString()}
                      </td>
                      <td className="py-3 px-2">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <span
                            className={`h-2 w-2 rounded-full ${statusDotColor(
                              row.status
                            )}`}
                          />
                          {row.status}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-[var(--bento-muted)] tabular-nums">
                        {row.date}
                      </td>
                      <td className="py-3 pl-2 pr-3 text-right">
                        <Link
                          href={`/cases/${row.caseSlug}`}
                          aria-label={`Open ${row.scenario}`}
                          className="inline-flex p-1 rounded-full text-[var(--bento-muted)] hover:text-[var(--bento-text)]"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="md:hidden space-y-2.5">
            {visibleRuns.map((row) => (
              <div
                key={row.id}
                className="rounded-2xl p-3 border border-[var(--bento-border)] bg-[var(--bento-shell)] space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-[var(--bento-muted)]">
                    {row.runId}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                    <span
                      className={`h-2 w-2 rounded-full ${statusDotColor(
                        row.status
                      )}`}
                    />
                    {row.status}
                  </span>
                </div>
                <Link
                  href={`/cases/${row.caseSlug}`}
                  className="block text-sm font-medium"
                >
                  {row.scenario}
                </Link>
                <div className="flex items-center justify-between text-xs text-[var(--bento-muted)] tabular-nums">
                  <span className="font-semibold text-[var(--bento-text)]">
                    {row.peakRps.toLocaleString()} RPS
                  </span>
                  <span>{row.date}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2 text-xs text-[var(--bento-muted)]">
            <span>
              Showing {visibleRuns.length} of {filteredRuns.length} runs
            </span>
            <button
              type="button"
              onClick={() => setShowAllRuns((s) => !s)}
              className="font-medium text-[var(--bento-text)] hover:underline cursor-pointer"
            >
              {showAllRuns ? "Show less" : "View all"}
            </button>
          </div>
        </section>
      </div>

      {/* ROW 3: All Case Studies */}
      <section id="all-cases" className="space-y-4 pt-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
          <div>
            <h2 className="text-xl font-medium">All Case Studies</h2>
            <p className="text-xs text-[var(--bento-muted)]">
              Explore predefined architectures or switch to Build Mode to design
              from scratch.
            </p>
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Filter case studies by difficulty"
          >
            {(["All", "Beginner", "Intermediate", "Advanced"] as const).map(
              (level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setDifficultyFilter(level)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8F23C] ${
                    difficultyFilter === level
                      ? "bg-[var(--bento-dark-pill)] text-white"
                      : "bg-[var(--bento-card)] border border-[var(--bento-border)] text-[var(--bento-muted)] hover:text-[var(--bento-text)]"
                  }`}
                >
                  {level}
                </button>
              )
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredCases.map((c) => {
            const estMin = CASE_ESTIMATED_MINUTES[c.slug] ?? 15;
            return (
              <div
                key={c.slug}
                className="bento-card bento-card-interactive p-5 sm:p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={difficultyToVariant(c.difficulty)}>
                      {c.difficulty}
                    </Badge>
                    <span className="inline-flex items-center gap-1 text-xs text-[var(--bento-muted)] tabular-nums">
                      <Clock className="h-3.5 w-3.5" />~{estMin} min
                    </span>
                  </div>

                  <div>
                    <h3 className="text-lg font-medium">{c.title}</h3>
                    <p className="text-xs text-[var(--bento-muted)] mt-1 leading-relaxed">
                      {c.shortDescription}
                    </p>
                  </div>

                  <div className="text-xs font-semibold tabular-nums text-[#1F8A4C] dark:text-[#B8F23C]">
                    {c.defaultWorkload.incomingRps.toLocaleString()} RPS target
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {c.concepts.slice(0, 4).map((concept) => (
                      <span
                        key={concept}
                        className="px-2.5 py-0.5 rounded-full bg-[var(--bento-surface)] text-[11px] text-[var(--bento-muted)] select-none"
                      >
                        {concept}
                      </span>
                    ))}
                  </div>
                </div>

                <Link
                  href={`/cases/${c.slug}`}
                  className="group inline-flex items-center justify-between px-4 py-2.5 rounded-full bg-[var(--bento-surface)] hover:bg-[#B8F23C] hover:text-[#111827] text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8F23C]"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Play className="h-3.5 w-3.5" />
                    Start Simulation
                  </span>
                  <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </div>
            );
          })}

          {difficultyFilter === "All" && (
            <div className="bento-card p-5 sm:p-6 flex flex-col justify-between gap-4 opacity-85">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="default">Coming soon</Badge>
                  <span className="text-xs text-[var(--bento-muted)] tabular-nums">
                    ~20 min
                  </span>
                </div>
                <div>
                  <h3 className="text-lg font-medium">
                    Distributed Rate Limiter
                  </h3>
                  <p className="text-xs text-[var(--bento-muted)] mt-1 leading-relaxed">
                    Protect multi-tenant APIs using token buckets, sliding
                    windows, and atomic Redis counters.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {["Token Bucket", "Redis Lua", "API Gateway"].map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-0.5 rounded-full bg-[var(--bento-surface)] text-[11px] text-[var(--bento-muted)]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
              <div className="px-4 py-2.5 rounded-full bg-[var(--bento-surface)] text-xs font-medium text-[var(--bento-muted)] text-center">
                In Development
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
