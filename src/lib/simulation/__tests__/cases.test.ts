import { describe, it, expect } from "vitest";
import { validateArchitecture, isValidConnection } from "@/lib/simulation/validator";
import {
  compareArchitectures,
  createInitialSimulationState,
  detectBottlenecks,
  runSimulationTicks,
  stepSimulation,
} from "@/lib/simulation/engine";
import { getCaseBySlug, SYSTEM_DESIGN_CASES } from "@/lib/cases/cases";
import {
  BUILD_CHALLENGES,
  evaluateChallengeArchitecture,
  getChallengeReferenceMetrics,
} from "@/lib/challenges/challenges";
import {
  FINAL_ASSESSMENT_QUESTIONS,
  LEARNING_MODULES,
} from "@/lib/data/lessons";
import { evaluateQuizAnswers } from "@/lib/data/quiz-eval";

describe("Architecture Connection Validator", () => {
  it("accepts valid architecture connections and rejects invalid ones", () => {
    expect(isValidConnection("client", "load_balancer")).toBe(true);
    expect(isValidConnection("api_server", "cache")).toBe(true);
    expect(isValidConnection("database", "client")).toBe(false);
    expect(isValidConnection("object_storage", "api_server")).toBe(false);
  });

  it("validates all 5 predefined case architectures cleanly", () => {
    for (const c of SYSTEM_DESIGN_CASES) {
      const baseRes = validateArchitecture(
        c.baselineArchitecture.nodes,
        c.baselineArchitecture.edges
      );
      const optRes = validateArchitecture(
        c.optimizedArchitecture.nodes,
        c.optimizedArchitecture.edges
      );
      expect(baseRes.valid).toBe(true);
      expect(optRes.valid).toBe(true);
    }
  });

  it("flags missing client and invalid direct database-to-client edge", () => {
    const result = validateArchitecture(
      [
        {
          id: "db-1",
          type: "database",
          label: "DB",
          position: { x: 0, y: 0 },
          properties: { replicas: 1, capacityRpsPerReplica: 1000, baseLatencyMs: 10 },
        },
        {
          id: "api-1",
          type: "api_server",
          label: "API",
          position: { x: 100, y: 0 },
          properties: { replicas: 1, capacityRpsPerReplica: 1000, baseLatencyMs: 10 },
        },
      ],
      [{ id: "bad", source: "db-1", target: "api-1" }]
    );

    expect(result.valid).toBe(false);
    expect(result.issues.length).toBeGreaterThanOrEqual(2);
  });
});

describe("Case 1: URL Shortener", () => {
  const urlCase = getCaseBySlug("url-shortener")!;

  it("reduces database load and latency dramatically when caching and replicas are enabled", () => {
    const comparison = compareArchitectures(
      urlCase.baselineArchitecture.nodes,
      urlCase.baselineArchitecture.edges,
      urlCase.optimizedArchitecture.nodes,
      urlCase.optimizedArchitecture.edges,
      urlCase.defaultWorkload
    );

    expect(comparison.optimized.dbLoadRps).toBeLessThan(
      comparison.baseline.dbLoadRps
    );
    expect(comparison.optimized.throughputRps).toBeGreaterThan(
      comparison.baseline.throughputRps
    );
    expect(comparison.optimized.avgLatencyMs).toBeLessThan(
      comparison.baseline.avgLatencyMs
    );
    expect(comparison.optimized.errorRatePercent).toBe(0);
  });

  it("detects bottlenecks on baseline under 10,000 RPS", () => {
    const ticks = runSimulationTicks(
      urlCase.baselineArchitecture.nodes,
      urlCase.baselineArchitecture.edges,
      urlCase.defaultWorkload,
      { failedNodeIds: [] },
      3
    );
    const findings = detectBottlenecks(
      urlCase.baselineArchitecture.nodes,
      ticks[ticks.length - 1]
    );
    expect(findings.length).toBeGreaterThan(0);
  });
});

describe("Case 2: Real-Time Chat Application", () => {
  const chatCase = getCaseBySlug("real-time-chat")!;

  it("builds up queue depth under overload and recovers when worker capacity increases", () => {
    // Baseline under burst spike -> queue builds up
    const overloadTicks = runSimulationTicks(
      chatCase.baselineArchitecture.nodes,
      chatCase.baselineArchitecture.edges,
      chatCase.defaultWorkload,
      { failedNodeIds: [], spikeActive: true },
      4
    );
    const lastOverload = overloadTicks[overloadTicks.length - 1];
    expect(lastOverload.queueDepth).toBeGreaterThan(0);

    // Optimized architecture at normal load drains queue cleanly
    const state = createInitialSimulationState(
      chatCase.optimizedArchitecture.nodes
    );
    state.queueDepthByNode["mq-1"] = 2000;
    const { nextState, metrics } = stepSimulation(
      chatCase.optimizedArchitecture.nodes,
      chatCase.optimizedArchitecture.edges,
      chatCase.defaultWorkload,
      { failedNodeIds: [] },
      state
    );
    expect(nextState.queueDepthByNode["mq-1"]).toBeLessThan(2000);
    expect(metrics.errorRatePercent).toBe(0);
  });
});

describe("Case 3: Video Streaming Platform", () => {
  const videoCase = getCaseBySlug("video-streaming")!;

  it("dramatically reduces origin and object storage load with CDN caching", () => {
    const cached = runSimulationTicks(
      videoCase.optimizedArchitecture.nodes,
      videoCase.optimizedArchitecture.edges,
      videoCase.defaultWorkload,
      { failedNodeIds: [] },
      3
    );
    const uncached = runSimulationTicks(
      videoCase.optimizedArchitecture.nodes,
      videoCase.optimizedArchitecture.edges,
      videoCase.defaultWorkload,
      { failedNodeIds: [], cacheDisabled: true },
      3
    );

    const cachedLast = cached[cached.length - 1];
    const uncachedLast = uncached[uncached.length - 1];

    expect(cachedLast.originLoadRps).toBeLessThan(uncachedLast.originLoadRps);
    expect(cachedLast.avgLatencyMs).toBeLessThan(uncachedLast.avgLatencyMs);
  });
});

describe("Case 4: E-Commerce Platform", () => {
  const ecomCase = getCaseBySlug("e-commerce-platform")!;

  it("handles 3x flash-sale spike better with async order queue than synchronous DB", () => {
    const comparison = compareArchitectures(
      ecomCase.baselineArchitecture.nodes,
      ecomCase.baselineArchitecture.edges,
      ecomCase.optimizedArchitecture.nodes,
      ecomCase.optimizedArchitecture.edges,
      ecomCase.defaultWorkload,
      { failedNodeIds: [], spikeActive: true }
    );

    expect(comparison.optimized.throughputRps).toBeGreaterThan(
      comparison.baseline.throughputRps
    );
    expect(comparison.optimized.errorRatePercent).toBeLessThan(
      comparison.baseline.errorRatePercent
    );
  });
});

describe("Case 5: Notification Delivery System", () => {
  const notifCase = getCaseBySlug("notification-delivery")!;

  it("models provider failures, retries, and higher delivery with scaled workers", () => {
    const baseWithFailure = runSimulationTicks(
      notifCase.baselineArchitecture.nodes,
      notifCase.baselineArchitecture.edges,
      notifCase.defaultWorkload,
      { failedNodeIds: [], providerFailureRate: 0.25 },
      4
    );
    const optHealthy = runSimulationTicks(
      notifCase.optimizedArchitecture.nodes,
      notifCase.optimizedArchitecture.edges,
      notifCase.defaultWorkload,
      { failedNodeIds: [], providerFailureRate: 0 },
      4
    );

    const failTick = baseWithFailure[baseWithFailure.length - 1];
    const healthyTick = optHealthy[optHealthy.length - 1];

    expect(failTick.failedJobsCount).toBeGreaterThan(0);
    expect(failTick.queueDepth).toBeGreaterThan(0);
    expect(healthyTick.deliveredCount).toBeGreaterThan(failTick.deliveredCount);
    expect(healthyTick.errorRatePercent).toBe(0);
  });
});

describe("8 Build Challenges Evaluators", () => {
  it("passes all 8 challenges when evaluated with their reference optimized architectures and fails empty architectures", () => {
    expect(BUILD_CHALLENGES.length).toBe(8);

    for (const challenge of BUILD_CHALLENGES) {
      const emptyEval = evaluateChallengeArchitecture(challenge, [], []);
      expect(emptyEval.passed).toBe(false);
      expect(emptyEval.score).toBeLessThan(100);

      const ref = getChallengeReferenceMetrics(challenge)!;
      expect(ref).not.toBeNull();
      const optEval = evaluateChallengeArchitecture(
        challenge,
        ref.nodes,
        ref.edges
      );
      expect(optEval.passed).toBe(true);
      expect(optEval.score).toBe(100);
    }
  });

  it("allows worker to cache and read_replica connections for fan-out architectures", () => {
    expect(isValidConnection("worker", "cache")).toBe(true);
    expect(isValidConnection("worker", "read_replica")).toBe(true);
    const validation = validateArchitecture(
      [
        {
          id: "n1",
          type: "database",
          label: "DB",
          position: { x: 0, y: 0 },
          properties: {
            capacityRpsPerReplica: 1000,
            baseLatencyMs: 20,
            replicas: 1,
          },
        },
        {
          id: "n2",
          type: "client",
          label: "Client",
          position: { x: 100, y: 0 },
          properties: {
            capacityRpsPerReplica: 1000,
            baseLatencyMs: 5,
            replicas: 1,
          },
        },
      ],
      [{ id: "e1", source: "n1", target: "n2" }]
    );
    expect(validation.valid).toBe(false);
    expect(validation.issues.length).toBeGreaterThan(0);
  });
});

describe("Learn Quizzes & Final Assessment", () => {
  it("provides 10 modules with at least 5 meaningful questions each and a 10-question final assessment", () => {
    expect(LEARNING_MODULES.length).toBe(10);
    for (const mod of LEARNING_MODULES) {
      expect(mod.quizzes.length).toBeGreaterThanOrEqual(5);
      for (const q of mod.quizzes) {
        expect(q.options.length).toBeGreaterThanOrEqual(3);
        expect(q.correctIndex).toBeGreaterThanOrEqual(0);
        expect(q.correctIndex).toBeLessThan(q.options.length);
        expect(q.explanation.length).toBeGreaterThan(10);
        expect(q.wrongReason.length).toBeGreaterThan(10);
      }
    }
    expect(FINAL_ASSESSMENT_QUESTIONS.length).toBe(10);
  });

  it("evaluates quiz answers accurately with score percentage and pass threshold", () => {
    const sampleQuestions = LEARNING_MODULES[0].quizzes;
    const allRight: Record<number, number> = {};
    const partialRight: Record<number, number> = {};

    sampleQuestions.forEach((q, idx) => {
      allRight[idx] = q.correctIndex;
      partialRight[idx] =
        idx < 2 ? q.correctIndex : (q.correctIndex + 1) % q.options.length;
    });

    const passResult = evaluateQuizAnswers(sampleQuestions, allRight, 60);
    expect(passResult.scorePercent).toBe(100);
    expect(passResult.correctCount).toBe(sampleQuestions.length);
    expect(passResult.passed).toBe(true);
    expect(passResult.results.every((r) => r.isCorrect)).toBe(true);

    const failResult = evaluateQuizAnswers(sampleQuestions, partialRight, 60);
    expect(failResult.correctCount).toBe(2);
    expect(failResult.scorePercent).toBe(40);
    expect(failResult.passed).toBe(false);
    expect(failResult.results[0].isCorrect).toBe(true);
    expect(failResult.results[2].isCorrect).toBe(false);
  });
});
