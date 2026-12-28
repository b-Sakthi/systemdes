"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Eye,
  Lightbulb,
  Send,
  Trophy,
  XCircle,
} from "lucide-react";
import {
  getChallengeBySlug,
  type ChallengeEvaluationResult,
} from "@/lib/challenges/challenges";
import type {
  SystemEdgeConfig,
  SystemNodeConfig,
  TickMetrics,
  WorkloadConfig,
} from "@/lib/simulation/types";
import { InteractiveArchitectureBuilder } from "@/components/builder/InteractiveArchitectureBuilder";
import { Badge, Panel, difficultyToVariant } from "@/components/ui/Primitives";

interface ReferenceComparisonData {
  label: string;
  metrics: TickMetrics;
}

export function ChallengeWorkspace({
  challengeSlug,
  reference,
}: {
  challengeSlug: string;
  reference: ReferenceComparisonData | null;
}) {
  const challenge = getChallengeBySlug(challengeSlug)!;
  const [currentNodes, setCurrentNodes] = useState<SystemNodeConfig[]>([]);
  const [currentEdges, setCurrentEdges] = useState<SystemEdgeConfig[]>([]);
  const [latestSimMetrics, setLatestSimMetrics] = useState<TickMetrics | null>(
    null
  );
  const [revealedHintLevel, setRevealedHintLevel] = useState<number>(0);
  const [evaluating, setEvaluating] = useState(false);
  const [savingAttempt, setSavingAttempt] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [evaluation, setEvaluation] =
    useState<ChallengeEvaluationResult | null>(null);
  const [showReference, setShowReference] = useState(false);

  const handleSaveAttempt = async () => {
    if (currentNodes.length === 0) return;
    setSavingAttempt(true);
    setSaveMessage(null);
    try {
      const res = await fetch("/api/designs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: `${challenge.title} Attempt`,
          description: `${currentNodes.length} nodes, ${currentEdges.length} edges`,
          nodes: currentNodes,
          edges: currentEdges,
        }),
      });
      setSaveMessage(
        res.ok ? "Attempt saved to Topologies." : "Failed to save attempt."
      );
    } catch {
      setSaveMessage("Error saving attempt.");
    } finally {
      setSavingAttempt(false);
    }
  };

  const handleArchitectureChange = useCallback(
    (
      nodes: SystemNodeConfig[],
      edges: SystemEdgeConfig[],
      _workload: WorkloadConfig,
      metrics: TickMetrics | null
    ) => {
      setCurrentNodes(nodes);
      setCurrentEdges(edges);
      setLatestSimMetrics(metrics);
    },
    []
  );

  const handleEvaluate = async () => {
    setEvaluating(true);
    try {
      const res = await fetch(`/api/challenges/${challenge.slug}/evaluate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nodes: currentNodes,
          edges: currentEdges,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          result: Parameters<typeof setEvaluation>[0] extends infer T ? T : never;
        };
        setEvaluation(data.result);
      }
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Requirements */}
      <Panel className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1.5">
            <Link
              href="/challenges"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--bento-muted)] hover:text-[var(--bento-text)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Challenges
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight">
                {challenge.title}
              </h1>
              <Badge variant={difficultyToVariant(challenge.difficulty)}>
                {challenge.difficulty}
              </Badge>
            </div>
            <p className="text-xs sm:text-sm text-[var(--bento-muted)] max-w-3xl">
              {challenge.scenario}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={savingAttempt || currentNodes.length === 0}
              onClick={() => void handleSaveAttempt()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[var(--bento-surface)] hover:opacity-90 disabled:opacity-40 text-xs font-medium cursor-pointer"
            >
              {savingAttempt ? "Saving..." : "Save Attempt"}
            </button>
            <button
              type="button"
              disabled={evaluating || currentNodes.length === 0}
              onClick={() => void handleEvaluate()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#B8F23C] hover:bg-[#A7E22C] disabled:opacity-40 text-xs font-semibold text-[#111827] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8F23C]"
            >
              <Send className="h-3.5 w-3.5" />
              {evaluating ? "Evaluating..." : "Evaluate Architecture"}
            </button>
          </div>
        </div>

        {saveMessage && (
          <div className="text-xs font-medium text-[#16A34A]">{saveMessage}</div>
        )}

        <div className="pt-4 border-t border-[var(--bento-border)] grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-[var(--bento-surface)] p-4 space-y-2">
            <div className="text-xs font-semibold">Target Requirements</div>
            <ul className="space-y-1 text-xs text-[var(--bento-muted)]">
              {challenge.requirements.map((r) => (
                <li key={r}>• {r}</li>
              ))}
            </ul>
          </div>

          {/* Progressive 3-Level Hints */}
          <div className="rounded-2xl bg-[var(--bento-surface)] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#D97706]">
                <Lightbulb className="h-3.5 w-3.5" />
                Progressive Hints ({revealedHintLevel}/{challenge.hints.length})
              </div>
              {revealedHintLevel < challenge.hints.length && (
                <button
                  type="button"
                  onClick={() => setRevealedHintLevel((l) => l + 1)}
                  className="px-3 py-1 rounded-full bg-[var(--bento-card)] border border-[var(--bento-border)] text-[11px] font-medium hover:border-[#F59E0B] cursor-pointer"
                >
                  Reveal Hint {revealedHintLevel + 1}
                </button>
              )}
            </div>

            {revealedHintLevel === 0 ? (
              <p className="text-xs text-[var(--bento-muted)]">
                Start building on the empty canvas below. Reveal Hint 1 if you
                need conceptual direction.
              </p>
            ) : (
              <div className="space-y-1.5">
                {challenge.hints.slice(0, revealedHintLevel).map((h) => (
                  <div
                    key={h.level}
                    className="p-2.5 rounded-xl bg-[var(--bento-card)] border border-[#F59E0B]/30 text-xs"
                  >
                    <span className="font-semibold text-[#D97706]">
                      {h.title}:{" "}
                    </span>
                    <span>{h.content}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Panel>

      {/* Guided Construction Checklist */}
      <Panel className="p-4 sm:p-5 space-y-3">
        <div className="text-xs font-semibold text-[var(--bento-muted)]">
          Guided Build Steps
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {challenge.steps.map((step) => {
            const done = step.check(
              currentNodes,
              currentEdges,
              latestSimMetrics
            );
            return (
              <div
                key={step.id}
                className={`p-3 rounded-2xl border text-xs ${
                  done
                    ? "border-[#22C55E]/40 bg-[#22C55E]/10"
                    : "border-[var(--bento-border)] bg-[var(--bento-surface)]"
                }`}
              >
                <div className="flex items-center gap-1.5 font-medium">
                  {done ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A] shrink-0" />
                  ) : (
                    <Circle className="h-3.5 w-3.5 text-[var(--bento-muted)] shrink-0" />
                  )}
                  <span className="truncate">{step.title}</span>
                </div>
                <p className="text-[11px] text-[var(--bento-muted)] mt-1 leading-snug">
                  {step.explanation}
                </p>
              </div>
            );
          })}
        </div>
      </Panel>

      {/* Empty-Canvas Interactive Architecture Builder */}
      <InteractiveArchitectureBuilder
        initialNodes={[]}
        initialEdges={[]}
        initialWorkload={challenge.targetWorkload}
        enablePersistence={false}
        onArchitectureChange={handleArchitectureChange}
      />

      {/* Evaluation Results & Gated Reference Comparison */}
      {(evaluation || reference) && (
        <Panel className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-[#D97706]" />
              <h2 className="text-base font-semibold">
                Challenge Evaluation &amp; Reference Comparison
              </h2>
            </div>

            {reference && evaluation && (
              <button
                type="button"
                onClick={() => setShowReference((s) => !s)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--bento-surface)] hover:bg-[#B8F23C] hover:text-[#111827] text-xs font-medium cursor-pointer transition-colors"
              >
                <Eye className="h-3.5 w-3.5" />
                {showReference
                  ? "Hide Reference Solution"
                  : "Compare with Reference Solution"}
              </button>
            )}
          </div>

          {!evaluation && (
            <p className="text-xs text-[var(--bento-muted)]">
              Build your architecture and click{" "}
              <strong className="text-[var(--bento-text)]">
                Evaluate Architecture
              </strong>{" "}
              above to score your solution and unlock the reference comparison.
            </p>
          )}

          {evaluation && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className={`text-lg font-semibold tabular-nums ${
                    evaluation.passed ? "text-[#16A34A]" : "text-[#D97706]"
                  }`}
                >
                  Score: {evaluation.score}/100
                </span>
                <span className="text-xs text-[var(--bento-muted)]">
                  {evaluation.passed
                    ? "All target requirements satisfied!"
                    : "Review failing checks below and iterate on your architecture."}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {evaluation.checks.map((c) => (
                  <div
                    key={c.label}
                    className={`p-3 rounded-2xl border text-xs flex items-start gap-2 ${
                      c.passed
                        ? "border-[#22C55E]/30 bg-[#22C55E]/10"
                        : "border-[#EF4444]/30 bg-[#EF4444]/10"
                    }`}
                  >
                    {c.passed ? (
                      <CheckCircle2 className="h-4 w-4 text-[#16A34A] shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="h-4 w-4 text-[#DC2626] shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-medium">{c.label}</div>
                      <div className="text-[var(--bento-muted)] text-[11px] tabular-nums">
                        {c.detail}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {showReference && reference && evaluation && (
            <div className="pt-4 border-t border-[var(--bento-border)] space-y-2.5">
              <div className="text-xs font-semibold text-[#1F8A4C] dark:text-[#B8F23C]">
                Reference Solution: {reference.label}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs tabular-nums">
                <div className="p-3 rounded-2xl bg-[var(--bento-surface)]">
                  <div className="text-[11px] text-[var(--bento-muted)]">
                    Throughput
                  </div>
                  <div className="font-semibold text-[#16A34A]">
                    {reference.metrics.throughputRps.toLocaleString()} rps
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-[var(--bento-surface)]">
                  <div className="text-[11px] text-[var(--bento-muted)]">
                    Avg Latency
                  </div>
                  <div className="font-semibold">
                    {reference.metrics.avgLatencyMs} ms
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-[var(--bento-surface)]">
                  <div className="text-[11px] text-[var(--bento-muted)]">
                    Est. p95
                  </div>
                  <div className="font-semibold text-[#0284C7] dark:text-[#38BDF8]">
                    {reference.metrics.p95LatencyMs} ms
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-[var(--bento-surface)]">
                  <div className="text-[11px] text-[var(--bento-muted)]">
                    Error Rate
                  </div>
                  <div className="font-semibold text-[#16A34A]">
                    {reference.metrics.errorRatePercent}%
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-[var(--bento-surface)]">
                  <div className="text-[11px] text-[var(--bento-muted)]">
                    DB / Origin
                  </div>
                  <div className="font-semibold">
                    {(
                      reference.metrics.dbLoadRps +
                      reference.metrics.originLoadRps
                    ).toLocaleString()}{" "}
                    rps
                  </div>
                </div>
              </div>
            </div>
          )}
        </Panel>
      )}
    </div>
  );
}
