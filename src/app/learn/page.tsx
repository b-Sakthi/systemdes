import Link from "next/link";
import { ArrowRight, Award, BookOpen, CheckCircle2, Clock } from "lucide-react";
import { prisma } from "@/lib/db/prisma";
import { LEARNING_MODULES } from "@/lib/data/lessons";
import {
  Badge,
  PageHeader,
  Panel,
  ProgressBar,
  difficultyToVariant,
} from "@/components/ui/Primitives";

export const dynamic = "force-dynamic";

export default async function LearnIndexPage() {
  const completedSlugs = new Set<string>();
  const progressMap = new Map<
    string,
    { completed: boolean; quizScore: number | null; attempts: number }
  >();
  try {
    const dbLessons = await prisma.lesson.findMany({
      include: { progress: true },
    });
    for (const l of dbLessons) {
      if (l.progress) {
        progressMap.set(l.slug, {
          completed: l.progress.completed,
          quizScore: l.progress.quizScore,
          attempts: l.progress.attempts ?? 0,
        });
        if (l.progress.completed) {
          completedSlugs.add(l.slug);
        }
      }
    }
  } catch {
    // Graceful fallback if DB is temporarily offline
  }

  const assessmentProgress = progressMap.get("final-assessment");

  const completedCount = LEARNING_MODULES.filter((m) =>
    completedSlugs.has(m.slug)
  ).length;
  const nextModule =
    LEARNING_MODULES.find((m) => !completedSlugs.has(m.slug)) ??
    LEARNING_MODULES[0];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Progressive Curriculum"
        eyebrowIcon={<BookOpen className="h-3.5 w-3.5" />}
        title="Learn System Design by Experimenting"
        description="10 hands-on modules with live simulation experiments, knowledge checks, and practical building tasks."
        actions={
          <Link
            href={`/learn/${nextModule.slug}`}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#B8F23C] hover:bg-[#A7E22C] text-sm font-semibold text-[#111827] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8F23C]"
          >
            <span>
              {completedCount > 0 ? "Continue Learning" : "Start Module 01"}
            </span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />

      {/* Curriculum Progress Card */}
      <Panel className="p-5 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium">
            {completedCount} of {LEARNING_MODULES.length} lessons completed
          </span>
          <span className="font-semibold tabular-nums">
            {Math.round((completedCount / LEARNING_MODULES.length) * 100)}%
          </span>
        </div>
        <ProgressBar value={completedCount} max={LEARNING_MODULES.length} />
      </Panel>

      {/* Final Knowledge Assessment Card */}
      <Panel className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Award className="h-4 w-4 text-[#1F8A4C] dark:text-[#B8F23C]" />
            <span className="text-sm font-semibold">
              Final Knowledge Assessment
            </span>
            {assessmentProgress?.completed ? (
              <Badge variant="ok">
                Passed · {assessmentProgress.quizScore ?? 0}%
              </Badge>
            ) : completedCount === LEARNING_MODULES.length ? (
              <Badge variant="info">Unlocked</Badge>
            ) : (
              <Badge variant="default">
                Recommended after 10/10 ({completedCount}/10 done)
              </Badge>
            )}
          </div>
          <p className="text-xs text-[var(--bento-muted)]">
            10-question comprehensive distributed systems exam with detailed
            explanations and persistent score tracking.
          </p>
        </div>
        <Link
          href="/learn/assessment"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--bento-surface)] hover:bg-[#B8F23C] hover:text-[#111827] text-xs font-semibold transition-colors shrink-0"
        >
          <span>
            {assessmentProgress?.completed
              ? "Review / Retake Exam"
              : "Take Final Assessment"}
          </span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </Panel>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {LEARNING_MODULES.map((mod) => {
          const isDone = completedSlugs.has(mod.slug);
          const modProgress = progressMap.get(mod.slug);
          return (
            <Link
              key={mod.slug}
              href={`/learn/${mod.slug}`}
              className="bento-card bento-card-interactive p-5 flex flex-col justify-between gap-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8F23C]"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-[var(--bento-muted)]">
                    MODULE {String(mod.orderIndex).padStart(2, "0")} ·{" "}
                    {mod.category}
                  </span>
                  {isDone ? (
                    <Badge variant="ok">
                      <CheckCircle2 className="h-3 w-3" /> Completed
                    </Badge>
                  ) : (
                    <Badge variant={difficultyToVariant(mod.difficulty)}>
                      {mod.difficulty}
                    </Badge>
                  )}
                </div>
                <h2 className="text-lg font-medium text-[var(--bento-text)]">
                  {mod.title}
                </h2>
                <p className="text-xs text-[var(--bento-muted)] leading-relaxed">
                  {mod.summary}
                </p>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[var(--bento-border)] text-xs">
                <span className="inline-flex items-center gap-2 text-[var(--bento-muted)] tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" /> ~{mod.estimatedMinutes} min
                  </span>
                  {modProgress?.quizScore !== null &&
                    modProgress?.quizScore !== undefined && (
                      <span className="text-[11px] font-medium text-[var(--bento-text)]">
                        · Quiz {modProgress.quizScore}%
                      </span>
                    )}
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-[#1F8A4C] dark:text-[#B8F23C]">
                  Open Module <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
