import { protocolRules, validateTree } from "./protocolRules.js";
import {
  metricDefinitions,
  chartKinds,
  chartDescriptions,
  tableColumns,
} from "./analytics.js";
import { defineCatalog, defineSchema } from "@json-render/core";
import { schema } from "@json-render/react/schema";
import { z } from "zod";

export const definitions = {
  Grid: {
    props: z.object({ columns: z.enum(["one", "two", "three", "four"]) }),
    slots: ["default"],
    description: "响应式网格布局，四列适合指标，两列适合图表；允许嵌套",
  },
  Section: {
    props: z.object({
      title: z.string().max(80),
      description: z.string().max(200),
    }),
    slots: ["default"],
    description: "全宽分组标题及说明",
  },
  Metric: {
    props: z.object({
      metric: z.enum(Object.keys(metricDefinitions)),
      label: z.string().max(40),
    }),
    description: "指标目录：" + JSON.stringify(metricDefinitions),
  },
  Chart: {
    props: z.object({
      title: z.string().max(80),
      dataset: z.enum(Object.keys(chartKinds)),
      kind: z.enum(["line", "bar", "donut", "heatmap"]),
      description: z.string().max(200),
    }),
    description:
      "图表类型约束：" +
      JSON.stringify(chartKinds) +
      "；数据含义：" +
      JSON.stringify(chartDescriptions),
  },
  DataTable: {
    props: z.object({
      title: z.string().max(80),
      dataset: z.enum(Object.keys(tableColumns)),
    }),
    description:
      "明细表：agents接待绩效、backlog积压工单、workload状态工作量、evaluations五档评价与解决情况、daily每日接入",
  },
  Insight: {
    props: z.object({
      title: z.string().max(80),
      text: z.string().max(1000),
      tone: z.enum(["info", "warning", "success"]),
    }),
    description: "分析说明或处理建议。数值只引用已给数据；区分事实和推测",
  },
  InfoList: {
    props: z.object({
      title: z.string().max(80),
      dataset: z.enum(["facts", "steps", "missing", "timeline"]),
      style: z.enum(["facts", "steps", "timeline"]),
    }),
    description:
      "信息列表：facts已知信息、steps自助排查步骤、missing待确认信息、timeline时间线",
  },
  Answer: {
    props: z.object({ title: z.string().max(80), text: z.string().max(2500) }),
    description:
      "直接面向提问用户的FAQ答案，基于知识材料回答，不是给人工客服的话术",
  },
  SelfService: {
    props: z.object({
      title: z.string().max(80),
      label: z.string().max(40),
      action: z.enum(["check_order", "check_reward", "check_account"]),
    }),
    description:
      "用户自助只读模拟查询：订单、活动奖励、账号状态。只能选择context.allowedActions允许的操作，不能执行退款或真实变更。",
  },
  RelatedQuestions: {
    props: z.object({
      title: z.string().max(80),
      questions: z.array(z.string().min(1).max(120)).min(1).max(4),
    }),
    description: "用户可点击继续追问的相关问题，最多4条，不建议转人工或建单",
  },
  ChoiceList: {
    props: z.object({
      title: z.string().min(1).max(80),
      description: z.string().max(200),
      mode: z.enum(["single", "multiple"]),
      options: z.array(z.string().min(1).max(120)).min(2).max(8),
      submitLabel: z.string().min(1).max(40),
    }),
    description:
      "交互式澄清列表：single单选，multiple多选；2至8条互不重复的选项。用户确认后将标题和所选文字作为同一会话的补充提问。选项描述问题或已尝试步骤，不执行业务操作，不索取敏感信息。",
  },
};
// The platform's default prompt describes a streaming patch protocol. This app
// consumes a complete snapshot, so replace that template rather than appending
// contradictory instructions to it.
const snapshotSchema = defineSchema(() => schema.definition, {
  promptTemplate: ({ catalog, options }) => {
    const components = Object.fromEntries(
      Object.entries(catalog.components)
        .filter(
          ([name]) =>
            !options.system ||
            protocolRules.scenes[options.system]?.components.includes(name),
        )
        .map(([name, definition]) => [
          name,
          {
            description: definition.description,
            props: z.toJSONSchema(definition.props),
            acceptsChildren: !!definition.slots?.includes("default"),
          },
        ]),
    );
    return `你是客服产品的界面设计助手。根据需求选择组件和组织布局。
输出协议：只返回一个完整的 JSON 对象，不要代码围栏、解释文字、JSONL 或 JSON Patch。
顶层必须且只能包含 title（1-80字）、summary（不超过500字）、spec。
spec 必须且只能包含 root（根节点ID）和 elements（以节点ID为键的对象）。
每个节点只允许 type、props、children；children 是子节点ID数组，叶子节点使用空数组。
只有 Grid 和 Section 支持子节点。根节点使用 Grid；所有节点必须从 root 可达，不能循环或重复引用。
不要生成 state、repeat、on、visible、watch、slots 或动态表达式。数据由后端提供，组件只指定数据源ID。
props 必须严格符合以下组件目录的 JSON Schema，包括枚举、必填项和字符串长度：
${JSON.stringify(components)}
完整对象的形状示例（根据实际需求选择更多节点）：
${JSON.stringify(options.system === "faq" ? { title: "自助帮助", summary: "回答你的问题", spec: { root: "root", elements: { root: { type: "Grid", props: { columns: "one" }, children: ["answer"] }, answer: { type: "Answer", props: { title: "你可以这样处理", text: "基于知识材料给出具体答案。" }, children: [] } } } } : { title: "服务概览", summary: "查看核心指标", spec: { root: "root", elements: { root: { type: "Grid", props: { columns: "one" }, children: ["metric"] }, metric: { type: "Metric", props: { metric: "total", label: "咨询量" }, children: [] } } } })}
${(options.customRules || []).join("\n")}`;
  },
});
export const catalog = defineCatalog(snapshotSchema, {
  components: definitions,
  actions: {},
});
export const generationSchema = z
  .object({
    title: z.string().min(1).max(80),
    summary: z.string().max(500),
    spec: z
      .object({
        root: z.string().min(1),
        elements: z.record(
          z.string(),
          z
            .object({
              type: z.string(),
              props: z.record(z.string(), z.unknown()),
              children: z.array(z.string()).optional(),
            })
            .strict(),
        ),
      })
      .strict(),
  })
  .strict();

export function validateGeneration(value, scene, context) {
  const result = generationSchema.parse(value);
  for (const [id, node] of Object.entries(result.spec.elements)) {
    if (!Object.hasOwn(definitions, node.type))
      throw new Error("包含未知组件或无效引用");
    const parsed = definitions[node.type].props.strict().safeParse(node.props);
    if (!parsed.success)
      throw new Error(
        `spec.elements.${id}.props: ${describeValidationError(parsed.error)}`,
      );
    node.props = parsed.data;
  }
  validateTree(result, scene, protocolRules, context);
  return result;
}

export function describeValidationError(error) {
  if (error instanceof z.ZodError)
    return error.issues
      .slice(0, 3)
      .map((issue) => `${issue.path.join(".") || "根对象"}: ${issue.message}`)
      .join("；");
  if (error instanceof SyntaxError) return "输出不是单个完整 JSON 对象";
  return error instanceof Error ? error.message.slice(0, 700) : "未知结构错误";
}
