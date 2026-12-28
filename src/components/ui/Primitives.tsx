import type { ReactNode } from "react";

export function Panel({
  children,
  className = "",
  interactive = false,
}: {
  children: ReactNode;
  className?: string;
  interactive?: boolean;
}) {
  return (
    <section
      className={`bento-card ${
        interactive ? "bento-card-interactive" : ""
      } ${className}`}
    >
      {children}
    </section>
  );
}

export function PanelHeader({
  title,
  icon,
  right,
}: {
  title: string;
  icon?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="px-5 py-3.5 border-b border-[var(--bento-border)] flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        {icon}
        <h2 className="text-sm font-semibold text-[var(--bento-text)] truncate">
          {title}
        </h2>
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  eyebrowIcon,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  eyebrowIcon?: ReactNode;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <section className="bento-card p-5 sm:p-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F8A4C] dark:text-[#B8F23C]">
            {eyebrowIcon}
            <span>{eyebrow}</span>
          </div>
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[var(--bento-text)]">
            {title}
          </h1>
          {description && (
            <p className="text-xs sm:text-sm text-[var(--bento-muted)] max-w-2xl leading-relaxed">
              {description}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {actions}
          </div>
        )}
      </div>
    </section>
  );
}

type BadgeVariant = "default" | "signal" | "ok" | "warn" | "crit" | "info";

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  default:
    "bg-[var(--bento-surface)] text-[var(--bento-muted)] border-transparent",
  signal:
    "bg-[#B8F23C]/25 text-[#14532D] dark:text-[#B8F23C] border-[#1F8A4C]/20",
  ok: "bg-[#22C55E]/15 text-[#15803D] dark:text-[#4ADE80] border-[#22C55E]/25",
  info: "bg-[#0EA5E9]/15 text-[#0369A1] dark:text-[#38BDF8] border-[#0EA5E9]/25",
  warn: "bg-[#F59E0B]/15 text-[#B45309] dark:text-[#FBBF24] border-[#F59E0B]/25",
  crit: "bg-[#EF4444]/15 text-[#B91C1C] dark:text-[#F87171] border-[#EF4444]/25",
};

export function Badge({
  children,
  variant = "default",
  className = "",
}: {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-medium ${BADGE_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}

export function difficultyToVariant(difficulty: string): BadgeVariant {
  if (difficulty === "Beginner") return "ok";
  if (difficulty === "Intermediate") return "info";
  return "warn";
}

export function ProgressBar({
  value,
  max = 100,
}: {
  value: number;
  max?: number;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, Math.round((value / max) * 100))) : 0;
  return (
    <div className="h-4 w-full rounded-full bento-hatched-track overflow-hidden p-0.5">
      <div
        className="h-full rounded-full bg-[#1F8A4C] transition-all duration-300"
        style={{ width: `${Math.max(pct > 0 ? 5 : 0, pct)}%` }}
      />
    </div>
  );
}

export function StatusDot({
  status,
  label,
}: {
  status: "ok" | "warn" | "crit";
  label: string;
}) {
  const color =
    status === "ok"
      ? "bg-[#16A34A]"
      : status === "warn"
      ? "bg-[#D97706]"
      : "bg-[#DC2626]";
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--bento-text)]">
      <span className={`h-2 w-2 rounded-full ${color}`} />
      {label}
    </span>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="p-6 text-center rounded-[20px] bg-[var(--bento-surface)]/70 border border-[var(--bento-border)] space-y-2">
      <div className="text-sm font-medium text-[var(--bento-text)]">
        {title}
      </div>
      <p className="text-xs text-[var(--bento-muted)] max-w-md mx-auto">
        {description}
      </p>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}
