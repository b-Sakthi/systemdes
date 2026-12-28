import type {
  FailureInjection,
  SystemEdgeConfig,
  SystemNodeConfig,
  WorkloadConfig,
} from "@/lib/simulation/types";

export interface FailureScenarioPreset {
  id: string;
  label: string;
  description: string;
  injection: FailureInjection;
}

export interface SystemDesignCase {
  slug: string;
  title: string;
  shortDescription: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  concepts: string[];
  problemStatement: string;
  realWorldRequirements: string[];
  functionalRequirements: string[];
  nonFunctionalRequirements: string[];
  defaultWorkload: WorkloadConfig;
  baselineArchitecture: {
    label: string;
    nodes: SystemNodeConfig[];
    edges: SystemEdgeConfig[];
  };
  optimizedArchitecture: {
    label: string;
    nodes: SystemNodeConfig[];
    edges: SystemEdgeConfig[];
  };
  failureScenarios: FailureScenarioPreset[];
  optimizationTips: string[];
  keyLessons: string[];
}
