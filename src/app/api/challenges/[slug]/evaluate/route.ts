import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import {
  evaluateChallengeArchitecture,
  getChallengeBySlug,
} from "@/lib/challenges/challenges";
import type {
  SystemEdgeConfig,
  SystemNodeConfig,
} from "@/lib/simulation/types";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const challengeDef = getChallengeBySlug(slug);
    if (!challengeDef) {
      return NextResponse.json(
        { error: "Challenge not found" },
        { status: 404 }
      );
    }

    const body = (await request.json()) as { nodes?: unknown; edges?: unknown };
    const nodes = (Array.isArray(body?.nodes) ? body.nodes : []) as SystemNodeConfig[];
    const edges = (Array.isArray(body?.edges) ? body.edges : []) as SystemEdgeConfig[];

    const result = evaluateChallengeArchitecture(challengeDef, nodes, edges);

    // Persist submission in PostgreSQL if challenge record exists
    const dbChallenge = await prisma.challenge.findUnique({
      where: { slug },
    });

    if (dbChallenge) {
      await prisma.challengeSubmission.create({
        data: {
          challengeId: dbChallenge.id,
          passed: result.passed,
          score: result.score,
          feedbackJson: JSON.parse(JSON.stringify(result)),
        },
      });
    }

    return NextResponse.json({ result });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to evaluate challenge",
      },
      { status: 500 }
    );
  }
}
