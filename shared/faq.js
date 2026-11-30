export const faqExamples = [
  {
    id: "login",
    label: "账号无法登录",
    question:
      "生死狙击登录时提示环境异常，切换网络后仍然不行，我可以自己怎么排查？",
  },
  {
    id: "payment",
    label: "充值未到账",
    question: "我充值了198元但还没到账，能帮我查询一下演示订单吗？",
  },
  {
    id: "reward",
    label: "活动奖励领取",
    question: "活动任务完成了，但奖励没有到账，应该在哪里查看和领取？",
  },
];
export const faqActions = {
  check_order: {
    label: "查询充值订单",
    field: "orderId",
    placeholder: "DEMO-PAY-198",
    note: "仅支持本地演示订单 DEMO-PAY-198，不连接真实支付。",
  },
  check_reward: {
    label: "查看活动奖励",
    field: "activityId",
    placeholder: "DEMO-REWARD-01",
    note: "仅支持演示活动 DEMO-REWARD-01，不执行真实领取。",
  },
  check_account: {
    label: "查看账号状态",
    field: "accountId",
    placeholder: "DEMO-ACCOUNT-01",
    note: "仅支持演示账号 DEMO-ACCOUNT-01，不接收密码或验证码。",
  },
};

// Choice text is sent as user input, never interpreted as a business action.
export function choiceFollowup(title, selected) {
  return `关于「${title}」，我选择：${selected.join("；")}。请结合前面的对话继续解答。`;
}

// Keep the main answer compact; supporting material can be expanded separately.
export function faqSpecForTypes(spec, types) {
  const ids = [];
  function visit(id) {
    const node = spec.elements[id];
    if (types.includes(node.type)) ids.push(id);
    for (const child of node.children || []) visit(child);
  }
  visit(spec.root);
  return {
    root: spec.root,
    elements: {
      [spec.root]: { type: "Grid", props: { columns: "one" }, children: ids },
      ...Object.fromEntries(ids.map((id) => [id, spec.elements[id]])),
    },
  };
}
