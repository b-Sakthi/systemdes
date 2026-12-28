"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Hammer,
  HelpCircle,
  RotateCcw,
  XCircle,
} from "lucide-react";
import type { LearningModule } from "@/lib/data/lessons";
import { evaluateQuizAnswers } from "@/lib/data/quiz-eval";
import { runSimulationTicks } from "@/lib/simulation/engine";
import { CaseArchitectureDiagram } from "@/components/cases/CaseArchitectureDiagram";
import { Badge, Panel } from "@/components/ui/Primitives";

export function LessonWorkspace({
  lesson,
  initialCompleted,
  prevSlug,
  nextSlug,
}: {
  lesson: LearningModule;
  initialCompleted: boolean;
  prevSlug?: string;
  nextSlug?: string;
}) {
  const router = useRouter();
  const exp = lesson.experiment;

  const initialControlValue = useMemo(() => {
    const target = exp.nodes.find((n) => n.id === exp.targetNodeId);
    if (exp.controlType === "incomingRps") return exp.workload.incomingRps;
    if (exp.controlType === "replicas") return target?.properties.replicas ?? 1;
    if (exp.controlType === "cacheHitRatio")
      return Math.round((target?.properties.cacheHitRatio ?? 0) * 100);
    if (exp.controlType === "dbIndex")
      return target?.properties.dbIndexEnabled ? 1 : 0;
    return exp.min;
  }, [exp]);

  const [controlVal, setControlVal] = useState<number>(initialControlValue);
  const questions = useMemo(
    () => (lesson.quizzes && lesson.quizzes.length > 0 ? lesson.quizzes : [lesson.quiz]),
    [lesson]
  );
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [quizChecked, setQuizChecked] = useState(false);
  const [completed, setCompleted] = useState(initialCompleted);
  const [saving, setSaving] = useState(false);

  const { nodes, workload, metrics } = useMemo(() => {
    const nextWorkload = { ...exp.workload };
    const nextNodes = exp.nodes.map((n) => ({
      ...n,
      properties: { ...n.properties },
    }));

    if (exp.controlType === "incomingRps") {
      nextWorkload.incomingRps = controlVal;
    } else {
      const target = nextNodes.find((n) => n.id === exp.targetNodeId);
      if (target) {
        if (exp.controlType === "replicas") {
          target.properties.replicas = controlVal;
        } else if (exp.controlType === "cacheHitRatio") {
          target.properties.cacheHitRatio = controlVal / 100;
        } else if (exp.controlType === "dbIndex") {
          target.properties.dbIndexEnabled = controlVal === 1;
        }
      }
    }

    const ticks = runSimulationTicks(
      nextNodes,
      exp.edges,
      nextWorkload,
      { failedNodeIds: [] },
      3
    );
    return {
      nodes: nextNodes,
      workload: nextWorkload,
      metrics: ticks[ticks.length - 1],
    };
  }, [exp, controlVal]);

  const recordProgress = async (score: number, isCompleted: boolean) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/lessons/${lesson.slug}/progress`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: isCompleted, quizScore: score }),
      });
      if (res.ok) {
        if (isCompleted) setCompleted(true);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  };

  const quizEval = useMemo(
    () => evaluateQuizAnswers(questions, selectedAnswers, 60),
    [questions, selectedAnswers]
  );

  const allAnswered = Object.keys(selectedAnswers).length === questions.length;

  const handleCheckQuiz = () => {
    if (!allAnswered) return;
    setQuizChecked(true);
    void recordProgress(quizEval.scorePercent, completed || quizEval.passed);
  };

  const handleRetryQuiz = () => {
    setSelectedAnswers({});
    setQuizChecked(false);
  };

  return (
    <div className="space-y-5">
      {/* Header & Concept Overview */}
      <Panel className="p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1.5">
            <Link
              href="/learn"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--bento-muted)] hover:text-[var(--bento-text)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Curriculum ({String(lesson.orderIndex).padStart(2, "0")}/10)
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight">
                {lesson.title}
              </h1>
              <Badge variant="info">{lesson.category}</Badge>
              {completed && (
                <Badge variant="ok">
                  <CheckCircle2 className="h-3 w-3" /> Completed
                </Badge>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {prevSlug && (
              <Link
                href={`/learn/${prevSlug}`}
                className="px-3.5 py-2 rounded-full bg-[var(--bento-surface)] text-xs font-medium hover:opacity-90"
              >
                Previous
              </Link>
            )}
            {nextSlug && (
              <Link
                href={`/learn/${nextSlug}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#B8F23C] hover:bg-[#A7E22C] text-xs font-semibold text-[#111827]"
              >
                Next Lesson <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-[var(--bento-border)] text-sm">
          <div className="rounded-2xl bg-[var(--bento-surface)] p-4 space-y-1">
            <div className="text-xs font-semibold text-[#1F8A4C] dark:text-[#B8F23C]">
              Core Concept
            </div>
            <p className="text-xs text-[var(--bento-text)] leading-relaxed">
              {lesson.explanation}
            </p>
          </div>
          <div className="rounded-2xl bg-[var(--bento-surface)] p-4 space-y-1">
            <div className="text-xs font-semibold text-[var(--bento-muted)]">
              Real-World Example
            </div>
            <p className="text-xs text-[var(--bento-muted)] leading-relaxed">
              {lesson.realWorldExample}
            </p>
          </div>
        </div>
      </Panel>

      {/* Interactive Mini-Experiment */}
      <Panel className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1F8A4C] dark:text-[#B8F23C]">
              <FlaskConical className="h-4 w-4" />
              <span>Interactive Experiment · {exp.title}</span>
            </div>
            <p className="text-xs text-[var(--bento-muted)] mt-0.5">
              {exp.description}
            </p>
          </div>
          <Badge variant="default">
            Load: {workload.incomingRps.toLocaleString()} RPS
          </Badge>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-8">
            <CaseArchitectureDiagram
              nodes={nodes}
              edges={exp.edges}
              nodeMetrics={metrics.nodeMetrics}
              selectedNodeId={exp.targetNodeId}
              onSelectNode={() => {}}
              running={true}
            />
          </div>

          <div className="lg:col-span-4 rounded-[20px] bg-[var(--bento-surface)] p-4 space-y-4">
            {exp.controlType === "dbIndex" ? (
              <label className="flex items-center justify-between text-xs font-medium cursor-pointer">
                <span>{exp.controlLabel}</span>
                <input
                  type="checkbox"
                  checked={controlVal === 1}
                  onChange={(e) => setControlVal(e.target.checked ? 1 : 0)}
                  className="accent-[#1F8A4C] h-4 w-4"
                />
              </label>
            ) : (
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-medium text-[var(--bento-muted)]">
                    {exp.controlLabel}
                  </span>
                  <span className="font-semibold tabular-nums text-[#1F8A4C] dark:text-[#B8F23C]">
                    {controlVal.toLocaleString()} {exp.unit}
                  </span>
                </div>
                <input
                  type="range"
                  min={exp.min}
                  max={exp.max}
                  step={exp.step}
                  value={controlVal}
                  onChange={(e) => setControlVal(Number(e.target.value))}
                  className="w-full accent-[#1F8A4C]"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[var(--bento-border)] text-xs">
              <div className="p-3 rounded-2xl bg-[var(--bento-card)]">
                <div className="text-[11px] text-[var(--bento-muted)]">
                  Throughput
                </div>
                <div className="text-sm font-semibold tabular-nums text-[#16A34A]">
                  {metrics.throughputRps.toLocaleString()} rps
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-[var(--bento-card)]">
                <div className="text-[11px] text-[var(--bento-muted)]">
                  Avg Latency
                </div>
                <div className="text-sm font-semibold tabular-nums">
                  {metrics.avgLatencyMs} ms
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-[var(--bento-card)]">
                <div className="text-[11px] text-[var(--bento-muted)]">
                  DB / Origin
                </div>
                <div className="text-sm font-semibold tabular-nums">
                  {(metrics.dbLoadRps + metrics.originLoadRps).toLocaleString()}{" "}
                  rps
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-[var(--bento-card)]">
                <div className="text-[11px] text-[var(--bento-muted)]">
                  Error Rate
                </div>
                <div
                  className={`text-sm font-semibold tabular-nums ${
                    metrics.errorRatePercent > 0
                      ? "text-[#DC2626]"
                      : "text-[#16A34A]"
                  }`}
                >
                  {metrics.errorRatePercent}%
                </div>
              </div>
            </div>
          </div>
        </div>
      </Panel>

      {/* Knowledge Check & Practical Building Task */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Panel className="lg:col-span-7 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--bento-muted)]">
              <HelpCircle className="h-4 w-4 text-[#1F8A4C] dark:text-[#B8F23C]" />
              <span>Knowledge Check ({questions.length} Questions)</span>
            </div>
            <span className="text-[11px] font-mono text-[var(--bento-muted)]">
              {Object.keys(selectedAnswers).length}/{questions.length} answered
            </span>
          </div>

          {quizChecked && (
            <div
              className={`p-3.5 rounded-2xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                quizEval.passed
                  ? "border-[#22C55E]/40 bg-[#22C55E]/10"
                  : "border-[#F59E0B]/40 bg-[#F59E0B]/10"
              }`}
            >
              <div>
                <span className="font-semibold">
                  Score: {quizEval.correctCount}/{quizEval.totalCount} ({quizEval.scorePercent}%)
                </span>
                <span className="text-[var(--bento-muted)] ml-2">
                  {quizEval.passed
                    ? "Passed! Module marked complete."
                    : "Score at least 60% to pass this module."}
                </span>
              </div>
              <button
                type="button"
                onClick={handleRetryQuiz}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--bento-card)] border border-[var(--bento-border)] text-xs font-medium hover:opacity-90 cursor-pointer self-start sm:self-auto"
              >
                <RotateCcw className="h-3 w-3" /> Retry Quiz
              </button>
            </div>
          )}

          <div className="space-y-4">
            {questions.map((q, qIdx) => {
              const selected = selectedAnswers[qIdx];
              const result = quizChecked ? quizEval.results[qIdx] : undefined;
              return (
                <div
                  key={`${q.question}-${qIdx}`}
                  className="rounded-2xl bg-[var(--bento-surface)] p-4 space-y-2.5"
                >
                  <p className="text-xs sm:text-sm font-medium">
                    <span className="font-mono text-[var(--bento-muted)] mr-1.5">
                      Q{qIdx + 1}.
                    </span>
                    {q.question}
                  </p>
                  <div className="space-y-1.5">
                    {q.options.map((opt, optIdx) => {
                      const isSelected = selected === optIdx;
                      const isAnswer = q.correctIndex === optIdx;
                      let optionStyle =
                        "border-[var(--bento-border)] bg-[var(--bento-card)] text-[var(--bento-muted)] hover:text-[var(--bento-text)]";
                      if (quizChecked) {
                        if (isAnswer) {
                          optionStyle =
                            "border-[#22C55E]/60 bg-[#22C55E]/10 text-[var(--bento-text)] font-medium";
                        } else if (isSelected && !isAnswer) {
                          optionStyle =
                            "border-[#EF4444]/60 bg-[#EF4444]/10 text-[var(--bento-text)]";
                        }
                      } else if (isSelected) {
                        optionStyle =
                          "border-[#1F8A4C] bg-[#B8F23C]/15 text-[var(--bento-text)] font-medium";
                      }

                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={quizChecked}
                          onClick={() => {
                            setSelectedAnswers((prev) => ({
                              ...prev,
                              [qIdx]: optIdx,
                            }));
                          }}
                          className={`w-full text-left px-3.5 py-2 rounded-xl border text-xs transition-colors ${
                            quizChecked ? "cursor-default" : "cursor-pointer"
                          } ${optionStyle}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {quizChecked && result && (
                    <div
                      className={`p-3 rounded-xl border text-xs space-y-1 ${
                        result.isCorrect
                          ? "border-[#22C55E]/40 bg-[#22C55E]/10"
                          : "border-[#EF4444]/40 bg-[#EF4444]/10"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-semibold">
                        {result.isCorrect ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" />
                            <span>Correct</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="h-3.5 w-3.5 text-[#DC2626]" />
                            <span>Incorrect</span>
                          </>
                        )}
                      </div>
                      {!result.isCorrect && (
                        <p className="text-[var(--bento-muted)]">
                          {result.wrongReason}
                        </p>
                      )}
                      <p className="text-[var(--bento-text)]">
                        {result.explanation}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              disabled={!allAnswered || quizChecked || saving}
              onClick={handleCheckQuiz}
              className="px-4 py-2 rounded-full bg-[#B8F23C] hover:bg-[#A7E22C] disabled:opacity-40 text-xs font-semibold text-[#111827] cursor-pointer"
            >
              {saving ? "Saving..." : "Submit Quiz"}
            </button>
            {!completed && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void recordProgress(100, true)}
                className="px-4 py-2 rounded-full bg-[var(--bento-surface)] text-xs font-medium hover:opacity-90 cursor-pointer"
              >
                Mark Lesson Complete
              </button>
            )}
          </div>
        </Panel>

        <Panel className="lg:col-span-5 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1F8A4C] dark:text-[#B8F23C]">
              <Hammer className="h-4 w-4" />
              <span>Practical Building Task</span>
            </div>
            <p className="text-xs text-[var(--bento-muted)] leading-relaxed">
              {lesson.buildingTask.prompt}
            </p>
          </div>
          <Link
            href={lesson.buildingTask.href}
            className="inline-flex items-center justify-between px-4 py-2.5 rounded-full bg-[var(--bento-surface)] hover:bg-[#B8F23C] hover:text-[#111827] text-xs font-semibold transition-colors"
          >
            <span>{lesson.buildingTask.ctaLabel}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Panel>
      </div>
    </div>
  );
}
