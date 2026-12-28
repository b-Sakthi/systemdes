import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const designs = await prisma.architectureDesign.findMany({
      orderBy: { updatedAt: "desc" },
    });
    return NextResponse.json({ designs });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to load designs",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      name?: unknown;
      description?: unknown;
      nodes?: unknown;
      edges?: unknown;
    };
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const description =
      typeof body?.description === "string" ? body.description.trim() : "";
    const nodes = Array.isArray(body?.nodes) ? body.nodes : [];
    const edges = Array.isArray(body?.edges) ? body.edges : [];

    if (!name) {
      return NextResponse.json(
        { error: "Design name is required" },
        { status: 400 }
      );
    }

    const design = await prisma.architectureDesign.create({
      data: {
        name,
        description: description || "Custom architecture built in SystemLab",
        nodesJson: nodes,
        edgesJson: edges,
        nodeCount: nodes.length,
      },
    });

    return NextResponse.json({ design }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to save design",
      },
      { status: 500 }
    );
  }
}
