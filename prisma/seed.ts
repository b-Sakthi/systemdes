import { PrismaClient } from "@prisma/client";
import { LEARNING_MODULES } from "../src/lib/data/lessons";
import { BUILD_CHALLENGES } from "../src/lib/challenges/challenges";

const prisma = new PrismaClient();

async function main() {
  for (const mod of LEARNING_MODULES) {
    const contentJson = JSON.parse(
      JSON.stringify({
        explanation: mod.explanation,
        realWorldExample: mod.realWorldExample,
        quiz: mod.quiz,
      })
    );
    await prisma.lesson.upsert({
      where: { slug: mod.slug },
      update: {
        title: mod.title,
        summary: mod.summary,
        category: mod.category,
        difficulty: mod.difficulty,
        estimatedMinutes: mod.estimatedMinutes,
        orderIndex: mod.orderIndex,
        contentJson,
      },
      create: {
        slug: mod.slug,
        title: mod.title,
        summary: mod.summary,
        category: mod.category,
        difficulty: mod.difficulty,
        estimatedMinutes: mod.estimatedMinutes,
        orderIndex: mod.orderIndex,
        contentJson,
      },
    });
  }

  await prisma.lesson.upsert({
    where: { slug: "final-assessment" },
    update: {
      title: "Final Knowledge Assessment",
      summary:
        "10-question comprehensive exam covering all distributed systems modules.",
      category: "Assessment",
      difficulty: "Advanced",
      estimatedMinutes: 15,
      orderIndex: 99,
      contentJson: {},
    },
    create: {
      slug: "final-assessment",
      title: "Final Knowledge Assessment",
      summary:
        "10-question comprehensive exam covering all distributed systems modules.",
      category: "Assessment",
      difficulty: "Advanced",
      estimatedMinutes: 15,
      orderIndex: 99,
      contentJson: {},
    },
  });

  // Remove legacy slug if present so all 5 canonical challenges stay clean
  await prisma.challenge.deleteMany({
    where: { slug: "design-url-shortener" },
  });

  for (const ch of BUILD_CHALLENGES) {
    await prisma.challenge.upsert({
      where: { slug: ch.slug },
      update: {
        title: ch.title,
        summary: ch.scenario,
        difficulty: ch.difficulty,
        targetRps: ch.targetWorkload.incomingRps,
        maxLatencyMs: ch.maxLatencyMs,
        requirements: ch.requirements,
      },
      create: {
        slug: ch.slug,
        title: ch.title,
        summary: ch.scenario,
        difficulty: ch.difficulty,
        targetRps: ch.targetWorkload.incomingRps,
        maxLatencyMs: ch.maxLatencyMs,
        requirements: ch.requirements,
      },
    });
  }

  const existingDesign = await prisma.architectureDesign.findFirst({
    where: { name: "Baseline Web Service" },
  });

  if (!existingDesign) {
    await prisma.architectureDesign.create({
      data: {
        name: "Baseline Web Service",
        description:
          "Starter three-tier topology: Client -> Load Balancer -> API Server -> Cache & PostgreSQL.",
        nodeCount: 5,
        nodesJson: [
          {
            id: "client-1",
            type: "client",
            label: "Web Clients",
            position: { x: 40, y: 150 },
            properties: { replicas: 1, capacityRpsPerReplica: 30000, baseLatencyMs: 0 },
          },
          {
            id: "lb-1",
            type: "load_balancer",
            label: "Edge Load Balancer",
            position: { x: 250, y: 150 },
            properties: { replicas: 1, capacityRpsPerReplica: 20000, baseLatencyMs: 2 },
          },
          {
            id: "api-1",
            type: "api_server",
            label: "API Cluster",
            position: { x: 460, y: 150 },
            properties: { replicas: 2, capacityRpsPerReplica: 4500, baseLatencyMs: 8 },
          },
          {
            id: "cache-1",
            type: "cache",
            label: "Redis Cache",
            position: { x: 680, y: 50 },
            properties: {
              replicas: 1,
              capacityRpsPerReplica: 25000,
              baseLatencyMs: 1.5,
              cacheHitRatio: 0.85,
            },
          },
          {
            id: "db-1",
            type: "database",
            label: "Primary PostgreSQL",
            position: { x: 680, y: 230 },
            properties: {
              replicas: 1,
              capacityRpsPerReplica: 3000,
              baseLatencyMs: 15,
              dbIndexEnabled: true,
            },
          },
        ],
        edgesJson: [
          { id: "e1", source: "client-1", target: "lb-1" },
          { id: "e2", source: "lb-1", target: "api-1" },
          { id: "e3", source: "api-1", target: "cache-1" },
          { id: "e4", source: "api-1", target: "db-1" },
        ],
      },
    });
  }

  console.log("Seed completed: 10 lessons, Build URL Shortener challenge, and baseline design.");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
