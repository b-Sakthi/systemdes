import { prisma } from "@/lib/db/prisma";
import { LEARNING_MODULES } from "@/lib/data/lessons";
import { AssessmentWorkspace } from "@/components/learn/AssessmentWorkspace";

export const dynamic = "force-dynamic";

export default async function FinalAssessmentPage() {
  let initialBestScore: number | null = null;
  let initialCompleted = false;
  let initialAttempts = 0;
  let completedModulesCount = 0;

  try {
    const dbLessons = await prisma.lesson.findMany({
      include: { progress: true },
    });
    const assessment = dbLessons.find((l) => l.slug === "final-assessment");
    if (assessment?.progress) {
      initialBestScore = assessment.progress.quizScore ?? null;
      initialCompleted = assessment.progress.completed;
      initialAttempts = assessment.progress.attempts ?? 0;
    }
    completedModulesCount = dbLessons.filter(
      (l) => l.slug !== "final-assessment" && l.progress?.completed
    ).length;
  } catch {
    // Graceful fallback if DB is temporarily offline
  }

  return (
    <AssessmentWorkspace
      initialBestScore={initialBestScore}
      initialCompleted={initialCompleted}
      initialAttempts={initialAttempts}
      completedModulesCount={completedModulesCount}
      totalModulesCount={LEARNING_MODULES.length}
    />
  );
}
