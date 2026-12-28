"use client";

import { useEffect, useState } from "react";

const SIM_SAMPLES = [
  { p95: 38.4, rps: 10240, hit: 91.8 },
  { p95: 41.2, rps: 10680, hit: 92.4 },
  { p95: 36.9, rps: 9890, hit: 93.1 },
  { p95: 43.5, rps: 11120, hit: 91.2 },
  { p95: 39.1, rps: 10450, hit: 92.6 },
];

export function HeroTopology() {
  const [sampleIdx, setSampleIdx] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const id = setInterval(() => {
      setSampleIdx((prev) => (prev + 1) % SIM_SAMPLES.length);
    }, 1000);
    return () => clearInterval(id);
  }, [reducedMotion]);

  const sample = SIM_SAMPLES[sampleIdx];

  return (
    <div className="rounded-sm border border-[#1c2330] bg-[#080a0e] p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#94a3b8]">
        <span className="uppercase tracking-wider">Live Topology Preview</span>
        <span className="inline-flex items-center gap-1.5 text-[#22c55e]">
          <span
            className={`h-1.5 w-1.5 rounded-full bg-[#22c55e] ${
              reducedMotion ? "" : "animate-pulse"
            }`}
          />
          {reducedMotion ? "Static (Reduced Motion)" : "Simulating"}
        </span>
      </div>

      {/* SVG Topology: Client -> LB -> 3 App Replicas -> Cache -> DB */}
      <svg
        viewBox="0 0 540 164"
        className="w-full h-auto block"
        role="img"
        aria-label="Animated system topology showing Client, Load Balancer, 3 App Replicas, Cache, and Database"
      >
        <defs>
          <marker
            id="hero-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
          </marker>
        </defs>

        {/* Edges */}
        <g stroke="#263042" strokeWidth="1.5" fill="none">
          {/* Client -> LB */}
          <path id="edge-c-lb" d="M 86 82 L 122 82" markerEnd="url(#hero-arrow)" />
          {/* LB -> 3 App Replicas */}
          <path id="edge-lb-a1" d="M 206 82 L 244 30" markerEnd="url(#hero-arrow)" />
          <path id="edge-lb-a2" d="M 206 82 L 244 82" markerEnd="url(#hero-arrow)" />
          <path id="edge-lb-a3" d="M 206 82 L 244 134" markerEnd="url(#hero-arrow)" />
          {/* 3 App Replicas -> Cache */}
          <path id="edge-a1-cache" d="M 332 30 L 366 56" markerEnd="url(#hero-arrow)" />
          <path id="edge-a2-cache" d="M 332 82 L 366 64" markerEnd="url(#hero-arrow)" />
          <path id="edge-a3-cache" d="M 332 134 L 366 112" markerEnd="url(#hero-arrow)" />
          {/* Cache -> DB */}
          <path id="edge-cache-db" d="M 410 78 L 410 100" markerEnd="url(#hero-arrow)" />
          {/* App2 -> DB direct miss path */}
          <path
            id="edge-a2-db"
            d="M 332 88 L 366 118"
            strokeDasharray="3 3"
            markerEnd="url(#hero-arrow)"
          />
        </g>

        {/* Animated Traffic Packets (paused when prefers-reduced-motion) */}
        {!reducedMotion && (
          <g fill="#38bdf8">
            <circle r="2.6">
              <animateMotion dur="1.2s" repeatCount="indefinite" path="M 86 82 L 122 82" />
            </circle>
            <circle r="2.4">
              <animateMotion dur="1.4s" repeatCount="indefinite" path="M 206 82 L 244 30" />
            </circle>
            <circle r="2.4" fill="#22c55e">
              <animateMotion dur="1.1s" repeatCount="indefinite" path="M 206 82 L 244 82" />
            </circle>
            <circle r="2.4">
              <animateMotion dur="1.6s" repeatCount="indefinite" path="M 206 82 L 244 134" />
            </circle>
            <circle r="2.3" fill="#22c55e">
              <animateMotion dur="1.3s" repeatCount="indefinite" path="M 332 82 L 366 64" />
            </circle>
            <circle r="2.2" fill="#f59e0b">
              <animateMotion dur="1.8s" repeatCount="indefinite" path="M 410 78 L 410 100" />
            </circle>
          </g>
        )}

        {/* Nodes */}
        {/* Client */}
        <g transform="translate(10, 62)">
          <rect width="76" height="40" rx="2" fill="#11161f" stroke="#38bdf8" strokeWidth="1" />
          <text x="38" y="18" textAnchor="middle" fill="#edf2f7" fontSize="10" fontWeight="600">
            Client
          </text>
          <text x="38" y="31" textAnchor="middle" fill="#94a3b8" fontSize="8" fontFamily="monospace">
            Ingress
          </text>
        </g>

        {/* Load Balancer */}
        <g transform="translate(126, 62)">
          <rect width="80" height="40" rx="2" fill="#11161f" stroke="#263042" strokeWidth="1" />
          <text x="40" y="18" textAnchor="middle" fill="#edf2f7" fontSize="10" fontWeight="600">
            Load Bal.
          </text>
          <text x="40" y="31" textAnchor="middle" fill="#38bdf8" fontSize="8" fontFamily="monospace">
            L7 Proxy
          </text>
        </g>

        {/* 3 App Replicas */}
        {[
          { y: 10, label: "App #1" },
          { y: 62, label: "App #2" },
          { y: 114, label: "App #3" },
        ].map((app) => (
          <g key={app.label} transform={`translate(248, ${app.y})`}>
            <rect width="84" height="38" rx="2" fill="#11161f" stroke="#263042" strokeWidth="1" />
            <circle cx="10" cy="19" r="2.5" fill="#22c55e" />
            <text x="46" y="17" textAnchor="middle" fill="#edf2f7" fontSize="10" fontWeight="600">
              {app.label}
            </text>
            <text x="46" y="29" textAnchor="middle" fill="#94a3b8" fontSize="8" fontFamily="monospace">
              API Replica
            </text>
          </g>
        ))}

        {/* Cache */}
        <g transform="translate(370, 36)">
          <rect width="84" height="40" rx="2" fill="#11161f" stroke="#22c55e" strokeWidth="1" />
          <text x="42" y="18" textAnchor="middle" fill="#edf2f7" fontSize="10" fontWeight="600">
            Cache
          </text>
          <text x="42" y="31" textAnchor="middle" fill="#22c55e" fontSize="8" fontFamily="monospace">
            Redis
          </text>
        </g>

        {/* DB */}
        <g transform="translate(370, 104)">
          <rect width="84" height="40" rx="2" fill="#11161f" stroke="#f59e0b" strokeWidth="1" />
          <text x="42" y="18" textAnchor="middle" fill="#edf2f7" fontSize="10" fontWeight="600">
            Database
          </text>
          <text x="42" y="31" textAnchor="middle" fill="#f59e0b" fontSize="8" fontFamily="monospace">
            Postgres
          </text>
        </g>
      </svg>

      {/* Live 1s Readout */}
      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#1c2330] text-xs font-mono">
        <div>
          <span className="block text-[10px] uppercase text-[#94a3b8]">
            p95 Latency
          </span>
          <span className="text-sm font-semibold text-[#38bdf8]">
            {sample.p95} ms
          </span>
        </div>
        <div>
          <span className="block text-[10px] uppercase text-[#94a3b8]">
            Throughput
          </span>
          <span className="text-sm font-semibold text-[#22c55e]">
            {sample.rps.toLocaleString()} rps
          </span>
        </div>
        <div>
          <span className="block text-[10px] uppercase text-[#94a3b8]">
            Cache Hit
          </span>
          <span className="text-sm font-semibold text-[#edf2f7]">
            {sample.hit}%
          </span>
        </div>
      </div>
    </div>
  );
}
