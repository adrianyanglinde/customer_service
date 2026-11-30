import { useContext } from "react";
import { Alert } from "antd";
import { DataContext } from "./DataContext";

export default function InsightView({
  title,
  text,
  tone,
}: {
  title: string;
  text: string;
  tone: "info" | "warning" | "success";
}) {
  const { analysisStale } = useContext(DataContext);
  return (
    <Alert
      className={"insight " + (analysisStale ? "info" : tone)}
      type={analysisStale ? "info" : tone}
      showIcon
      message={analysisStale ? "分析待更新" : title}
      description={
        analysisStale
          ? "筛选后的指标、图表和明细已更新。原生成分析基于旧数据，点击「生成看板」可重新分析。"
          : text
      }
    />
  );
}
