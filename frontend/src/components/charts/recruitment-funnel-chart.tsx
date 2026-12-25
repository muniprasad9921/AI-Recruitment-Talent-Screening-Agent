"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { FunnelStageDatum } from "@/lib/demo-data";

const FUNNEL_COLORS = [
  "#4338CA",
  "#4F46E5",
  "#6366F1",
  "#7C7FF5",
  "#16A34A",
  "#15803D",
];

export function RecruitmentFunnelChart({
  data,
}: {
  data: FunnelStageDatum[];
}) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 4, right: 24, left: 12, bottom: 4 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            horizontal={false}
            stroke="#E2E8F0"
          />
          <XAxis
            type="number"
            tick={{ fontSize: 12, fill: "#64748B" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="stage"
            width={88}
            tick={{ fontSize: 12, fill: "#172033", fontWeight: 500 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "rgba(67, 56, 202, 0.06)" }}
            contentStyle={{
              backgroundColor: "#FFFFFF",
              borderColor: "#E2E8F0",
              borderRadius: "8px",
              boxShadow: "0 4px 12px rgba(23, 32, 51, 0.08)",
              fontSize: "12px",
            }}
            formatter={(value, _name, item) => {
              const numeric = Number(value ?? 0);
              const conversion =
                (item?.payload as FunnelStageDatum | undefined)?.conversion ?? "";
              return [
                conversion
                  ? `${numeric.toLocaleString()} candidates (${conversion})`
                  : `${numeric.toLocaleString()} candidates`,
                "Count",
              ];
            }}
          />
          <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={24}>
            {data.map((entry, idx) => (
              <Cell
                key={entry.stage}
                fill={FUNNEL_COLORS[idx % FUNNEL_COLORS.length]}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
