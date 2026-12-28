import { prisma } from "@/lib/db/prisma";

export interface DashboardLesson {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: string;
  difficulty: string;
  estimatedMinutes: number;
  completed: boolean;
  quizScore: number | null;
}

export interface DashboardChallenge {
  id: string;
  slug: string;
  title: string;
  summary: string;
  difficulty: string;
  targetRps: number;
  maxLatencyMs: number;
  requirements: string[];
  submissionCount: number;
  bestScore: number | null;
  passed: boolean;
}

export interface DashboardDesign {
  id: string;
  name: string;
  description: string;
  nodeCount: number;
  updatedAt: string;
}

export interface DashboardData {
  dbConnected: boolean;
  dbError?: string;
  progress: {
    completedLessons: number;
    totalLessons: number;
    completionPercent: number;
    passedChallenges: number;
    totalChallenges: number;
  };
  lessons: DashboardLesson[];
  challenges: DashboardChallenge[];
  recentDesigns: DashboardDesign[];
}

export async function getDashboardData(): Promise<DashboardData> {
  try {
    const [lessons, challenges, designs] = await Promise.all([
      prisma.lesson.findMany({
        orderBy: { orderIndex: "asc" },
        include: { progress: true },
      }),
      prisma.challenge.findMany({
        orderBy: { createdAt: "asc" },
        include: {
          submissions: {
            orderBy: { score: "desc" },
            take: 5,
          },
        },
      }),
      prisma.architectureDesign.findMany({
        orderBy: { updatedAt: "desc" },
        take: 6,
      }),
    ]);

    const mappedLessons: DashboardLesson[] = lessons
      .filter((lesson) => lesson.slug !== "final-assessment")
      .map((lesson) => ({
      id: lesson.id,
      slug: lesson.slug,
      title: lesson.title,
      summary: lesson.summary,
      category: lesson.category,
      difficulty: lesson.difficulty,
      estimatedMinutes: lesson.estimatedMinutes,
      completed: lesson.progress?.completed ?? false,
      quizScore: lesson.progress?.quizScore ?? null,
    }));

    const mappedChallenges: DashboardChallenge[] = challenges.map((challenge) => {
      const reqs = Array.isArray(challenge.requirements)
        ? challenge.requirements.filter((item): item is string => typeof item === "string")
        : [];
      const bestSubmission = challenge.submissions[0];
      return {
        id: challenge.id,
        slug: challenge.slug,
        title: challenge.title,
        summary: challenge.summary,
        difficulty: challenge.difficulty,
        targetRps: challenge.targetRps,
        maxLatencyMs: challenge.maxLatencyMs,
        requirements: reqs,
        submissionCount: challenge.submissions.length,
        bestScore: bestSubmission ? bestSubmission.score : null,
        passed: challenge.submissions.some((s) => s.passed),
      };
    });

    const mappedDesigns: DashboardDesign[] = designs.map((design) => ({
      id: design.id,
      name: design.name,
      description: design.description,
      nodeCount: design.nodeCount,
      updatedAt: design.updatedAt.toISOString(),
    }));

    const completedLessons = mappedLessons.filter((l) => l.completed).length;
    const totalLessons = mappedLessons.length;
    const completionPercent =
      totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

    return {
      dbConnected: true,
      progress: {
        completedLessons,
        totalLessons,
        completionPercent,
        passedChallenges: mappedChallenges.filter((c) => c.passed).length,
        totalChallenges: mappedChallenges.length,
      },
      lessons: mappedLessons,
      challenges: mappedChallenges,
      recentDesigns: mappedDesigns,
    };
  } catch (error) {
    return {
      dbConnected: false,
      dbError:
        error instanceof Error
          ? error.message
          : "Failed to query PostgreSQL database.",
      progress: {
        completedLessons: 0,
        totalLessons: 0,
        completionPercent: 0,
        passedChallenges: 0,
        totalChallenges: 0,
      },
      lessons: [],
      challenges: [],
      recentDesigns: [],
    };
  }
}
