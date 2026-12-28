import Link from "next/link";
import { ArrowRight, CheckCircle2, Hammer, Trophy } from "lucide-react";
import { prisma } from "@/lib/db/prisma";
import { BUILD_CHALLENGES } from "@/lib/challenges/challenges";
import {
  Badge,
  PageHeader,
  difficultyToVariant,
} from "@/components/ui/Primitives";

export const dynamic = "force-dynamic";

export default async function ChallengesIndexPage() {
  const submissionStats: Record<
    string,
    { attempts: number; bestScore: number | null; passed: boolean }
  > = {};

  try {
    const dbChallenges = await prisma.challenge.findMany({
      include: {
        submissions: { orderBy: { score: "desc" } },
      },
    });
    for (const c of dbChallenges) {
      submissionStats[c.slug] = {
        attempts: c.submissions.length,
        bestScore: c.submissions[0]?.score ?? null,
        passed: c.submissions.some((s) => s.passed),
      };
    }
  } catch {
    // Graceful fallback
  }

  const passedCount = BUILD_CHALLENGES.filter(
    (c) => submissionStats[c.slug]?.passed
  ).length;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Engineering Challenges"
        eyebrowIcon={<Trophy className="h-3.5 w-3.5" />}
        title="Solve Real Architecture Challenges from Scratch"
        description="Start with an empty canvas, follow guided steps and progressive hints, simulate target workloads, and validate your design deterministically."
        actions={
          <Badge variant="signal">
            {passedCount}/{BUILD_CHALLENGES.length} Passed
          </Badge>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {BUILD_CHALLENGES.map((c, idx) => {
          const stats = submissionStats[c.slug];
          return (
            <div
              key={c.slug}
              className="bento-card bento-card-interactive p-5 sm:p-6 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-[var(--bento-muted)]">
                    CHALLENGE {String(idx + 1).padStart(2, "0")} ·{" "}
                    {c.targetWorkload.incomingRps.toLocaleString()} RPS
                  </span>
                  <div className="flex items-center gap-1.5">
                    {stats?.passed && (
                      <Badge variant="ok">
                        <CheckCircle2 className="h-3 w-3" /> Passed
                      </Badge>
                    )}
                    <Badge variant={difficultyToVariant(c.difficulty)}>
                      {c.difficulty}
                    </Badge>
                  </div>
                </div>

                <h2 className="text-lg font-semibold text-[var(--bento-text)]">
                  {c.title}
                </h2>
                <p className="text-xs text-[var(--bento-muted)] leading-relaxed">
                  {c.scenario}
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {c.concepts.slice(0, 4).map((concept) => (
                    <span
                      key={concept}
                      className="px-2.5 py-0.5 rounded-full bg-[var(--bento-surface)] text-[11px] text-[var(--bento-muted)]"
                    >
                      {concept}
                    </span>
                  ))}
                </div>

                {stats && stats.attempts > 0 && (
                  <div className="text-xs font-medium text-[#1F8A4C] dark:text-[#B8F23C] tabular-nums">
                    {stats.attempts} attempt(s) · Best score: {stats.bestScore}
                    /100
                  </div>
                )}
              </div>

              <Link
                href={`/challenges/${c.slug}`}
                className="group inline-flex items-center justify-between px-4 py-2.5 rounded-full bg-[var(--bento-surface)] hover:bg-[#B8F23C] hover:text-[#111827] text-xs font-semibold transition-colors"
              >
                <span className="flex items-center gap-1.5">
                  <Hammer className="h-3.5 w-3.5" />
                  {stats?.attempts ? "Retry Challenge" : "Start Challenge"}
                </span>
                <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
