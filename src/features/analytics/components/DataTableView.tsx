import { useContext } from "react";
import { Button, Card, Empty, Table, Tag } from "antd";
import { DownloadOutlined } from "@ant-design/icons";
import { tableColumns } from "../../../../shared/analytics.js";
import { downloadCsv } from "../../../lib/export";
import { DataContext } from "../../../components/json-render/DataContext";
export default function DataTableView({
  title,
  dataset,
}: {
  title: string;
  dataset: string;
}) {
  const { context } = useContext(DataContext);
  const data = context.datasets[dataset] || [];
  const legacyColumns =
    dataset === "agents"
      ? [
          ["name", "客服"],
          ["value", "服务量"],
          ["resolved", "已解决"],
          ["satisfaction", "满意率 %"],
        ]
      : dataset === "backlog"
        ? [
            ["id", "工单编号"],
            ["date", "创建日期"],
            ["project", "项目"],
            ["category", "问题类型"],
            ["agent", "跟进客服"],
            ["status", "当前状态"],
          ]
        : [];
  const columns: string[][] =
    context.version === 2
      ? tableColumns[dataset as keyof typeof tableColumns] || legacyColumns
      : legacyColumns;
  return (
    <Card className="surface table-card">
      <div className="card-head">
        <h3>{title}</h3>
        <div className="table-actions">
          <Tag bordered={false}>{data.length} 条记录</Tag>
          <Button
            size="small"
            icon={<DownloadOutlined />}
            onClick={() => downloadCsv(title, columns, data)}
          >
            导出 CSV
          </Button>
        </div>
      </div>
      {dataset === "backlog" && context.version === 2 && (
        <p className="card-description">
          按创建时长从高到低展示最多30条；总积压量请以指标卡为准，48h为演示阈值。
        </p>
      )}
      <Table
        size="small"
        rowKey={(r: any) => r.id || r.name || r.label}
        dataSource={data}
        columns={columns.map(([key, label]) => ({
          title: label,
          dataIndex: key,
          sorter:
            context.version === 2
              ? (a: any, b: any) =>
                  typeof a[key] === "number" && typeof b[key] === "number"
                    ? a[key] - b[key]
                    : String(a[key] ?? "").localeCompare(
                        String(b[key] ?? ""),
                        "zh-CN",
                      )
              : undefined,
          render: (value: any) =>
            key === "status" ? (
              <Tag color={value === "完结" ? "green" : "orange"}>{value}</Tag>
            ) : value === null || value === undefined ? (
              "—"
            ) : (
              value
            ),
        }))}
        pagination={
          data.length > 6
            ? {
                pageSize: 6,
                showSizeChanger: false,
                showTotal: (total: number) => `共 ${total} 条`,
              }
            : false
        }
        scroll={{ x: "max-content" }}
        locale={{
          emptyText: (
            <Empty
              description="当前筛选无记录"
              image={Empty.PRESENTED_IMAGE_SIMPLE}
            />
          ),
        }}
      />
    </Card>
  );
}
