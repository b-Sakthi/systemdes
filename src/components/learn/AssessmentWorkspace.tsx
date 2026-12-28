"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { FINAL_ASSESSMENT_QUESTIONS } from "@/lib/data/lessons";
import { evaluateQuizAnswers } from "@/lib/data/quiz-eval";
import { Badge, Panel } from "@/components/ui/Primitives";

export function AssessmentWorkspace({
  initialBestScore,
  initialCompleted,
  initialAttempts,
  completedModulesCount,
  totalModulesCount,
}: {
  initialBestScore: number | null;
  initialCompleted: boolean;
  initialAttempts: number;
  completedModulesCount: number;
  totalModulesCount: number;
}) {
  const router = useRouter();
  const [selectedAnswers, setSelectedAnswers] = useState<
    Record<number, number>
  >({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [bestScore, setBestScore] = useState<number | null>(initialBestScore);
  const [completed, setCompleted] = useState(initialCompleted);
  const [attempts, setAttempts] = useState(initialAttempts);

  const evaluation = useMemo(
    () =>
      evaluateQuizAnswers(FINAL_ASSESSMENT_QUESTIONS, selectedAnswers, 70),
    [selectedAnswers]
  );

  const allAnswered =
    Object.keys(selectedAnswers).length === FINAL_ASSESSMENT_QUESTIONS.length;

  const handleSubmit = async () => {
    if (!allAnswered) return;
    setSubmitted(true);
    setSaving(true);
    try {
      const res = await fetch("/api/lessons/final-assessment/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          completed: completed || evaluation.passed,
          quizScore: evaluation.scorePercent,
        }),
      });
      if (res.ok) {
        setAttempts((a) => a + 1);
        setBestScore((prev) =>
          prev === null
            ? evaluation.scorePercent
            : Math.max(prev, evaluation.scorePercent)
        );
        if (evaluation.passed) {
          setCompleted(true);
        }
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRetry = () => {
    setSelectedAnswers({});
    setSubmitted(false);
  };

  return (
    <div className="space-y-5">
      <Panel className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1.5">
            <Link
              href="/learn"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--bento-muted)] hover:text-[var(--bento-text)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Curriculum
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight">
                Final Knowledge Assessment
              </h1>
              <Badge variant="info">
                {FINAL_ASSESSMENT_QUESTIONS.length} Questions · 70% Pass
              </Badge>
              {completed && (
                <Badge variant="ok">
                  <CheckCircle2 className="h-3 w-3" /> Passed
                </Badge>
              )}
            </div>
            <p className="text-xs text-[var(--bento-muted)]">
              Comprehensive distributed systems exam covering caching, load
              balancing, replication, sharding, queues, rate limiting, and
              observability.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs">
            <div className="px-3.5 py-2 rounded-2xl bg-[var(--bento-surface)] tabular-nums">
              Modules: {completedModulesCount}/{totalModulesCount}
            </div>
            {bestScore !== null && (
              <div className="px-3.5 py-2 rounded-2xl bg-[var(--bento-surface)] tabular-nums font-medium">
                Best: {bestScore}% · {attempts} attempt
                {attempts === 1 ? "" : "s"}
              </div>
            )}
          </div>
        </div>
      </Panel>

      {submitted && (
        <Panel className="p-5">
          <div
            className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              evaluation.passed
                ? "border-[#22C55E]/40 bg-[#22C55E]/10"
                : "border-[#F59E0B]/40 bg-[#F59E0B]/10"
            }`}
          >
            <div className="flex items-start gap-3">
              <Award className="h-5 w-5 text-[#1F8A4C] dark:text-[#B8F23C] shrink-0 mt-0.5" />
              <div className="space-y-0.5 text-xs">
                <div className="text-sm font-semibold">
                  Final Score: {evaluation.correctCount}/
                  {evaluation.totalCount} ({evaluation.scorePercent}%)
                </div>
                <p className="text-[var(--bento-muted)]">
                  {evaluation.passed
                    ? "Congratulations! You passed the Final Knowledge Assessment and your score is saved."
                    : "Score at least 70% to pass. Review the explanations below and retry."}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--bento-card)] border border-[var(--bento-border)] text-xs font-medium hover:opacity-90 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Retry Assessment
              </button>
              <Link
                href="/challenges"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#B8F23C] hover:bg-[#A7E22C] text-xs font-semibold text-[#111827]"
              >
                Build Challenges <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </Panel>
      )}

      <Panel className="p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between text-xs text-[var(--bento-muted)]">
          <span>Select the best architecture decision for each scenario.</span>
          <span className="font-mono">
            {Object.keys(selectedAnswers).length}/
            {FINAL_ASSESSMENT_QUESTIONS.length} answered
          </span>
        </div>

        <div className="space-y-4">
          {FINAL_ASSESSMENT_QUESTIONS.map((q, qIdx) => {
            const selected = selectedAnswers[qIdx];
            const result = submitted ? evaluation.results[qIdx] : undefined;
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
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {q.options.map((opt, optIdx) => {
                    const isSelected = selected === optIdx;
                    const isAnswer = q.correctIndex === optIdx;
                    let optionStyle =
                      "border-[var(--bento-border)] bg-[var(--bento-card)] text-[var(--bento-muted)] hover:text-[var(--bento-text)]";
                    if (submitted) {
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
                        disabled={submitted}
                        onClick={() =>
                          setSelectedAnswers((prev) => ({
                            ...prev,
                            [qIdx]: optIdx,
                          }))
                        }
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs transition-colors ${
                          submitted ? "cursor-default" : "cursor-pointer"
                        } ${optionStyle}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {submitted && result && (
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

        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            disabled={!allAnswered || submitted || saving}
            onClick={handleSubmit}
            className="px-5 py-2.5 rounded-full bg-[#B8F23C] hover:bg-[#A7E22C] disabled:opacity-40 text-xs font-semibold text-[#111827] cursor-pointer"
          >
            {saving ? "Saving Result..." : "Submit Final Assessment"}
          </button>
          {submitted && (
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--bento-surface)] text-xs font-medium hover:opacity-90 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Retry Assessment
            </button>
          )}
        </div>
      </Panel>
    </div>
  );
}
