import OpenAI from "openai";
import type { ChatCompletionCreateParamsNonStreaming } from "openai/resources/chat/completions";
import type { Generation, Scene } from "./protocol.js";
import {
  metricDefinitions,
  chartDescriptions,
} from "../../shared/analytics.js";
import {
  validateGeneration,
  describeValidationError,
  protocolPrompt,
} from "./protocol.js";
import { modelConfig, responseText } from "./model.js";

export function demoGeneration(scene: Scene, prompt: any, context: any) {
  const elements: Generation["spec"]["elements"] = {};
  let i = 0;
  const add = (type: any, props: any, children: string[] = []) => {
    const id = `n${i++}`;
    elements[id] = { type, props, children };
    return id;
  };
  const grid = (columns: any, children: any) =>
    add("Grid", { columns }, children);
  const section = (title: any, description: any, children: any) =>
    add("Section", { title, description }, children);
  let root, title, summary;
  if (scene === "faq") {
    const children = [
      add("Answer", {
        title:
          context.topic === "general"
            ? "我还需要了解一点信息"
            : "你可以这样处理",
        text:
          context.sop?.phase === "collect"
            ? "我们一步步确认，先完成下面这一项。"
            : context.answer,
      }),
    ];
    for (const choice of context.choicePrompts || [])
      children.push(add("ChoiceList", choice));
    if (context.sop?.phase !== "collect" && context.knowledge.length) {
      children.push(
        grid("two", [
          add("InfoList", {
            title: "自助处理步骤",
            dataset: "steps",
            style: "steps",
          }),
          add("InfoList", {
            title: "需要你确认的信息",
            dataset: "missing",
            style: "facts",
          }),
        ]),
      );
      if (context.allowedActions[0])
        children.push(
          add("SelfService", {
            title:
              context.topic === "payment"
                ? "查询充值状态"
                : context.topic === "reward"
                  ? "查询活动奖励"
                  : "查询演示账号",
            label: "开始查询",
            action: context.allowedActions[0],
          }),
        );
    }
    if (context.sop?.phase !== "collect")
      children.push(
        add("RelatedQuestions", {
          title: "你还可以继续问",
          questions: context.relatedQuestions,
        }),
      );
    root = grid("one", children);
    title = "AI自助解答";
    summary = context.answer;
  } else if (scene === "analytics") {
    const report =
      context.filters.report !== "overview"
        ? context.filters.report
        : /工单积压|工作量/.test(prompt)
          ? "work"
          : /五档|评价与|满意度/.test(prompt)
            ? "evaluate"
            : /排队|关闭原因/.test(prompt)
              ? "session"
              : "overview";
    const plans = {
      overview: {
        title: "客服运营总览",
        metrics: [
          "total",
          "connected",
          "lossRate",
          "sla",
          "evaluationRate",
          "satisfaction",
        ],
        charts: [
          ["咨询量趋势", "trend", "line"],
          ["接入结果分布", "connection", "donut"],
          ["问题类型分布", "categories", "bar"],
          ["已评分会话分布", "ratings", "bar"],
        ],
        tables: [
          ["客服接待表现", "agents"],
          ["未完结工单 · 积压优先", "backlog"],
        ],
      },
      session: {
        title: "会话接待与流失分析",
        metrics: [
          "total",
          "connected",
          "lost",
          "lossRate",
          "validRate",
          "response",
          "sla",
          "queueTime",
        ],
        charts: [
          ["咨询量趋势", "trend", "line"],
          ["咨询高峰时段", "heatmap", "heatmap"],
          ["首次响应分布", "responseBuckets", "bar"],
          ["关闭原因分布", "closeReasons", "bar"],
        ],
        tables: [
          ["每日接入明细", "daily"],
          ["客服接待表现", "agents"],
        ],
      },
      work: {
        title: "工单积压与团队工作量",
        metrics: [
          "ticketTotal",
          "completionRate",
          "backlog",
          "overdue",
          "connected",
          "transfers",
        ],
        charts: [
          ["工单创建趋势", "workTrend", "line"],
          ["工单状态分布", "workStatus", "donut"],
          ["工单类型分布", "workTypes", "bar"],
        ],
        tables: [
          ["客服工单状态工作量", "workload"],
          ["未完结工单 · 积压优先", "backlog"],
        ],
      },
      evaluate: {
        title: "用户评价与服务质量",
        metrics: [
          "connected",
          "evaluationRate",
          "satisfaction",
          "resolved",
          "transfers",
          "response",
        ],
        charts: [
          ["五档评价分布", "ratings", "bar"],
          ["常见FAQ命中频次 · Top5", "faq", "bar"],
          ["关闭原因分布", "closeReasons", "donut"],
          ["部门接待量", "departments", "bar"],
        ],
        tables: [["客服评价与解决情况", "evaluations"]],
      },
    };
    const plan = plans[report as keyof typeof plans];
    const children = [
      grid(
        plan.metrics.length === 8 ? "four" : "three",
        plan.metrics.map((metric: any) =>
          add("Metric", {
            metric,
            label:
              metricDefinitions[metric as keyof typeof metricDefinitions].label,
          }),
        ),
      ),
    ];
    if (!/只.*指标|仅.*指标/.test(prompt)) {
      const charts = plan.charts.map(([title, dataset, kind]: any) =>
        add("Chart", {
          title,
          dataset,
          kind,
          description:
            chartDescriptions[dataset as keyof typeof chartDescriptions],
        }),
      );
      const chartRows = [];
      for (let i = 0; i < charts.length; i += 2)
        chartRows.push(
          grid(
            charts.slice(i, i + 2).length === 2 ? "two" : "one",
            charts.slice(i, i + 2),
          ),
        );
      children.push(
        section(
          "业务趋势与分布",
          "参考MP统计维度，后端聚合当前筛选的模拟记录",
          chartRows,
        ),
      );
      children.push(
        section(
          "可追踪的业务明细",
          "可排序、分页和导出；工单按创建周期统计当前状态",
          plan.tables.map(([title, dataset]: any) =>
            add("DataTable", { title, dataset }),
          ),
        ),
      );
    }
    children.push(
      add("Insight", {
        title: "数据事实与跟进建议",
        text:
          context.facts.join(" ") +
          " 建议结合响应时段、未接通原因和超48h工单安排复核；本地模拟数据不用于真实经营决策。",
        tone: context.metrics.lossRate.delta > 0 ? "warning" : "info",
      }),
    );
    root = grid("one", children);
    title = plan.title;
    summary =
      "从接待、评价与工单三个角度观察服务表现；各指标口径及上一周期可通过提示查看。";
  } else {
    throw Object.assign(new Error("未知场景"), { status: 400 });
  }
  const reachable: Generation["spec"]["elements"] = {};
  const collect = (id: any) => {
    reachable[id] = elements[id];
    for (const child of elements[id].children || []) collect(child);
  };
  collect(root);
  return validateGeneration(
    { title, summary, spec: { root, elements: reachable } },
    scene,
    context,
  );
}

export async function generate(
  scene: Scene,
  prompt: any,
  context: any,
  mode: any,
) {
  if (mode === "demo")
    return {
      output: demoGeneration(scene, prompt, context),
      source: "demo",
      model: "本地规则演示",
    };
  const config = modelConfig();
  if (!config.apiKey)
    throw Object.assign(
      new Error(
        "未配置 DEEPSEEK_API_KEY，请在项目根目录 .env 中填写并重启后端，或切换本地演示模式。",
      ),
      { status: 400 },
    );
  const system = protocolPrompt(scene);
  const body: ChatCompletionCreateParamsNonStreaming & {
    thinking: { type: string };
  } = {
    model: config.model,
    messages: [
      { role: "system", content: system },
      { role: "user", content: JSON.stringify({ request: prompt, context }) },
    ],
    max_tokens: config.maxOutputTokens,
    thinking: { type: config.thinking },
    reasoning_effort:
      config.reasoningEffort as ChatCompletionCreateParamsNonStreaming["reasoning_effort"],
    stream: false,
  };
  const client = new OpenAI({
    baseURL: config.baseURL,
    apiKey: config.apiKey,
    maxRetries: 0,
    timeout: 90000,
  });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90000);
  try {
    const originalUserContent = (body.messages[1] as { content: string })
      .content;
    for (let attempt = 0; attempt < 2; attempt++) {
      let result;
      try {
        result = await client.chat.completions.create(body, {
          signal: controller.signal,
        });
      } catch (error: any) {
        if (controller.signal.aborted)
          throw new DOMException("模型请求超时", "AbortError");
        if (
          error.status === 403 &&
          error.headers?.get?.("content-type")?.includes("text/html")
        )
          throw new Error(
            "模型网关返回 HTTP 403（HTML拒绝页面，未获得模型JSON响应）。请核对DeepSeek服务访问权限或网络；不会使用本地示例替代。",
          );
        if (Number.isInteger(error.status))
          throw new Error(
            `DeepSeek模型服务返回 HTTP ${error.status}，请检查DEEPSEEK_API_KEY、模型权限及账户余额。`,
          );
        throw new Error(
          "DeepSeek连接失败或请求超时，请检查服务地址和网络后重试。",
        );
      }
      const content = responseText(result);
      const clean = content
        .trim()
        .replace(/^```(?:json)?\s*/, "")
        .replace(/\s*```$/, "");
      let output;
      try {
        output = validateGeneration(JSON.parse(clean), scene, context);
      } catch (error: any) {
        const detail = describeValidationError(error);
        if (attempt === 0) {
          (body.messages[1] as { content: string }).content =
            originalUserContent +
            "\n\n上一次输出校验失败：" +
            detail +
            "。请修正后重新输出完整对象。不得输出逐行操作，也不要生成目录之外的字段。";
          continue;
        }
        throw Object.assign(
          new Error(`模型生成的组件树未通过校验（已自动重试1次）：${detail}`),
          { status: 422 },
        );
      }
      return {
        output,
        source: "llm",
        model: body.model,
        attempts: attempt + 1,
      };
    }
  } finally {
    clearTimeout(timer);
  }
  throw new Error("模型生成未完成");
}
