import { notFound } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import {
  getLearningModuleBySlug,
  LEARNING_MODULES,
} from "@/lib/data/lessons";
import { LessonWorkspace } from "@/components/learn/LessonWorkspace";

export const dynamic = "force-dynamic";

export default async function LessonDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const lesson = getLearningModuleBySlug(slug);
  if (!lesson) notFound();

  let initialCompleted = false;
  try {
    const dbLesson = await prisma.lesson.findUnique({
      where: { slug },
      include: { progress: true },
    });
    initialCompleted = Boolean(dbLesson?.progress?.completed);
  } catch {
    // Graceful fallback
  }

  const idx = LEARNING_MODULES.findIndex((m) => m.slug === slug);
  const prevSlug = idx > 0 ? LEARNING_MODULES[idx - 1].slug : undefined;
  const nextSlug =
    idx >= 0 && idx < LEARNING_MODULES.length - 1
      ? LEARNING_MODULES[idx + 1].slug
      : undefined;

  return (
    <LessonWorkspace
      lesson={lesson}
      initialCompleted={initialCompleted}
      prevSlug={prevSlug}
      nextSlug={nextSlug}
    />
  );
}
