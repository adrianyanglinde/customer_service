import { useState } from "react";
import {
  Alert,
  Button,
  Descriptions,
  Modal,
  Segmented,
  Select,
  Tag,
} from "antd";
import { InfoCircleOutlined } from "@ant-design/icons";
import {
  analyticsViews,
  filterOptions,
  metricDefinitions,
} from "../../../../shared/analytics.js";
import type { Filters } from "../../../app/store";

export default function DashboardControls({
  filters,
  busy,
  onChange,
  onApply,
  onPreset,
  context,
}: {
  filters: Filters;
  busy: boolean;
  onChange: (f: Filters) => void;
  onApply: (f: Filters) => void;
  onPreset: (f: Filters, prompt: string) => void;
  context: any;
}) {
  const [help, setHelp] = useState(false);
  const options = (values: string[]) =>
    values.map((value) => ({ value, label: value }));
  const games =
    filters.project === "全部项目"
      ? Object.values(filterOptions.games).flat()
      : filterOptions.games[
          filters.project as keyof typeof filterOptions.games
        ] || [];
  const select = (
    label: string,
    value: string | number,
    values: any[],
    change: (value: any) => void,
  ) => (
    <div className="dashboard-filter">
      <span>{label}</span>
      <Select
        aria-label={label}
        value={value}
        options={values}
        onChange={change}
        disabled={busy}
      />
    </div>
  );
  return (
    <>
      <div className="dashboard-toolbar">
        <Segmented
          aria-label="分析主题"
          value={filters.report || "overview"}
          disabled={busy}
          options={analyticsViews.map(({ value, label }) => ({ value, label }))}
          onChange={(value) => {
            const next = { ...filters, report: String(value) };
            onChange(next);
            onPreset(
              next,
              analyticsViews.find((v) => v.value === value)!.prompt,
            );
          }}
        />
        <Button icon={<InfoCircleOutlined />} onClick={() => setHelp(true)}>
          指标口径与参考
        </Button>
      </div>
      <div className="dashboard-filters">
        {select(
          "统计周期",
          filters.days,
          [7, 30, 90].map((value) => ({ value, label: `最近 ${value} 天` })),
          (days) => onChange({ ...filters, days }),
        )}
        {select(
          "项目",
          filters.project,
          options(["全部项目", ...filterOptions.projects]),
          (project) => onChange({ ...filters, project, game: "全部游戏" }),
        )}
        {select(
          "游戏",
          filters.game || "全部游戏",
          options(["全部游戏", ...games]),
          (game) => onChange({ ...filters, game }),
        )}
        {select(
          "部门",
          filters.department || "全部部门",
          options(["全部部门", ...filterOptions.departments]),
          (department) =>
            onChange({ ...filters, department, agent: "全部客服" }),
        )}
        {select(
          "客服",
          filters.agent || "全部客服",
          options([
            "全部客服",
            ...filterOptions.agents.filter(
              (_, i) =>
                !filters.department ||
                filters.department === "全部部门" ||
                (i < 3 ? "游戏客服组" : "综合服务组") === filters.department,
            ),
          ]),
          (agent) => onChange({ ...filters, agent }),
        )}
        {select(
          "渠道",
          filters.channel,
          options(["全部渠道", ...filterOptions.channels]),
          (channel) => onChange({ ...filters, channel }),
        )}
        {select(
          "趋势粒度",
          filters.groupBy || "day",
          [
            { value: "day", label: "按日" },
            { value: "week", label: "按周" },
          ],
          (groupBy) => onChange({ ...filters, groupBy }),
        )}
        <div className="dashboard-filter-buttons">
          <Button
            type="primary"
            disabled={busy || !context}
            onClick={() => onApply(filters)}
          >
            应用筛选
          </Button>
          <Button
            disabled={busy || !context}
            onClick={() => {
              const next = {
                days: 30,
                project: "全部项目",
                channel: "全部渠道",
                report: filters.report || "overview",
                department: "全部部门",
                game: "全部游戏",
                agent: "全部客服",
                groupBy: "day",
              };
              onChange(next);
              onApply(next);
            }}
          >
            重置
          </Button>
        </div>
      </div>
      <Alert
        className="analytics-source"
        type="info"
        showIcon
        message="参考 MP 业务口径 · 本地模拟数据"
        description={
          context?.range && context.version !== 2
            ? "这是升级前的历史快照，指标沿用旧口径；建议重新生成以使用新版会话、评价与工单口径。"
            : context?.sourceNote ||
              "按会话接入、人工接待、用户评价和工单工作量构建；首次打开或切换主题加载演示布局，点击生成可使用已配置LLM重新组织。"
        }
      />
      <p className="card-description">
        应用筛选只刷新数据并保留布局；点击「生成看板」才会按所选模式重新组织布局与分析。
      </p>
      {context?.previousRange && (
        <div className="comparison-range">
          <Tag bordered={false}>对比周期</Tag>
          {context.previousRange.start} — {context.previousRange.end}
          <span>{context.comparisonNote}</span>
        </div>
      )}
      <Modal
        title="指标口径与 MP 参考来源"
        open={help}
        onCancel={() => setHelp(false)}
        footer={<Button onClick={() => setHelp(false)}>关闭</Button>}
        width={850}
      >
        <Alert
          type="warning"
          showIcon
          message="参考前端可见字段和解释，不代表已复刻 MP 后端全部统计规则。48h积压、满意合并占比等派生口径已单独标注。无样本显示 —，不计为0。"
        />
        <Descriptions
          bordered
          column={1}
          size="small"
          className="definition-list"
          items={Object.entries(metricDefinitions).map(([key, m]) => ({
            key,
            label: m.label,
            children: m.description,
          }))}
        />
        <p>参考目录：MP / packages/stats/src/pages/</p>
        <ul>
          {[
            "Session/components/ProTable.tsx",
            "Gm/components/ProTable.tsx",
            "Evaluate/components/ProTable.tsx",
            "CloseReason/components/ProTable.tsx",
            "Work/components/Workload/ProTable.tsx",
            "Faq/components/ProTable.tsx",
          ].map((path) => (
            <li key={path}>
              <code>{path}</code>
            </li>
          ))}
        </ul>
        <p>
          评分统计仅包括已评价；已解决占比以有解决评价的会话为分母。工单统计按期间创建批次取样本日状态，与历史时点积压不同。所有图表数值由后端计算，LLM
          只组织展示和建议。
        </p>
      </Modal>
    </>
  );
}
