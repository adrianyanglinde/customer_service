import { useContext } from "react";
import { Card, Statistic, Tooltip } from "antd";
import { QuestionCircleOutlined } from "@ant-design/icons";
import { DataContext } from "../../../components/json-render/DataContext";
export default function MetricView(props: { metric: string; label: string }) {
  const { context } = useContext(DataContext);
  const m = context.metrics[props.metric];
  const label = m.label || props.label;
  const improved =
    m.delta !== null && m.delta !== undefined && m.higherIsBetter !== null
      ? m.higherIsBetter
        ? m.delta >= 0
        : m.delta <= 0
      : null;
  return (
    <Card className="surface metric">
      <div className="metric-label">
        <span>{label}</span>
        <Tooltip title={m.description || "历史快照指标"}>
          <QuestionCircleOutlined />
        </Tooltip>
      </div>
      <Statistic
        className="metric-value"
        value={m.value === null ? "—" : m.value}
        suffix={m.value === null ? "" : m.unit}
      />
      {context.version === 2 ? (
        <>
          <div
            className={
              "metric-comparison " +
              (improved === null
                ? "neutral"
                : improved
                  ? "improved"
                  : "worsened")
            }
          >
            {m.delta === null
              ? "上一周期无可比基数"
              : `${m.comparisonLabel} ${m.delta > 0 ? "+" : ""}${m.delta}${m.deltaUnit}`}
            <Tooltip
              title={`上期值：${m.previous ?? "无样本"} ${m.unit}。${context.comparisonNote}`}
            >
              <QuestionCircleOutlined />
            </Tooltip>
          </div>
          <div className="metric-foot">{m.description}</div>
        </>
      ) : (
        <div className="metric-foot">来自历史筛选范围的演示记录</div>
      )}
    </Card>
  );
}
