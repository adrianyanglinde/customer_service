import { useContext, useEffect, useRef } from "react";
import { Card } from "antd";
import { DataContext } from "../../../components/json-render/DataContext";
import * as echarts from "echarts/core";
import { LineChart, BarChart, PieChart, HeatmapChart } from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  VisualMapComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
echarts.use([
  LineChart,
  BarChart,
  PieChart,
  HeatmapChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  VisualMapComponent,
  CanvasRenderer,
]);
const colors = ["#1677ff", "#69b1ff", "#722ed1", "#faad14", "#13c2c2"];
export default function ChartView({
  title,
  dataset,
  kind,
  description,
}: {
  title: string;
  dataset: string;
  kind: string;
  description: string;
}) {
  const { context } = useContext(DataContext);
  const ref = useRef<HTMLDivElement>(null);
  const data = context.datasets[dataset] || [];
  const unit = context.datasetMeta?.[dataset]?.unit || "单";
  useEffect(() => {
    if (!ref.current) return;
    const chart = echarts.init(ref.current);
    const base = {
      color: colors,
      textStyle: { fontFamily: "Inter, -apple-system, sans-serif" },
      tooltip: { trigger: kind === "line" ? "axis" : "item" },
      grid: { left: 12, right: 22, top: 25, bottom: 12, containLabel: true },
    };
    let option: any;
    if (kind === "donut")
      option = {
        ...base,
        tooltip: { trigger: "item", formatter: `{b}: {c} ${unit} ({d}%)` },
        legend: {
          bottom: 0,
          type: "scroll",
          icon: "circle",
          itemWidth: 8,
          textStyle: { color: "#595959" },
        },
        series: [
          {
            type: "pie",
            radius: ["52%", "75%"],
            center: ["50%", "44%"],
            itemStyle: { borderRadius: 6, borderColor: "#fff", borderWidth: 4 },
            label: { show: false },
            data,
          },
        ],
      };
    else if (kind === "heatmap")
      option = {
        ...base,
        tooltip: {
          formatter: (p: any) =>
            `${["周日", "周一", "周二", "周三", "周四", "周五", "周六"][p.value[1]]} ${p.value[0] + 8}:00 · ${p.value[2]} ${unit}`,
        },
        grid: { left: 40, right: 14, top: 10, bottom: 60 },
        xAxis: {
          type: "category",
          data: Array.from({ length: 15 }, (_, i) => `${i + 8}`),
          splitArea: { show: true },
          axisLine: { show: false },
          axisTick: { show: false },
        },
        yAxis: {
          type: "category",
          data: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"],
          axisLine: { show: false },
          axisTick: { show: false },
        },
        visualMap: {
          min: 0,
          max: Math.max(1, ...data.map((d: any) => d.value)),
          calculable: false,
          orient: "horizontal",
          bottom: 0,
          left: "center",
          inRange: { color: ["#f0f5ff", "#91caff", "#1677ff"] },
        },
        series: [
          {
            type: "heatmap",
            data: data.map((d: any) => [d.hour - 8, d.day, d.value]),
            itemStyle: {
              borderColor: "white",
              borderWidth: 3,
              borderRadius: 3,
            },
          },
        ],
      };
    else if (kind === "bar")
      option = {
        ...base,
        xAxis: {
          type: "value",
          splitLine: { lineStyle: { color: "#f0f0f0" } },
          axisLabel: { color: "#8c8c8c" },
        },
        yAxis: {
          type: "category",
          data: data.map((d: any) => d.name),
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: { color: "#595959" },
        },
        series: [
          {
            type: "bar",
            data: data.map((d: any, i: number) => ({
              value: d.value,
              itemStyle: {
                color: colors[i % colors.length],
                borderRadius: [0, 5, 5, 0],
              },
            })),
            barMaxWidth: 22,
          },
        ],
      };
    else
      option = {
        ...base,
        xAxis: {
          type: "category",
          boundaryGap: false,
          data: data.map((d: any) => d.name.slice(5)),
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: { color: "#8c8c8c", hideOverlap: true },
        },
        yAxis: {
          type: "value",
          splitLine: { lineStyle: { color: "#f0f0f0", type: "dashed" } },
          axisLabel: { color: "#8c8c8c" },
        },
        series: [
          {
            type: "line",
            smooth: true,
            symbol: "circle",
            symbolSize: 5,
            lineStyle: { width: 3 },
            areaStyle: {
              color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                { offset: 0, color: "#1677ff2b" },
                { offset: 1, color: "#1677ff02" },
              ]),
            },
            data: data.map((d: any) => d.value),
          },
        ],
      };
    chart.setOption(option);
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
      chart.dispose();
    };
  }, [data, kind, unit]);
  return (
    <Card className="surface chart-card">
      <div className="card-head">
        <h3>{title}</h3>
        <span className="chart-kind">
          {kind === "line"
            ? "趋势"
            : kind === "heatmap"
              ? "时段"
              : kind === "donut"
                ? "占比"
                : "分布"}
        </span>
      </div>
      <p className="card-description">
        {context.datasetMeta?.[dataset]?.description || description} · 单位：
        {unit}
      </p>
      <div ref={ref} className="chart" role="img" aria-label={title} />
    </Card>
  );
}
