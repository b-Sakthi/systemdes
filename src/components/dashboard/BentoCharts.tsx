"use client";

import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export function useCountUp(
  target: number,
  decimals = 0,
  durationMs = 650
): string {
  const [value, setValue] = useState<number>(target);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) {
      setValue(target);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const step = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(target * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setValue(target);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  if (decimals > 0) {
    return value.toFixed(decimals);
  }
  return Math.round(value).toLocaleString();
}

export interface TrafficBucket {
  bucket: string;
  served: number;
  dropped: number;
}

export function TrafficServedChart({
  data,
  isDark,
}: {
  data: TrafficBucket[];
  isDark: boolean;
}) {
  return (
    <div className="h-[190px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 8, right: 4, left: -18, bottom: 0 }}
          barCategoryGap="24%"
        >
          <defs>
            <pattern
              id="bento-lime-hatch"
              width="6"
              height="6"
              patternTransform="rotate(45 0 0)"
              patternUnits="userSpaceOnUse"
            >
              <rect width="6" height="6" fill="#B8F23C" />
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="6"
                stroke="#9ED627"
                strokeWidth="2.5"
              />
            </pattern>
          </defs>
          <CartesianGrid
            vertical={false}
            strokeDasharray="4 4"
            stroke={isDark ? "rgba(255,255,255,0.08)" : "rgba(17,24,39,0.08)"}
          />
          <XAxis
            dataKey="bucket"
            axisLine={false}
            tickLine={false}
            tick={{
              fill: isDark ? "#9CA3AF" : "#6B7280",
              fontSize: 11,
            }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{
              fill: isDark ? "#9CA3AF" : "#6B7280",
              fontSize: 11,
            }}
            tickFormatter={(v: number) =>
              v >= 1000 ? `${Math.round(v / 1000)}k` : `${v}`
            }
          />
          <Tooltip
            cursor={{
              fill: isDark ? "rgba(255,255,255,0.04)" : "rgba(17,24,39,0.04)",
            }}
            contentStyle={{
              backgroundColor: isDark ? "#16191C" : "#FFFFFF",
              borderColor: isDark
                ? "rgba(255,255,255,0.12)"
                : "rgba(17,24,39,0.08)",
              borderRadius: "14px",
              color: isDark ? "#F3F4F6" : "#111827",
              fontSize: "12px",
            }}
          />
          <Bar
            dataKey="dropped"
            name="Dropped"
            stackId="traffic"
            fill={isDark ? "#3B424C" : "#1A1A1A"}
            radius={[0, 0, 4, 4]}
          />
          <Bar
            dataKey="served"
            name="Served"
            stackId="traffic"
            fill="url(#bento-lime-hatch)"
            radius={[6, 6, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
