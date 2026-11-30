import FaqPage from "../features/faq/FaqPage";
import { normalizeMockFilters } from "../../shared/mpMock.js";
import DashboardControls from "../features/analytics/components/DashboardControls";
import { analyticsViews } from "../../shared/analytics.js";
import type { Filters } from "./store";
import React, { useEffect, useRef, useState } from "react";
import {
  App as AntApp,
  Alert,
  Button,
  Drawer,
  Empty,
  Input,
  Menu,
  Modal,
  Segmented,
  Spin,
  Tag,
} from "antd";
import {
  AppstoreOutlined,
  BarChartOutlined,
  CodeOutlined,
  CommentOutlined,
  DownloadOutlined,
  HistoryOutlined,
  PlusOutlined,
  SettingOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { Renderer, JSONUIProvider } from "@json-render/react";
import { DataContext, registry } from "../components/json-render/registry";
import { api } from "../lib/api";
import {
  setScene,
  setMode,
  setFilters,
  useAppDispatch,
  useWorkspace,
  Scene,
} from "./store";

const analyticsPrompts = [
  analyticsViews[0].prompt,
  "分析排队流失、响应分布和关闭原因",
  "分析工单积压与客服状态工作量",
  "分析五档满意度、评价与解决质量",
];
export default function App() {
  const { message } = AntApp.useApp();
  const dispatch = useAppDispatch();
  const { scene, mode, filters } = useWorkspace();
  const [config, setConfig] = useState<any>(null),
    [result, setResult] = useState<any>(null),
    [prompt, setPrompt] = useState(analyticsPrompts[0]),
    [busy, setBusy] = useState(false),
    [refreshing, setRefreshing] = useState(false),
    [error, setError] = useState(""),
    [history, setHistory] = useState<any[]>([]),
    [drawer, setDrawer] = useState<"json" | "history" | null>(null),
    [settings, setSettings] = useState(false);
  const [faqHistoryOpen, setFaqHistoryOpen] = useState(false);
  const requestId = useRef(0);
  const mounted = useRef(true);
  async function refreshHistory(s: Scene) {
    try {
      setHistory(await api("/history?scene=" + s));
    } catch {
      /* Generation remains available if history refresh fails. */
    }
  }
  async function run(
    options: {
      scene?: Scene;
      prompt?: string;
      mode?: "demo" | "llm";
      filters?: Filters;
    } = {},
  ) {
    const current = ++requestId.current,
      s = options.scene || scene;
    setBusy(true);
    setRefreshing(false);
    setError("");
    try {
      const data = await api("/generate", {
        scene: s,
        prompt: options.prompt || prompt,
        mode: options.mode || mode,
        filters: options.filters || filters,
      });
      if (current !== requestId.current || !mounted.current) return;
      setResult(data);
      await refreshHistory(s);
    } catch (e) {
      if (current === requestId.current) setError((e as Error).message);
    } finally {
      if (current === requestId.current) setBusy(false);
    }
  }
  async function refreshData(next: Filters) {
    if (!result) return;
    const current = ++requestId.current;
    setBusy(true);
    setRefreshing(true);
    setError("");
    try {
      const data = await api("/analytics/query", { filters: next });
      if (current !== requestId.current || !mounted.current) return;
      setResult(
        (previous: any) =>
          previous && {
            ...previous,
            context: data.context,
            dataUpdatedAt: data.refreshed,
            analysisStale: true,
          },
      );
    } catch (e) {
      if (current === requestId.current && mounted.current)
        setError((e as Error).message);
    } finally {
      if (current === requestId.current && mounted.current) {
        setBusy(false);
        setRefreshing(false);
      }
    }
  }
  useEffect(() => {
    mounted.current = true;
    api("/config")
      .then((c) => {
        setConfig(c);
        if (c.configured) dispatch(setMode("llm"));
        run({ mode: "demo" });
      })
      .catch((e) => setError(e.message));
    return () => {
      mounted.current = false;
    };
  }, []);
  function changeScene(s: Scene) {
    if (s === scene) return;
    requestId.current++;
    setBusy(false);
    setRefreshing(false);
    dispatch(setScene(s));
    setResult(null);
    setError("");
    if (s === "faq") return;
    const p = analyticsPrompts[0];
    setPrompt(p);
    run({ scene: s, prompt: p, mode: "demo" });
  }
  async function restore(id: string) {
    try {
      requestId.current++;
      setBusy(false);
      setRefreshing(false);
      const data = await api("/history/" + id);
      setResult(data);
      setPrompt(data.prompt);
      dispatch(setMode(data.source === "llm" ? "llm" : "demo"));
      if (data.context.filters)
        dispatch(setFilters(normalizeMockFilters(data.context.filters)));
      setDrawer(null);
      setError("");
      message.success("已恢复生成快照");
    } catch (e) {
      message.error((e as Error).message);
    }
  }
  const isAnalytics = scene === "analytics";
  function exportJson() {
    if (!result) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(result, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `service-studio-${scene}-${result.id.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/" aria-label="Service Studio 首页">
          <span className="brand-mark">
            <AppstoreOutlined />
          </span>
          <span>
            Service<span className="brand-light"> Studio</span>
            <small>智能客服工作空间</small>
          </span>
        </a>
        <div className="workspace-badge">
          <span className="workspace-avatar">S</span>
          <div>
            个人工作空间<small>LOCAL WORKSPACE</small>
          </div>
          <Tag bordered={false}>MVP</Tag>
        </div>
        <div className="nav-caption">工作台</div>
        <nav>
          <Menu
            className="workspace-menu"
            selectedKeys={[scene]}
            onClick={({ key }) => changeScene(key as Scene)}
            items={[
              {
                key: "analytics",
                icon: <BarChartOutlined />,
                label: "统计分析看板",
              },
              {
                key: "faq",
                icon: <CommentOutlined />,
                label: "智能 FAQ",
              },
            ]}
          />
        </nav>
        <div className="nav-caption second">工作记录</div>
        <button
          className="nav-item"
          onClick={() => {
            if (scene === "faq") {
              setFaqHistoryOpen(true);
              return;
            }
            refreshHistory(scene);
            setDrawer("history");
          }}
        >
          <HistoryOutlined />
          {scene === "faq" ? "我的问答" : "生成历史"}
          <span className="nav-count">
            {scene === "faq" ? "FAQ" : history.length}
          </span>
        </button>
        <div className="sidebar-bottom">
          <div className="local-note">
            <ThunderboltOutlined />
            <strong>让界面理解你的需求</strong>
            <p>用自然语言，组织专属于当前任务的工作界面。</p>
            <span>Powered by json-render</span>
          </div>
          <button className="nav-item" onClick={() => setSettings(true)}>
            <SettingOutlined />
            模型与项目说明
          </button>
          <div className="profile">
            <div className="profile-avatar">林</div>
            <div>
              工作台体验者<small>个人演示环境</small>
            </div>
            <span className="profile-mode">本地</span>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            工作空间<span>/</span>
            <strong>{isAnalytics ? "统计分析" : "智能 FAQ"}</strong>
          </div>
          <div className="topbar-right">
            <span className="sample-label">演示业务数据</span>
            <Button
              size="small"
              icon={<SettingOutlined />}
              onClick={() => setSettings(true)}
            >
              模型设置
            </Button>
            <span className="small-avatar">林</span>
          </div>
        </header>
        <main>
          {scene === "faq" ? (
            <FaqPage
              mode={mode}
              onMode={(value) => dispatch(setMode(value))}
              configured={!!config?.configured}
              historyOpen={faqHistoryOpen}
              onHistoryClose={() => setFaqHistoryOpen(false)}
              onHistoryOpen={() => setFaqHistoryOpen(true)}
            />
          ) : (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">
                    {isAnalytics ? "SERVICE INTELLIGENCE" : "AGENT COPILOT"}
                  </div>
                  <h1>
                    {isAnalytics
                      ? "让每一次服务，看得更清楚"
                      : "让每一次回应，更有依据"}
                    <span className="heading-spark">✳</span>
                  </h1>
                  <p>
                    {isAnalytics
                      ? "从服务数据到行动洞察，用一句话搭建你的分析看板。"
                      : "围绕用户问题，智能组织信息、处理步骤与下一步行动。"}
                  </p>
                </div>
                <Button
                  icon={<HistoryOutlined />}
                  onClick={() => {
                    refreshHistory(scene);
                    setDrawer("history");
                  }}
                >
                  生成历史
                </Button>
              </div>
              <section className="composer">
                <div className="composer-top">
                  <div>
                    <span className="ai-symbol">✧</span>
                    <strong>
                      {isAnalytics
                        ? "你想了解哪些服务表现？"
                        : "当前问题，需要怎样的帮助？"}
                    </strong>
                  </div>
                  <Segmented
                    size="small"
                    value={mode}
                    options={[
                      { label: "本地演示", value: "demo" },
                      { label: "LLM 生成", value: "llm" },
                    ]}
                    onChange={(v) => dispatch(setMode(v as "demo" | "llm"))}
                  />
                </div>
                <div className="prompt-row">
                  <Input.TextArea
                    aria-label="生成需求"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="例如：分析近30天的服务表现，重点关注响应速度和高峰时段…"
                    autoSize={{ minRows: 2, maxRows: 5 }}
                    maxLength={2000}
                    onKeyDown={(e) => {
                      if (
                        (e.metaKey || e.ctrlKey) &&
                        e.key === "Enter" &&
                        !busy
                      )
                        run();
                    }}
                  />
                  <Button
                    type="primary"
                    icon={<ThunderboltOutlined />}
                    loading={busy && !refreshing}
                    disabled={busy || !prompt.trim() || !config}
                    onClick={() => run()}
                  >
                    生成{isAnalytics ? "看板" : "面板"}
                  </Button>
                </div>
                <div className="prompt-suggestions">
                  <span>试一试</span>
                  {analyticsPrompts.slice(1).map((p, i) => (
                    <button
                      key={p}
                      disabled={busy}
                      onClick={() => {
                        setPrompt(p);
                        run({ prompt: p });
                      }}
                    >
                      <PlusOutlined />
                      {isAnalytics
                        ? [
                            "会话流失与响应",
                            "工单积压与工作量",
                            "评价与解决质量",
                          ][i]
                        : ["待办与回复", "时间线与跟进"][i]}
                    </button>
                  ))}
                </div>
                <div className="composer-footer">
                  <span>
                    {mode === "demo"
                      ? "当前为本地规则演示，不调用大模型"
                      : config?.configured
                        ? `已配置模型：${config.model}`
                        : "尚未配置模型 Key · 点击模型设置查看填写位置"}
                  </span>
                  <span>⌘ / Ctrl + Enter 生成</span>
                </div>
              </section>
              {error && (
                <Alert
                  className="error-alert"
                  type="error"
                  showIcon
                  message="本次操作未完成"
                  description={error}
                  closable
                  onClose={() => setError("")}
                />
              )}
              <DashboardControls
                filters={filters}
                busy={busy}
                context={result?.context}
                onChange={(next) => dispatch(setFilters(next))}
                onApply={refreshData}
                onPreset={(next, p) => {
                  setPrompt(p);
                  run({ filters: next, prompt: p, mode: "demo" });
                }}
              />
              {result && (
                <div className="result-heading">
                  <div>
                    <h2>{result.output.title}</h2>
                    <div className="result-meta">
                      <Tag
                        bordered={false}
                        color={result.source === "llm" ? "green" : "default"}
                      >
                        {result.source === "llm"
                          ? "LLM 生成布局"
                          : "本地演示布局"}
                      </Tag>
                      {result.analysisStale && (
                        <Tag color="blue">数据已刷新 · 布局不变</Tag>
                      )}
                      {isAnalytics ? (
                        <span>
                          {result.context.range.start} —{" "}
                          {result.context.range.end} ·{" "}
                          {result.context.sampleSize.toLocaleString()}{" "}
                          {result.context.version === 2
                            ? "次咨询"
                            : "条历史样本"}{" "}
                          · {result.context.filters.project} /{" "}
                          {result.context.filters.channel}
                        </span>
                      ) : (
                        <span>
                          {result.context.case.customer} ·{" "}
                          {result.context.case.userId} ·{" "}
                          {result.context.case.project}
                        </span>
                      )}
                    </div>
                    {isAnalytics && result.context.recordCounts && (
                      <div className="source-counts">
                        <span>
                          人工会话{" "}
                          {result.context.metrics.connected.value.toLocaleString()}{" "}
                          次
                        </span>
                        <span>
                          已评分{" "}
                          {result.context.recordCounts.evaluated.toLocaleString()}{" "}
                          次
                        </span>
                        <span>
                          创建工单{" "}
                          {result.context.recordCounts.workOrders.toLocaleString()}{" "}
                          单
                        </span>
                      </div>
                    )}
                    <p>
                      {result.analysisStale
                        ? result.context.facts.join(" ")
                        : result.output.summary}
                    </p>
                  </div>
                  <div className="result-tools">
                    <Button
                      icon={<CodeOutlined />}
                      onClick={() => setDrawer("json")}
                    >
                      查看 JSON
                    </Button>
                    <Button
                      aria-label="导出 JSON"
                      icon={<DownloadOutlined />}
                      onClick={exportJson}
                    />
                  </div>
                </div>
              )}
              <Spin
                spinning={busy}
                tip={
                  refreshing
                    ? "正在刷新统计数据，保留当前布局…"
                    : mode === "llm"
                      ? "大模型正在选择组件并组织布局…"
                      : "正在生成演示布局…"
                }
              >
                <div className={"render-area " + (busy ? "generating" : "")}>
                  {result ? (
                    <DataContext.Provider value={result}>
                      <JSONUIProvider
                        key={result.id}
                        registry={registry}
                        initialState={{}}
                      >
                        <Renderer
                          spec={result.output.spec}
                          registry={registry}
                        />
                      </JSONUIProvider>
                    </DataContext.Provider>
                  ) : (
                    <div className="empty-state">
                      <Empty
                        description={
                          config
                            ? "描述需求，开始生成你的工作界面"
                            : "正在连接后端服务…"
                        }
                      />
                    </div>
                  )}
                </div>
              </Spin>
              <footer className="page-footer">
                <span>Service Studio · Generative UI Lab</span>
                <span>SQLite 演示数据 · 所有统计均由后端计算</span>
              </footer>
            </>
          )}
        </main>
      </div>
      <Drawer
        title={drawer === "json" ? "生成的组件树" : "生成历史 · 最近 20 条"}
        open={!!drawer}
        onClose={() => setDrawer(null)}
        width={Math.min(window.innerWidth - 30, 650)}
      >
        {drawer === "json" ? (
          <>
            <p className="drawer-note">
              {Object.keys(result?.output.spec.elements || {}).length} 个组件 ·{" "}
              {result?.model} · JSON 经后端白名单与树结构校验
            </p>
            <Button icon={<DownloadOutlined />} onClick={exportJson}>
              导出完整快照
            </Button>
            <pre className="json-code">
              {JSON.stringify(result?.output.spec, null, 2)}
            </pre>
          </>
        ) : history.length ? (
          history.map((item) => (
            <button
              key={item.id}
              className="history-entry"
              onClick={() => restore(item.id)}
            >
              <strong>{item.prompt}</strong>
              <span>{new Date(item.created).toLocaleString("zh-CN")}</span>
            </button>
          ))
        ) : (
          <Empty description="暂无生成记录" />
        )}
      </Drawer>
      <Modal
        title="模型配置与项目说明"
        open={settings}
        onCancel={() => setSettings(false)}
        footer={
          <Button type="primary" onClick={() => setSettings(false)}>
            知道了
          </Button>
        }
      >
        <div className="settings-content">
          <Tag color={config?.configured ? "green" : "orange"}>
            {config?.configured ? "模型 Key 已配置" : "当前未配置模型 Key"}
          </Tag>
          <p>
            在项目根目录将 <code>.env.example</code> 复制为 <code>.env</code>
            ，填写：
          </p>
          <pre>
            DEEPSEEK_API_KEY=你的 Key{"\n"}
            LLM_BASE_URL=https://api.deepseek.com
            {"\n"}LLM_MODEL=deepseek-flash
          </pre>
          <p>
            通过 OpenAI SDK 使用 DeepSeek 官方 Chat Completions
            接口。修改配置后重启后端，再切换到「LLM 生成」。Key
            仅存于后端，不会发送给浏览器。
          </p>
          <p>
            本地演示使用规则选择组件；真实模式由模型直接生成 JSON
            组件树，失败时显示错误，不会自动冒充模型结果。
          </p>
          <p>
            技术栈：React / TypeScript / Ant Design / Redux Toolkit / Express /
            SQLite。完整启动与架构说明见项目 README.md。
          </p>
        </div>
      </Modal>
    </div>
  );
}
