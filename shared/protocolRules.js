import { chartKinds, tableColumns } from "./analytics.js";

// Declarative rules are exported verbatim for non-JavaScript backends.
export const protocolRules = {
  maxNodes: 60,
  maxDepth: 8,
  rootType: "Grid",
  containers: ["Grid", "Section"],
  tree: { connected: true, acyclic: true, uniqueParent: true },
  choiceLists: { uniqueOptions: true, nonBlankOptions: true },
  chartKinds,
  tableDatasets: Object.keys(tableColumns),
  scenes: {
    analytics: {
      components: [
        "Grid",
        "Section",
        "Metric",
        "Chart",
        "DataTable",
        "Insight",
      ],
      datasets: [
        ...Object.keys(chartKinds),
        "backlog",
        "workload",
        "evaluations",
        "daily",
      ],
      requiredComponents: [],
    },
    faq: {
      components: [
        "Grid",
        "Section",
        "Insight",
        "InfoList",
        "Answer",
        "SelfService",
        "RelatedQuestions",
        "ChoiceList",
      ],
      datasets: ["facts", "steps", "missing", "timeline"],
      requiredComponents: ["Answer"],
    },
  },
  contextConstraints: {
    SelfService: { prop: "action", allowlist: "allowedActions" },
  },
};

// JSON Schema cannot express graph reachability or contextual allowlists.
export function validateTree(result, scene, rules = protocolRules, context) {
  const policy = rules.scenes[scene];
  if (!policy) throw new Error("未知场景");
  const { root, elements } = result.spec;
  if (Object.keys(elements).length > rules.maxNodes || !elements[root])
    throw new Error("组件数量超限或缺少根节点");
  if (elements[root].type !== rules.rootType)
    throw new Error("根节点必须是Grid");
  const visited = new Set(),
    visiting = new Set();
  function visit(id, depth) {
    if (depth > rules.maxDepth || visiting.has(id))
      throw new Error("布局嵌套过深或存在循环");
    if (visited.has(id)) throw new Error("组件不能被多个父节点重复引用");
    const node = elements[id];
    if (!node || !policy.components.includes(node.type))
      throw new Error("不能包含未知组件、跨场景组件或无效引用");
    if (node.props.dataset && !policy.datasets.includes(node.props.dataset))
      throw new Error("数据集不属于当前场景");
    if (
      node.type === "Chart" &&
      !rules.chartKinds[node.props.dataset]?.includes(node.props.kind)
    )
      throw new Error("图表类型与数据集不匹配");
    if (
      node.type === "DataTable" &&
      !rules.tableDatasets.includes(node.props.dataset)
    )
      throw new Error("表格数据集无效");
    if (node.children?.length && !rules.containers.includes(node.type))
      throw new Error("该组件不支持子节点");
    if (node.type === "ChoiceList") {
      const options = node.props.options.map((option) => option.trim());
      if (
        (rules.choiceLists?.nonBlankOptions &&
          options.some((option) => !option)) ||
        (rules.choiceLists?.uniqueOptions &&
          new Set(options).size !== options.length)
      )
        throw new Error("选择列表的选项不能为空或重复");
    }
    const constraint = rules.contextConstraints[node.type];
    if (
      context &&
      constraint &&
      !context[constraint.allowlist]?.includes(node.props[constraint.prop])
    )
      throw new Error("自助查询操作不在本次知识材料允许的范围内");
    visiting.add(id);
    for (const child of node.children || []) visit(child, depth + 1);
    visiting.delete(id);
    visited.add(id);
  }
  visit(root, 0);
  if (visited.size !== Object.keys(elements).length)
    throw new Error("存在未连接的组件");
  for (const type of policy.requiredComponents)
    if (!Object.values(elements).some((node) => node.type === type))
      throw new Error(`当前场景必须包含${type}组件`);
  return result;
}
