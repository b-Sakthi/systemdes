"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BookOpen,
  Boxes,
  ChevronDown,
  Cpu,
  Database,
  HelpCircle,
  Info,
  LayoutDashboard,
  Menu,
  Moon,
  Sun,
  Trophy,
  X,
} from "lucide-react";
import { ThemeProvider, useAppTheme } from "@/components/ui/ThemeProvider";

interface HealthState {
  status: "checking" | "ok" | "error";
  latencyMs?: number;
}

const PRIMARY_NAV = [
  { label: "Overview", href: "/", icon: LayoutDashboard },
  { label: "Learn", href: "/learn", icon: BookOpen },
  { label: "Builder", href: "/builder", icon: Boxes },
  { label: "Case Studies", href: "/cases", icon: Activity },
  { label: "Challenges", href: "/challenges", icon: Trophy },
];

function ShellFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isDark, setTheme } = useAppTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [health, setHealth] = useState<HealthState>({ status: "checking" });
  const [notice, setNotice] = useState<string | null>(null);

  const checkHealth = useCallback(async () => {
    setHealth({ status: "checking" });
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      const data = (await res.json()) as { status?: string; latencyMs?: number };
      if (res.ok && data.status === "ok") {
        setHealth({ status: "ok", latencyMs: data.latencyMs });
      } else {
        setHealth({ status: "error" });
      }
    } catch {
      setHealth({ status: "error" });
    }
  }, []);

  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  const isRouteActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <div className="min-h-screen p-2 sm:p-4 lg:p-5 pb-20 md:pb-5">
      <div className="max-w-[1480px] mx-auto rounded-[28px] sm:rounded-[32px] bg-[var(--bento-shell)] border border-[var(--bento-border)] p-4 sm:p-5 lg:p-6 shadow-[0_12px_40px_rgba(0,0,0,0.06)]">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-3 mb-5">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-[var(--bento-card)] border border-[var(--bento-border)] shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8F23C] focus-visible:ring-offset-2"
          >
            <span className="h-7 w-7 rounded-full bg-[#1F8A4C] text-[#B8F23C] flex items-center justify-center">
              <Cpu className="h-4 w-4" />
            </span>
            <span className="font-semibold text-sm tracking-tight">
              SystemLab
            </span>
          </Link>

          {/* Centered Pill Nav */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-1 p-1.5 rounded-full bg-[var(--bento-card)] border border-[var(--bento-border)] shadow-sm"
          >
            {PRIMARY_NAV.map((item) => {
              const active = isRouteActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8F23C] ${
                    active
                      ? "bg-[var(--bento-dark-pill)] text-white"
                      : "text-[var(--bento-muted)] hover:text-[var(--bento-text)]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Utility Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void checkHealth()}
              aria-label="Check PostgreSQL status"
              title="Re-check PostgreSQL connection"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--bento-card)] border border-[var(--bento-border)] text-xs font-medium text-[var(--bento-text)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8F23C]"
            >
              <Database className="h-3.5 w-3.5 text-[var(--bento-muted)]" />
              <span
                className={`h-2 w-2 rounded-full ${
                  health.status === "ok"
                    ? "bg-[#16A34A]"
                    : health.status === "error"
                    ? "bg-[#DC2626]"
                    : "bg-[#D97706]"
                }`}
              />
              <span className="font-mono text-[11px]">
                {health.status === "ok"
                  ? `${health.latencyMs}ms`
                  : health.status === "error"
                  ? "offline"
                  : "..."}
              </span>
            </button>

            <button
              type="button"
              aria-label="Platform info"
              onClick={() =>
                setNotice(
                  "SystemLab uses a deterministic queueing and throughput engine with PostgreSQL persistence."
                )
              }
              className="hidden sm:flex h-9 w-9 rounded-full bg-[var(--bento-card)] border border-[var(--bento-border)] items-center justify-center text-[var(--bento-muted)] hover:text-[var(--bento-text)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8F23C]"
            >
              <Info className="h-4 w-4" />
            </button>

            <div className="hidden lg:flex items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-full bg-[var(--bento-card)] border border-[var(--bento-border)] shadow-sm">
              <span className="h-7 w-7 rounded-full bg-[#1F8A4C] text-white text-xs font-semibold flex items-center justify-center">
                SK
              </span>
              <div className="leading-tight">
                <div className="text-xs font-medium">Sakthi</div>
                <div className="text-[11px] text-[var(--bento-muted)]">
                  sakthi@systemlab.dev
                </div>
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-[var(--bento-muted)]" />
            </div>

            <button
              type="button"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileMenuOpen((o) => !o)}
              className="md:hidden h-9 w-9 rounded-full bg-[var(--bento-card)] border border-[var(--bento-border)] flex items-center justify-center text-[var(--bento-text)] cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden mb-4 p-2 rounded-[20px] bg-[var(--bento-card)] border border-[var(--bento-border)] flex flex-wrap gap-1.5">
            {PRIMARY_NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium ${
                  isRouteActive(item.href)
                    ? "bg-[var(--bento-dark-pill)] text-white"
                    : "bg-[var(--bento-surface)] text-[var(--bento-text)]"
                }`}
              >
                {item.label}
              </Link>
            ))}
            <button
              type="button"
              onClick={() => setTheme(isDark ? "light" : "dark")}
              className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-[var(--bento-surface)] text-[var(--bento-text)] inline-flex items-center gap-1"
            >
              {isDark ? (
                <>
                  <Sun className="h-3.5 w-3.5" /> Light
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" /> Dark
                </>
              )}
            </button>
          </div>
        )}

        {notice && (
          <div className="mb-4 px-4 py-2 rounded-full bg-[var(--bento-card)] border border-[var(--bento-border)] text-xs text-[var(--bento-muted)] flex items-center justify-between">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-xs font-medium text-[var(--bento-text)] cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Floating Left Icon Rail + Main Content */}
        <div className="flex gap-5 items-start">
          <aside
            aria-label="Quick navigation"
            className="hidden md:flex flex-col items-center justify-between gap-6 w-14 shrink-0 py-3 rounded-full bg-[var(--bento-card)] border border-[var(--bento-border)] shadow-sm sticky top-5"
          >
            {/* Theme Toggle */}
            <div className="flex flex-col items-center gap-1 p-1 rounded-full bg-[var(--bento-surface)]">
              <button
                type="button"
                aria-label="Light theme"
                title="Light theme"
                onClick={() => setTheme("light")}
                className={`h-8 w-8 rounded-full flex items-center justify-center transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8F23C] ${
                  !isDark
                    ? "bg-[var(--bento-card)] text-[var(--bento-text)] shadow-sm"
                    : "text-[var(--bento-muted)] hover:text-[var(--bento-text)]"
                }`}
              >
                <Sun className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Dark theme"
                title="Dark theme"
                onClick={() => setTheme("dark")}
                className={`h-8 w-8 rounded-full flex items-center justify-center transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8F23C] ${
                  isDark
                    ? "bg-[var(--bento-dark-pill)] text-white shadow-sm"
                    : "text-[var(--bento-muted)] hover:text-[var(--bento-text)]"
                }`}
              >
                <Moon className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col items-center gap-2">
              {PRIMARY_NAV.map((item) => {
                const Icon = item.icon;
                const active = isRouteActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={item.label}
                    aria-label={item.label}
                    className={`h-9 w-9 rounded-full flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8F23C] ${
                      active
                        ? "bg-[var(--bento-dark-pill)] text-white"
                        : "text-[var(--bento-muted)] hover:bg-[var(--bento-surface)] hover:text-[var(--bento-text)]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </Link>
                );
              })}
            </div>

            <div className="flex flex-col items-center gap-2 pt-2 border-t border-[var(--bento-border)]">
              <Link
                href="/learn"
                title="Learning Curriculum"
                aria-label="Learning Curriculum"
                className="h-8 w-8 rounded-full flex items-center justify-center text-[var(--bento-muted)] hover:bg-[var(--bento-surface)] hover:text-[var(--bento-text)]"
              >
                <HelpCircle className="h-4 w-4" />
              </Link>
            </div>
          </aside>

          <main className="flex-1 min-w-0">{children}</main>
        </div>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="md:hidden fixed bottom-3 left-3 right-3 z-40 rounded-full bg-[var(--bento-card)] border border-[var(--bento-border)] shadow-lg px-3 py-1.5 flex items-center justify-around"
      >
        {PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          const active = isRouteActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              className={`h-9 w-9 rounded-full flex items-center justify-center ${
                active
                  ? "bg-[var(--bento-dark-pill)] text-white"
                  : "text-[var(--bento-muted)]"
              }`}
            >
              <Icon className="h-4 w-4" />
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <ShellFrame>{children}</ShellFrame>
    </ThemeProvider>
  );
}
