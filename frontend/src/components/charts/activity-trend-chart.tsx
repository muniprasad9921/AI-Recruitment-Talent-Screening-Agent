"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ActivityTrendDatum } from "@/lib/demo-data";

export function ActivityTrendChart({
  data,
}: {
  data: ActivityTrendDatum[];
}) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
        >
          <defs>
            <linearGradient id="tfPrimaryFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#4338CA" stopOpacity={0.22} />
              <stop offset="95%" stopColor="#4338CA" stopOpacity={0.01} />
            </linearGradient>
            <linearGradient id="tfSuccessFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#16A34A" stopOpacity={0.2} />
              <stop offset="95%" stopColor="#16A34A" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="#E2E8F0"
          />
          <XAxis
            dataKey="week"
            tick={{ fontSize: 12, fill: "#64748B" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 12, fill: "#64748B" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#FFFFFF",
              borderColor: "#E2E8F0",
              borderRadius: "8px",
              boxShadow: "0 4px 12px rgba(23, 32, 51, 0.08)",
              fontSize: "12px",
            }}
          />
          <Area
            type="monotone"
            dataKey="applications"
            name="Applications"
            stroke="#4338CA"
            strokeWidth={2}
            fill="url(#tfPrimaryFill)"
          />
          <Area
            type="monotone"
            dataKey="interviews"
            name="Interviews"
            stroke="#16A34A"
            strokeWidth={2}
            fill="url(#tfSuccessFill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
