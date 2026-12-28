import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const body = (await request.json()) as {
      completed?: unknown;
      quizScore?: unknown;
    };
    const completed = Boolean(body?.completed ?? true);
    const quizScore =
      typeof body?.quizScore === "number" ? Math.round(body.quizScore) : null;

    const lesson = await prisma.lesson.findUnique({ where: { slug } });
    if (!lesson) {
      return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    }

    const existing = await prisma.lessonProgress.findUnique({
      where: { lessonId: lesson.id },
    });

    const bestScore =
      quizScore !== null && existing?.quizScore !== null && existing?.quizScore !== undefined
        ? Math.max(existing.quizScore, quizScore)
        : quizScore ?? existing?.quizScore ?? null;

    const progress = await prisma.lessonProgress.upsert({
      where: { lessonId: lesson.id },
      update: {
        completed: completed || Boolean(existing?.completed),
        quizScore: bestScore,
        attempts: { increment: 1 },
      },
      create: {
        lessonId: lesson.id,
        completed,
        quizScore: bestScore,
        attempts: 1,
      },
    });

    return NextResponse.json({ progress });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to save lesson progress",
      },
      { status: 500 }
    );
  }
}
