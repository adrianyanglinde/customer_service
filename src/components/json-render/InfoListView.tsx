import { useContext } from "react";
import { Card, Empty } from "antd";
import { DataContext } from "./DataContext";
export default function InfoListView({
  title,
  dataset,
  style,
}: {
  title: string;
  dataset: string;
  style: string;
}) {
  const { context } = useContext(DataContext);
  const data = context.datasets[dataset] || [];
  return (
    <Card className="surface info-card">
      <h3>{title}</h3>
      <div className={"info-list " + style}>
        {data.map((item: any, i: number) => (
          <div className="info-row" key={item.id || i}>
            <span className="item-marker">
              {style === "steps"
                ? String(i + 1).padStart(2, "0")
                : style === "timeline"
                  ? "·"
                  : null}
            </span>
            <span className="item-label">{item.label}</span>
            {item.value && <strong>{item.value}</strong>}
          </div>
        ))}
      </div>
      {!data.length && (
        <Empty
          description="当前无补充项"
          image={Empty.PRESENTED_IMAGE_SIMPLE}
        />
      )}
    </Card>
  );
}
