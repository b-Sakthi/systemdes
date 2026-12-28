import Link from "next/link";
import { Activity, ArrowRight, Play } from "lucide-react";
import { SYSTEM_DESIGN_CASES } from "@/lib/cases/cases";
import {
  Badge,
  PageHeader,
  difficultyToVariant,
} from "@/components/ui/Primitives";

export default function CasesIndexPage() {
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Simulation Directory"
        eyebrowIcon={<Activity className="h-3.5 w-3.5" />}
        title="System Design Case Studies"
        description="Select a real-world architecture to build from scratch in Build Mode or inspect request flow and compare baseline vs optimized metrics in Explore Mode."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {SYSTEM_DESIGN_CASES.map((c, idx) => (
          <div
            key={c.slug}
            className="bento-card bento-card-interactive p-5 sm:p-6 flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono text-[var(--bento-muted)]">
                  CASE {String(idx + 1).padStart(2, "0")} ·{" "}
                  {c.defaultWorkload.incomingRps.toLocaleString()} RPS
                </span>
                <Badge variant={difficultyToVariant(c.difficulty)}>
                  {c.difficulty}
                </Badge>
              </div>

              <h2 className="text-lg font-semibold text-[var(--bento-text)]">
                {c.title}
              </h2>
              <p className="text-xs text-[var(--bento-muted)] leading-relaxed">
                {c.shortDescription}
              </p>

              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {c.concepts.map((concept) => (
                  <span
                    key={concept}
                    className="px-2.5 py-0.5 rounded-full bg-[var(--bento-surface)] text-[11px] text-[var(--bento-muted)]"
                  >
                    {concept}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-[var(--bento-border)]">
              <span className="text-xs text-[var(--bento-muted)] tabular-nums">
                {Math.round(c.defaultWorkload.readWriteRatio * 100)}% read ·{" "}
                {c.baselineArchitecture.nodes.length} nodes
              </span>
              <Link
                href={`/cases/${c.slug}`}
                className="group inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--bento-surface)] hover:bg-[#B8F23C] hover:text-[#111827] text-xs font-semibold transition-colors"
              >
                <Play className="h-3 w-3" />
                Start Simulation
                <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
